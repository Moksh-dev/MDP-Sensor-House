"""Read the four original packages and summarize measurement support. Never fit a model."""
from __future__ import annotations

import argparse
import csv
import io
import json
from pathlib import Path
from zipfile import ZipFile

import pandas as pd

from verify_datasets import MANIFEST, PROJECT, ROOT, digest

REPORT = ROOT / "reports" / "forecast_audit.json"


def one_member(archive, suffix):
    matches = [n for n in archive.namelist() if n.endswith(suffix)]
    if len(matches) != 1:
        raise ValueError(f"Expected one {suffix} member, found {matches}")
    return io.BytesIO(archive.read(matches[0]))


def times(name, raw):
    # Month first in Varennes, day first in DS6. Never guess the locale by row.
    if name.startswith("ds4-"):
        return pd.to_datetime(raw.str.replace(".", "/", regex=False), format="%m/%d/%Y %H:%M")
    if name.startswith("ds6-"):
        return pd.to_datetime(raw, format="%d/%m/%Y %H:%M")
    return pd.to_datetime(raw, format="ISO8601")


def profile(frame, clock=None):
    missing = frame.isna().sum()
    result = {
        "rows": len(frame), "columns": len(frame.columns),
        "duplicate_rows": int(frame.duplicated().sum()),
        "missing_cells": int(missing.sum()),
        "missing_by_field": missing[missing > 0].to_dict(),
        "complete_rows": int(frame.notna().all(axis=1).sum()),
    }
    if clock is not None:
        if clock.isna().any():
            raise ValueError("Missing timestamp in measurement rows")
        delta = clock.diff().dt.total_seconds().dropna()
        step = int(delta.mode().iloc[0])
        result.update(
            first=clock.iloc[0].isoformat(), last=clock.iloc[-1].isoformat(),
            repeated_timestamps=int(clock.duplicated().sum()),
            backwards_steps=int((delta < 0).sum()),
            modal_seconds=step, nonmodal_steps=int((delta != step).sum()),
            largest_step_seconds=int(delta.max()),
            time_only_rows=int(frame.iloc[:, 1:].isna().all(axis=1).sum()),
        )
    return result


def longest_run(mask, clock):
    """Locate a contiguous run of true values in a regular clock."""
    groups = mask.ne(mask.shift()).cumsum()
    lengths = groups[mask].value_counts()
    if lengths.empty:
        return None
    rows = clock[groups == lengths.idxmax()]
    return {"rows": len(rows), "first": rows.iloc[0].isoformat(), "last": rows.iloc[-1].isoformat()}


def ranges(frame, cols):
    return {c: [round(float(frame[c].min()), 5), round(float(frame[c].max()), 5)]
            for c in cols}


def uci(archive):
    f = pd.read_csv(one_member(archive, "energydata_complete.csv"))
    result = profile(f, times("uci", f.date))
    result.update(
        ranges=ranges(f, ["T2", "RH_2", "T6", "RH_6", "T_out"]),
        rh6_le_5=int((f.RH_6 <= 5).sum()), rh6_ge_99_9=int((f.RH_6 >= 99.9).sum()),
        identical_rv_columns=f.rv1.equals(f.rv2),
        unchanged_t2_steps=int(f.T2.diff().eq(0).sum()),
    )
    return result


def iob(archive):
    f = pd.read_csv(one_member(archive, "df_IOB_PreProcessed.csv"))
    t = times("iob", f.Date_UTC)  # File is naive. UTC comes from Table 4.
    result = profile(f, t)
    minutes = t.diff().dt.total_seconds().div(60)
    windows = f[["Win_N", "Win_E", "Win_S", "Win_W"]]
    changed = minutes.eq(1) & f.Win_Conf.ne(f.Win_Conf.shift())
    core = ["T_E_70", "RH_E_70", "T_a", "RH_a", "S_GH", "Win_Conf"]
    # Count only simultaneous availability. No future labels or features are built.
    probe = f.filter(regex=r"^(AS|AD)_Ext_[NEWS]_150$")
    co2 = f.loc[t.dt.normalize().eq(pd.Timestamp("2023-06-22")), "CO2_Ext"]
    exterior_direction = probe.filter(like="AD_")
    gaps = {}
    for field in ("T_a", "T_E_70"):
        absent = f[field].isna()
        gaps[field] = {
            "runs": int((absent & ~absent.shift(fill_value=False)).sum()),
            "first_missing": t[absent].min().isoformat(), "last_missing": t[absent].max().isoformat()
        }
    result.update(
        ranges=ranges(f, core[:-1] + ["T_W_70", "WS", "Q_MV_in", "CO2_E_70"]),
        missing_minutes_before={t[i].isoformat(): int(minutes[i] - 1) for i in minutes[minutes > 1].index},
        missing_runs=gaps, complete_core_rows=int(f[core].notna().all(axis=1).sum()),
        exterior_missing=int(probe.isna().sum().sum()),
        exterior_values_per_row=probe.notna().sum(axis=1).value_counts().to_dict(),
        constants={c: str(f[c].iloc[0]) for c in f if f[c].nunique(dropna=False) == 1},
        configurations=f.Win_Conf.value_counts().to_dict(),
        configuration_patterns={
            str(conf): group[windows.columns].drop_duplicates().astype(int).values.tolist()
            for conf, group in f.groupby("Win_Conf")
        },
        window_order=list(windows.columns),
        isopen_disagreements=int(windows.any(axis=1).ne(f.isOpen).sum()),
        transitions=int(changed.sum()),
        minutes_by_hour=t.dt.hour.value_counts().sort_index().to_dict(),
        open_minutes_by_hour=f.isOpen.groupby(t.dt.hour).sum().to_dict(),
        negative_speed_cells=int(f.filter(regex=r"^AS_(?!AD)").lt(0).sum().sum()),
        exterior_direction_outside_0_360=int(((exterior_direction < 0) | (exterior_direction > 360)).sum().sum()),
        june22_co2_ext={"count": int(co2.count()), "min": float(co2.min()),
                        "max": float(co2.max()), "equal_450": int(co2.eq(450).sum())},
    )
    return result


