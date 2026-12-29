"""Audit regression tests. Short clock fixtures are parser checks only."""
import io
import json
from pathlib import Path
import sys
import unittest

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import audit_forecasting as audit
import inspect_datasets as scanner


class SourceParsing(unittest.TestCase):
    def test_ds1_does_not_count_units(self):
        text = ("Time,FloRadE,FloRadW,Tout\n,l/s,l/s,C\n"
                "2020-04-06 00:00:00+01:00,1,1,4\n"
                "2020-04-06 00:05:00+01:00,2,1,5\n")
        name = "ds1-PRBS-5min.csv"
        report = scanner.inspect_stream(io.StringIO(text), "archive", "6_datasets.zip!" + name)
        self.assertEqual(report["rows"], 2)
        self.assertEqual(report["units_by_column"]["Tout"], "C")
        self.assertEqual(audit.annex_member(name, io.StringIO(text))["missing_cells"], 0)
        changed = text.replace(",l/s,l/s,C\n", "")
        with self.assertRaises(ValueError):
            audit.annex_member(name, io.StringIO(changed))
        with self.assertRaises(ValueError):
            scanner.inspect_stream(io.StringIO(changed), "archive", name)

    def test_source_specific_dates(self):
        cases = {
            "ds4-Varennes-library.csv": ["01.12.2018 23:45", "1/13/2018 0:00"],
            "ds6-Case1.csv": ["12/1/2018 23:45", "13/1/2018 0:00"],
        }
        for name, values in cases.items():
            with self.subTest(name=name):
                expected = ["2018-01-12T23:45:00", "2018-01-13T00:00:00"]
                parsed = audit.times(name, pd.Series(values))
                self.assertEqual([t.isoformat() for t in parsed], expected)
                for value, stamp in zip(values, expected):
                    self.assertEqual(scanner.parse_time(value, name)[0].isoformat(), stamp)

    def test_time_anomalies_are_distinct_from_exact_duplicates(self):
        f = pd.DataFrame({"time": pd.to_datetime(["2023-05-26 00:" + m for m in
                                                  ["00", "01", "01", "00", "04", "05"]]),
                          "x": [0, 1, 2, 0, None, None]})
        result = audit.profile(f, f.time)
        self.assertEqual(result["duplicate_rows"], 1)
        self.assertEqual(result["repeated_timestamps"], 2)
        self.assertEqual(result["backwards_steps"], 1)
        self.assertEqual(result["largest_step_seconds"], 240)
        self.assertEqual(result["time_only_rows"], 2)
        self.assertEqual(audit.longest_run(f.x.isna(), f.time)["rows"], 2)


class ReportAgreement(unittest.TestCase):
    def test_independent_scans_agree(self):
        summary = json.loads(audit.REPORT.read_text(encoding="utf-8"))
        tables = json.loads(scanner.REPORT.read_text(encoding="utf-8"))["files"]
        reports = {**summary["annex81"]["files"],
                   "energydata_complete.csv": summary["uci"],
                   "df_IOB_PreProcessed.csv": summary["iob"],
                   "Complete_data.csv": summary["zenodo"]}
        self.assertEqual(len(tables), 20)
        for table in tables:
            name = Path((table["member"] or table["file"]).split("!")[-1]).name
            with self.subTest(name=name):
                record = reports.pop(name)
                self.assertEqual(table["rows"], record["rows"])
                self.assertEqual(table["columns"], record["columns"])
                self.assertEqual(sum(table["missing_by_column"].values()), record["missing_cells"])
                self.assertEqual(table["duplicate_rows_exact_hash_first_1500000_rows"], record["duplicate_rows"])
                self.assertEqual(table["timestamp_start_in_scan"], record.get("first"))
                self.assertEqual(table["timestamp_end_in_scan"], record.get("last"))
        self.assertFalse(reports)

    def test_support_counts(self):
        result = json.loads(audit.REPORT.read_text(encoding="utf-8"))
        iob = result["iob"]
        self.assertEqual(sum(iob["configurations"].values()), iob["rows"])
        self.assertEqual(sum(iob["open_minutes_by_hour"].values()), iob["rows"] - iob["configurations"]["Closed"])
        self.assertEqual(iob["isopen_disagreements"], 0)
        self.assertEqual(iob["complete_core_rows"], 142299)
        self.assertEqual(sum(iob["missing_minutes_before"].values()), 15)
        self.assertEqual(result["annex81"]["rows"], 268932)
        self.assertEqual(result["zenodo"]["distinct_factor_combinations"], 49)


if __name__ == "__main__":
    unittest.main()
