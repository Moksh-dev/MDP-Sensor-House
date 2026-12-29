"""F01 tests. Synthetic clocks exercise edge cases, never model performance."""
import csv
import io
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile

import numpy as np
import pandas as pd

from ml.f01 import spec as s
from ml.f01.dataset import features, parse_csv, read_samples, samples, validate, xy
from ml.f01.development import folds, references
from ml.f01.prepare import build, save, verify


def fixture():
    index = pd.date_range("2016-03-31 20:00", periods=48, freq="10min")
    a = np.arange(len(index))
    return pd.DataFrame({"T2": 18 + a / 10, "T6": 8 - a / 20, "RH_2": 45 + a / 3}, index=index)


class ClockAndLeakage(unittest.TestCase):
    def setUp(self):
        self.raw = fixture()
        self.start = self.raw.index[0]
        self.stop = self.raw.index[-1] + pd.Timedelta(minutes=10)
        self.cut = pd.Timestamp("2016-04-01")

    def test_unknown_or_future_channels_are_ignored_at_source(self):
        data = (b"date,T2,RH_2,T6,T_out,rv1,future_T2\n"
                b"2016-02-01 12:00:00,19,45,-2,500,1234,99\n")
        self.assertEqual(list(parse_csv(data)), ["T2", "T6", "RH_2"])
        with self.assertRaises(ValueError):
            parse_csv(data.replace(b"T6", b"unknown"))
        with self.assertRaises(ValueError):
            parse_csv(data.replace(b"12:00:00", b"12:00:00Z"))

    def test_bad_clock_rejected(self):
        raw = self.raw
        for frame in (raw.iloc[::-1], pd.concat([raw, raw.tail(1)]),
                      raw.shift(freq="1min"), raw.tz_localize("UTC")):
            with self.assertRaises(ValueError):
                validate(frame)

    def test_missing_nonfinite_or_wrong_scale_rejected(self):
        for field, bad in (("T2", np.nan), ("T6", np.inf), ("T2", 294), ("RH_2", 101), ("RH_2", -1)):
            frame = self.raw.copy()
            frame.loc[self.start, field] = bad
            with self.subTest(field=field, bad=bad), self.assertRaises(ValueError):
                validate(frame)

    def test_gap_at_unused_tick_invalidates_whole_support(self):
        # 40 minutes ago is not a feature. A hole there must still split the window.
        hole = self.raw.index[15]
        result, omitted = samples(self.raw.drop(hole), self.start, self.stop, 30)
        self.assertFalse(((result.history_start <= hole) & (result.target_time >= hole)).any())
        self.assertIn(hole + pd.Timedelta(minutes=40), set(omitted.origin))
        self.assertIn(hole - pd.Timedelta(minutes=10), set(omitted.origin))
        self.assertEqual(omitted.reason.eq("clock_gap").sum(), 9)

    def test_changing_future_readings_changes_label_only(self):
        original, _ = samples(self.raw, self.start, self.stop, 30)
        altered = self.raw.copy()
        altered.loc[altered.index > self.cut] += 2
        after, _ = samples(altered, self.start, self.stop, 30)
        subset = original.origin <= self.cut
        pd.testing.assert_frame_equal(xy(original[subset])[0], xy(after[subset])[0])
        self.assertAlmostEqual((after.target_c - original.target_c)[original.origin == self.cut].item(), 2)

    def test_features_can_be_computed_without_future_rows(self):
        t = pd.DatetimeIndex([self.cut])
        live = features(self.raw.loc[:self.cut], t)
        pd.testing.assert_frame_equal(live, features(self.raw, t))
        self.assertEqual((live.time_sin.item(), live.time_cos.item()), (0.0, 1.0))

    def test_adjacent_partitions_independent(self):
        before, _ = samples(self.raw, self.start, self.cut, 30)
        changed = self.raw.copy()
        changed.loc[self.cut:] += 5
        same, _ = samples(changed, self.start, self.cut, 30)
        pd.testing.assert_frame_equal(before, same)
        after, _ = samples(self.raw, self.cut, self.stop, 30)
        self.assertEqual(before.origin.max(), pd.Timestamp("2016-03-31 23:20"))
        self.assertEqual(after.origin.min(), pd.Timestamp("2016-04-01 01:00"))
        self.assertLess(before.target_time.max(), after.history_start.min())

    def test_label_allowlist_and_horizon_guard(self):
        table, _ = samples(self.raw, self.start, self.stop, 30)
        for name in ("target_c", "delta_c"):
            x, y = xy(table, target=name)
            self.assertEqual(y.name, name)
            self.assertEqual(len(x.columns), 10)
            self.assertFalse(set(x).intersection(s.TIMES + s.TARGETS))
        self.assertEqual(list(xy(table, groups=("current",))[0]), ["indoor_c"])
        with self.assertRaises(ValueError):
            xy(table, groups=("current", "target_c"))
        with self.assertRaises(ValueError):
            samples(self.raw, self.start, self.stop, 15)

    def test_reference_formulas_on_toy_values_only(self):
        frame = pd.DataFrame({"indoor_c": [20., 19.], "indoor_lag30_c": [19., 20.]})
        result = references(frame, 60)
        self.assertEqual(result["persistence"].tolist(), [20., 19.])
        self.assertEqual(result["trend_30m"].tolist(), [22., 17.])

class RealSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.files, cls.summary = build()
        cls.temp = TemporaryDirectory()
        cls.addClassCleanup(cls.temp.cleanup)
        cls.directory = Path(cls.temp.name)
        save(cls.files, cls.directory)
        # An independent parser and positional indexing check every production row.
        meta = json.loads(cls.files["provenance.json"])
        with ZipFile(s.ROOT / meta["source"]["archive"]["path"]) as z:
            with io.TextIOWrapper(z.open("energydata_complete.csv"), encoding="utf-8") as src:
                cls.source = list(csv.DictReader(src))
        cls.clock = pd.to_datetime([r["date"] for r in cls.source])
        cls.raw = {c: np.array([float(r[c]) for r in cls.source]) for c in ("T2", "T6", "RH_2")}

    def test_counts_and_exclusions(self):
        self.assertEqual(len(self.source), 19735)
        excluded = pd.read_csv(io.BytesIO(self.files["excluded_origins.csv"]))
        self.assertEqual(len(excluded), 112)
        self.assertFalse(excluded.duplicated(["origin", "horizon_min"]).any())
        expected = {"train": 11562, "selection": 3024, "calibration": 2016, "test": 3133}
        self.assertEqual(len(self.summary), 12)
        for row in self.summary.itertuples():
            self.assertEqual(row.raw_rows, expected[row.partition])
            self.assertEqual(row.samples, row.raw_rows - 6 - row.horizon_min // 10)
            self.assertEqual((row.short_history, row.late_target, row.clock_gap), (6, row.horizon_min // 10, 0))
            omitted = excluded[(excluded.partition == row.partition) & (excluded.horizon_min == row.horizon_min)]
            self.assertEqual(len(omitted), row.raw_rows - row.samples)

    def test_every_sample_against_original_csv(self):
        for h in (10, 30, 60):
            previous_target = None
            # These cuts are specified independently of the preprocessing parameters.
            cuts = [0, 11562, 14586, 16602, 19735]
            for i, block in enumerate(("train", "selection", "calibration", "test")):
                with self.subTest(horizon=h, block=block):
                    rows = read_samples(block, h, self.directory)
                    ix = np.arange(cuts[i] + 6, cuts[i+1] - h // 10)
                    np.testing.assert_array_equal(rows.origin, self.clock[ix])
                    np.testing.assert_array_equal(rows.history_start, self.clock[ix-6])
                    np.testing.assert_array_equal(rows.target_time, self.clock[ix+h//10])
                    if previous_target is not None:
                        self.assertLess(previous_target, rows.history_start.min())
                    previous_target = rows.target_time.max()
                    for k in [0, 1, 2, 3, 6]:
                        name = f"indoor_lag{k*10}_c" if k else "indoor_c"
                        np.testing.assert_array_equal(rows[name], self.raw["T2"][ix-k])
                    np.testing.assert_array_equal(rows.outdoor_c, self.raw["T6"][ix])
                    np.testing.assert_array_equal(rows.outdoor_lag30_c, self.raw["T6"][ix-3])
                    np.testing.assert_array_equal(rows.indoor_rh_pct, self.raw["RH_2"][ix])
                    hour = self.clock[ix].hour + self.clock[ix].minute / 60
                    np.testing.assert_allclose(rows.time_sin, np.sin(hour * np.pi / 12), atol=1e-12, rtol=0)
                    np.testing.assert_allclose(rows.time_cos, np.cos(hour * np.pi / 12), atol=1e-12, rtol=0)
                    actual = self.raw["T2"][ix + h // 10]
                    np.testing.assert_array_equal(rows.target_c, actual)
                    np.testing.assert_array_equal(rows.delta_c, actual - self.raw["T2"][ix])

    def test_purged_folds_are_train_only(self):
        for h in s.HORIZONS:
            train = read_samples("train", h, self.directory)
            splits = list(folds(train))
            self.assertEqual(len(splits), 3)
            for cut, fit, valid in splits:
                self.assertLess(fit.target_time.max(), cut)
                self.assertEqual(valid.history_start.min(), cut)
                self.assertLess(valid.target_time.max(), cut + pd.Timedelta(days=7))
                self.assertEqual(len(valid), 1008 - 6 - h // 10)
            with self.assertRaises(ValueError):
                list(folds(read_samples("selection", h, self.directory)))

    def test_summary_statistics(self):
        detail = pd.read_csv(io.BytesIO(self.files["statistics.csv"]))
        self.assertEqual(len(detail), 12 * 12)
        self.assertEqual(detail.missing.sum(), 0)
        for (block, h), group in detail.groupby(["partition", "horizon_min"]):
            rows = read_samples(block, h, self.directory)
            for item in group.itertuples():
                values = rows[item.field].to_numpy()
                self.assertEqual(item.count, len(values))
                np.testing.assert_allclose([item.min, item.mean, item.std, item.max],
                                           [values.min(), values.mean(), values.std(ddof=1), values.max()],
                                           atol=1e-9, rtol=0)

    def test_table_tamper_detection(self):
        with TemporaryDirectory() as tmp:
            folder = Path(tmp)
            (folder / "provenance.json").write_bytes(self.files["provenance.json"])
            (folder / "h30").mkdir()
            (folder / "h30/train.csv").write_bytes(b"changed")
            with self.assertRaises(ValueError):
                read_samples("train", 30, folder)
            with self.assertRaises(ValueError):
                verify(self.files, folder)


if __name__ == "__main__":
    unittest.main()