def annex_member(name, stream):
    f = pd.read_csv(stream)
    if name.startswith("ds1-"):
        if not (pd.isna(f.at[0, "Time"]) and f.at[0, "Tout"] == "C" and f.at[0, "FloRadE"] == "l/s"):
            raise ValueError("Review DS1 units row before counting measurements")
        f = f.iloc[1:]
    clock = times(name, f.iloc[:, 0])
    result = profile(f, clock)
    if name.startswith("ds4-"):
        # Compare both signs to the field definition in the data paper.
        result["ranges"] = ranges(f, ["T_int", "T_ext", "T_slab", "T_diff"])
        difference = f.T_int - f.T_ext
        result["max_abs_discrepancy_c"] = {
            "indoor_minus_outdoor": round(float((f.T_diff - difference).abs().max()), 6),
            "outdoor_minus_indoor": round(float((f.T_diff + difference).abs().max()), 6),
        }
    if name.startswith("ds5-"):
        result["longest_time_only_run"] = longest_run(f.iloc[:, 1:].isna().all(axis=1), clock)
    if name.startswith("ds6-"):
        humidity = f.filter(like="relative humidity")
        result["rh_outside_0_100"] = ((humidity < 0) | (humidity > 100)).sum().to_dict()
        result["ranges"] = ranges(f, list(humidity))
    return result


def annex(archive):
    files = {}
    with ZipFile(one_member(archive, "6_datasets.zip")) as nested:
        for name in sorted(nested.namelist()):
            if name.endswith(".csv"):
                with nested.open(name) as stream:
                    files[name] = annex_member(name, stream)
    return {"rows": sum(v["rows"] for v in files.values()),
            "missing_cells": sum(v["missing_cells"] for v in files.values()), "files": files}

def zenodo(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        codes, labels, units, *body = csv.reader(stream, delimiter=";")
    runs = [r for r in body if r and r[0].strip().isdigit()]
    if any(len(r) != len(labels) for r in runs):
        raise ValueError("Unexpected façade record width")
    # Column position distinguishes recalibrated readings with repeated tag names.
    keys = [f"{tag} ({code})" if i >= 6 else tag for i, (tag, code) in enumerate(zip(labels, codes))]
    if len(set(keys)) != len(labels):
        raise ValueError("Ambiguous façade sensor names")
    f = pd.DataFrame(runs, columns=keys).replace("", None).apply(pd.to_numeric)
    result = profile(f)
    result.update(
        distinct_std_order=int(f.StdOrder.nunique()),
        distinct_factor_combinations=len(f[keys[1:5]].drop_duplicates()),
        footer_notes=sum(1 for r in body if r and any(r) and not r[0].strip().isdigit()),
        factors={k: f[k].value_counts().to_dict() for k in keys[1:5]},
        opening_unit=units[4],
        annotated_channels={flag: sum(c.endswith(flag) for c in codes) for flag in "?!-"},
        temperature_review={k: int(((f[k] < -40) | (f[k] > 80)).sum())
                            for k, u in zip(keys, units) if u == "degC" and
                            ((f[k] < -40) | (f[k] > 80)).any()},
    )
    return result


def audit():
    data = json.loads(MANIFEST.read_text(encoding="utf-8"))
    sources = {}
    hashes = {}
    for dataset in data["datasets"]:
        for item in dataset["local_files"]:
            path = PROJECT / item["path"]
            if path.stat().st_size != item["size_bytes"] or digest(path) != item["sha256"]:
                raise ValueError(f"Source differs from manifest: {path}. Check file and line endings.")
            hashes[path.name] = item["sha256"]
            if item.get("role", "primary") == "primary":
                sources[dataset["id"]] = path
    result = {"schema": 1, "source_sha256": hashes}
    for key, dataset_id, reader in (
        ("uci", "uci_appliances_energy_374", uci),
        ("iob", "iob_testhouse_ventilation_v2", iob),
        ("annex81", "annex81_six_buildings_v3", annex),
    ):
        with ZipFile(sources[dataset_id]) as archive:
            result[key] = reader(archive)
    result["zenodo"] = zenodo(sources["zenodo_dsf_6187723_complete"])
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--save", action="store_true", help="Update the aggregate audit report only")
    mode.add_argument("--check", action="store_true", help="Compare the raw scan with the saved report")
    args = parser.parse_args()
    output = json.dumps(audit(), indent=2, allow_nan=False) + "\n"
    if args.check:
        if json.loads(output) != json.loads(REPORT.read_text(encoding="utf-8")):
            raise SystemExit("Audit changed. Review the sources and parser before updating the report.")
        print("Audit matches the saved report for all four sources.")
    elif args.save:
        REPORT.write_text(output, encoding="utf-8")
        print(f"Wrote {REPORT.relative_to(PROJECT)}")
    else:
        print(output, end="")


if __name__ == "__main__":
    main()
