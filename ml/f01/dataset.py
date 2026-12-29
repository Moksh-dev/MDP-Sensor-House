"""Load only approved UCI observations and build direct, clock-matched examples."""
from __future__ import annotations

import hashlib
import io
import json
import zipfile

import numpy as np
import pandas as pd

from . import spec as s


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def validate(frame: pd.DataFrame) -> None:
    """Fail on ambiguous clocks or readings. Whole missing ticks are handled as breaks."""
    clock = frame.index
    if not isinstance(clock, pd.DatetimeIndex) or clock.tz is not None or clock.hasnans:
        raise ValueError("Expected valid UCI timestamps without a timezone")
    if frame.empty or not clock.is_monotonic_increasing or not clock.is_unique:
        raise ValueError("Expected nonempty, strictly increasing, unique timestamps")
    if not clock.equals(clock.floor(f"{s.CADENCE}min")):
        raise ValueError("Reading off the ten-minute clock")
    if set(frame.columns) != set(s.UNITS) or not frame.columns.is_unique:
        raise ValueError("Unexpected observation fields")
    for name, (low, high) in s.LIMITS.items():
        values = frame[name]
        if not pd.api.types.is_numeric_dtype(values) or pd.api.types.is_bool_dtype(values):
            raise ValueError(f"{name} must be numeric")
        if values.isna().any() or not values.between(low, high).all():
            raise ValueError(f"Missing or out-of-range {name}, expected {low} to {high} {s.UNITS[name]}")


def parse_csv(data: bytes) -> pd.DataFrame:
    frame = pd.read_csv(io.BytesIO(data), usecols=["date", *s.UNITS],
                        dtype={"date": "string"}, float_precision="round_trip")
    dates = frame.pop("date")
    if not dates.str.fullmatch(r"\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}", na=False).all():
        raise ValueError("Expected an unzoned YYYY-MM-DD HH:MM:SS timestamp")
    frame.index = pd.DatetimeIndex(pd.to_datetime(dates, format=s.STAMP, errors="raise"))
    frame = frame[list(s.UNITS)]
    validate(frame)
    return frame


def load_source():
    manifest = json.loads((s.DATA / "manifest.json").read_text(encoding="utf-8"))
    dataset, = (d for d in manifest["datasets"] if d["id"] == s.SOURCE_ID)
    item, = dataset["local_files"]
    archive = (s.ROOT / item["path"]).read_bytes()
    if len(archive) != item["size_bytes"] or sha256(archive) != item["sha256"]:
        raise ValueError("UCI archive does not match the acquisition manifest")
    with zipfile.ZipFile(io.BytesIO(archive)) as package:
        if package.namelist().count(s.MEMBER) != 1:
            raise ValueError("Expected exactly one UCI CSV")
        data = package.read(s.MEMBER)  # also checks the member CRC
    if sha256(data) != s.MEMBER_SHA256:
        raise ValueError("UCI member differs from the approved F01 source")
    frame = parse_csv(data)
    expected = pd.date_range(s.BLOCKS["train"][0], s.BLOCKS["test"][1],
                             freq=f"{s.CADENCE}min", inclusive="left")
    if not frame.index.equals(expected):
        raise ValueError("F01 needs the audited 2016 UCI clock and ten-minute cadence")
    info = {key: dataset[key] for key in ("id", "doi", "original_url", "license", "acquired_at_utc")}
    info.update(archive=item, member=s.MEMBER, member_sha256=sha256(data),
                rows=len(frame), first=str(frame.index[0]), last=str(frame.index[-1]),
                units=s.UNITS, missing=frame.isna().sum().to_dict())
    return frame, info


def minutes(n):
    return pd.Timedelta(minutes=n)


def features(frame: pd.DataFrame, origins: pd.DatetimeIndex) -> pd.DataFrame:
    """This function has no label or horizon argument. All reads are at or before t."""
    x = pd.DataFrame(index=origins)
    for name, (field, lag) in s.LAGS.items():
        if lag < 0 or lag > s.HISTORY or lag % s.CADENCE:
            raise ValueError(f"Invalid lag for {name}")
        x[name] = frame.loc[origins - minutes(lag), field].to_numpy()
    angle = 2 * np.pi * (origins.hour * 60 + origins.minute) / 1440
    # Normalize negative zero for a stable text representation at whole quadrants.
    x["time_sin"] = np.sin(angle).round(12) + 0.0
    x["time_cos"] = np.cos(angle).round(12) + 0.0
    return x


def samples(raw: pd.DataFrame, start, stop, horizon: int):
    """Split first. Require the full closed support [t-60m, t+h] inside [start, stop)."""
    if horizon not in s.HORIZONS:
        raise ValueError(f"Unsupported horizon {horizon}")
    start, stop = pd.Timestamp(start), pd.Timestamp(stop)
    block = raw.loc[(raw.index >= start) & (raw.index < stop)]
    validate(block)
    clock = block.index
    reason = pd.Series("", index=clock, name="reason")
    # Even ticks not used as features must be present. Never step across a hole.
    for offset in range(-s.HISTORY, horizon + 1, s.CADENCE):
        reason.loc[~(clock + minutes(offset)).isin(clock)] = "clock_gap"
    reason.loc[clock + minutes(horizon) >= stop] = "target_outside_block"
    reason.loc[clock - minutes(s.HISTORY) < start] = "history_outside_block"
    exclusions = reason[reason != ""].rename_axis("origin").reset_index()
    origins = clock[reason == ""]
    future = origins + minutes(horizon)
    rows = features(block, origins)
    rows["history_start"] = origins - minutes(s.HISTORY)
    rows["origin"] = origins
    rows["target_time"] = future
    rows["target_c"] = block.loc[future, "T2"].to_numpy()
    rows["delta_c"] = rows.target_c - rows.indoor_c
    return rows[list(s.COLUMNS)].reset_index(drop=True), exclusions


def read_samples(partition="train", horizon=s.PRIMARY, directory=s.OUTPUT):
    """Verify and read just one table. Keep times and both label columns out of X."""
    if partition not in s.BLOCKS or horizon not in s.HORIZONS:
        raise ValueError("Unknown F01 table")
    manifest = json.loads((directory / "provenance.json").read_text(encoding="utf-8"))
    key = f"h{horizon}/{partition}.csv"
    data = (directory / key).read_bytes()
    if manifest["version"] != s.VERSION or sha256(data) != manifest["sha256"][key]:
        raise ValueError(f"Unverified {key}. Run the preprocessing check.")
    rows = pd.read_csv(io.BytesIO(data), parse_dates=list(s.TIMES), date_format=s.STAMP,
                       float_precision="round_trip")
    if tuple(rows.columns) != s.COLUMNS or rows.isna().any().any():
        raise ValueError(f"Unexpected schema or missing values in {key}")
    return rows


def xy(rows, groups=tuple(s.GROUPS), target="target_c"):
    """Choose predictors by an explicit allowlist, never by dropping one target."""
    if target not in s.TARGETS or not groups or len(set(groups)) != len(groups):
        raise ValueError("Expected one valid target and distinct predictor groups")
    if set(groups) - set(s.GROUPS):
        raise ValueError("Unknown predictor group")
    names = [name for group in groups for name in s.GROUPS[group]]
    return rows[names].copy(), rows[target].copy()
