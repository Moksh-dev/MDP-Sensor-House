"""Inspect guarded development folds. Run the two no-fit references only after approval."""
import argparse
import json

import numpy as np
import pandas as pd

from . import spec as s
from .dataset import read_samples, sha256


def folds(train):
    """Expanding training weeks. Purge history and labels on both sides of each cut."""
    start, stop = map(pd.Timestamp, s.BLOCKS["train"])
    if (train.history_start < start).any() or (train.target_time >= stop).any():
        raise ValueError("Only training-block rows belong in development folds")
    week = pd.Timedelta(days=7)
    for i in (3, 2, 1):
        cut = stop - i * week
        fit = train.loc[train.target_time < cut]
        valid = train.loc[(train.history_start >= cut) & (train.target_time < cut + week)]
        if fit.empty or valid.empty or fit.target_time.max() >= valid.history_start.min():
            raise ValueError("Empty or overlapping development fold")
        yield cut, fit, valid


def references(rows, horizon):
    current = rows["indoor_c"]
    return {
        "persistence": current,
        "trend_30m": current + (current - rows["indoor_lag30_c"]) * horizon / 30,
    }


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--horizon", type=int, choices=s.HORIZONS, default=s.PRIMARY)
    mode = cli.add_mutually_exclusive_group(required=True)
    mode.add_argument("--plan", action="store_true", help="Print fold sizes only")
    mode.add_argument("--baselines", action="store_true", help="Score persistence and past trend on training folds")
    args = cli.parse_args()
    train = read_samples("train", args.horizon)
    results = []
    for cut, fit, valid in folds(train):
        print(f"{cut.date()}  fit={len(fit)}  validate={len(valid)}  "
              f"last fit label={fit.target_time.max()}  first validation input={valid.history_start.min()}")
        if args.plan:
            continue
        for name, prediction in references(valid, args.horizon).items():
            err = prediction - valid.target_c
            results.append(dict(fold_start=str(cut.date()), reference=name, n=len(err),
                                mae_c=float(err.abs().mean()), rmse_c=float(np.sqrt((err ** 2).mean())),
                                bias_c=float(err.mean()), p95_abs_c=float(err.abs().quantile(0.95))))
    if args.baselines:
        path = s.ROOT / "ml" / "artifacts" / "f01" / f"references_h{args.horizon}.json"
        path.parent.mkdir(parents=True, exist_ok=True)
        record = {"protocol": s.VERSION, "horizon_min": args.horizon, "partition": "train",
                  "preprocessing_sha256": sha256((s.OUTPUT / "provenance.json").read_bytes()),
                  "results": results}
        path.write_text(json.dumps(record, allow_nan=False, indent=2) + "\n", encoding="utf-8")
        print(pd.DataFrame(results).to_string(index=False))
        print(f"Saved {path.relative_to(s.ROOT)}")


if __name__ == "__main__":
    main()
