"""Build or verify the local F01 tables. No fitting, scaling or model selection."""
from __future__ import annotations

import argparse
import json
import platform
from pathlib import Path

import numpy as np
import pandas as pd

from . import spec as s
from .dataset import load_source, read_samples, samples, sha256


def csv_bytes(table):
    return table.to_csv(index=False, date_format=s.STAMP, lineterminator="\n").encode("utf-8")


def build():
    raw, source = load_source()
    files, counts, stats, omitted = {}, [], [], []
    previous_stop = raw.index[0]
    for name, (left, right) in s.BLOCKS.items():
        start, stop = pd.Timestamp(left), pd.Timestamp(right)
        if start != previous_stop or stop <= start:
            raise ValueError("F01 partitions must be consecutive and disjoint")
        previous_stop = stop
        block = raw.loc[(raw.index >= start) & (raw.index < stop)]
        for h in s.HORIZONS:
            table, excluded = samples(block, start, stop, h)
            if table.empty or table.isna().any().any() or len(table) + len(excluded) != len(block):
                raise ValueError(f"Invalid sample accounting for {name} at {h} min")
            files[f"h{h}/{name}.csv"] = csv_bytes(table)
            omitted.append(excluded.assign(partition=name, horizon_min=h))
            counts.append(dict(
                partition=name, horizon_min=h, raw_rows=len(block),
                short_history=int(excluded.reason.eq("history_outside_block").sum()),
                late_target=int(excluded.reason.eq("target_outside_block").sum()),
                clock_gap=int(excluded.reason.eq("clock_gap").sum()), samples=len(table),
                first_origin=table.origin.iloc[0], last_origin=table.origin.iloc[-1],
                last_target=table.target_time.iloc[-1],
            ))
            numeric = table[list(s.FEATURES + s.TARGETS)]
            # For reporting only. No statistic is ever fed back into a feature.
            detail = numeric.agg(["count", "min", "mean", "std", "max"]).T
            detail["missing"] = numeric.isna().sum()
            detail["count"] = detail["count"].astype(int)
            stats.append(detail.rename_axis("field").reset_index().assign(partition=name, horizon_min=h))
    if previous_stop != raw.index[-1] + pd.Timedelta(minutes=s.CADENCE):
        raise ValueError("Incomplete raw clock coverage")
    summary = pd.DataFrame(counts)
    files["summary.csv"] = csv_bytes(summary)
    files["statistics.csv"] = csv_bytes(pd.concat(stats, ignore_index=True).round(9))
    files["excluded_origins.csv"] = csv_bytes(pd.concat(omitted, ignore_index=True))
    folder = Path(__file__).parent
    code_hashes = {name: sha256((folder / name).read_text(encoding="utf-8").encode("utf-8"))
                   for name in ["spec.py", "dataset.py", "prepare.py", "requirements.txt"]}
    provenance = {
        "version": s.VERSION, "source": source,
        "creator": "Luis Candanedo, UCI Appliances Energy Prediction (2017)",
        "license_url": "https://creativecommons.org/licenses/by/4.0/",
        "derivation": "Local clock, complete within-block windows, exact lags, daily cycle and direct T2 labels.",
        "clock": "Naive source clock. Each row is usable only after the interval closes.",
        "cadence_min": s.CADENCE, "history_min": s.HISTORY, "primary_min": s.PRIMARY,
        "horizons_min": s.HORIZONS, "partitions_start_inclusive_end_exclusive": s.BLOCKS,
        "range_checks": s.LIMITS, "feature_source_and_lag_min": s.LAGS,
        "predictor_groups": s.GROUPS, "targets": {"target_c": "T2(t+h)", "delta_c": "T2(t+h) - T2(t)"},
        "columns": s.COLUMNS, "runtime": {"python": platform.python_version(),
                                            "numpy": np.__version__, "pandas": pd.__version__},
        "code_sha256_lf": code_hashes, "sha256": {k: sha256(v) for k, v in files.items()},
    }
    files["provenance.json"] = (json.dumps(provenance, indent=2, allow_nan=False) + "\n").encode()
    return files, summary


def verify(files, directory):
    changed = [name for name, expected in files.items()
               if not (directory / name).is_file() or (directory / name).read_bytes() != expected]
    if changed:
        raise ValueError("Missing or different F01 outputs: " + ", ".join(changed))


def save(files, directory):
    # Replace only the named derived outputs. Write the checksum manifest last.
    for name, data in files.items():
        path = directory / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    verify(files, directory)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group(required=True)
    modes.add_argument("--write", action="store_true", help="Build the local F01 tables and verify them")
    modes.add_argument("--check", action="store_true", help="Rebuild in memory and compare all expected bytes")
    modes.add_argument("--preview", action="store_true", help="Show three training samples only")
    parser.add_argument("--horizon", type=int, choices=s.HORIZONS, default=s.PRIMARY, help="For --preview")
    args = parser.parse_args()
    if args.preview:
        rows = read_samples("train", args.horizon)
        preview = rows.iloc[[0, 120, -1]].set_index("origin").T
        print(preview.to_string(float_format=lambda value: f"{value:.6f}"))
        return
    files, summary = build()
    if args.write:
        save(files, s.OUTPUT)
    else:
        verify(files, s.OUTPUT)
    print(summary.to_string(index=False))
    print(f"Verified {len(files)} files in {s.OUTPUT.relative_to(s.ROOT)}. No model fitted.")


if __name__ == "__main__":
    main()
