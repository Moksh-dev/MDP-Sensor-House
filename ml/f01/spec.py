"""Approved F01 protocol. Intervals are half-open on the unzoned UCI clock."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "research" / "datasets"
OUTPUT = DATA / "processed" / "f01"
SOURCE_ID = "uci_appliances_energy_374"
MEMBER = "energydata_complete.csv"
MEMBER_SHA256 = "2820bf712ad0275cb18b85a05250926100d8e65ebb9f4d2d016ca91ea152a25d"
VERSION = "f01-v1"
CADENCE = 10
HISTORY = 60
PRIMARY = 30
HORIZONS = (10, PRIMARY, 60)
BLOCKS = {
    "train": ("2016-01-11 17:00", "2016-04-01 00:00"),
    "selection": ("2016-04-01 00:00", "2016-04-22 00:00"),
    "calibration": ("2016-04-22 00:00", "2016-05-06 00:00"),
    "test": ("2016-05-06 00:00", "2016-05-27 18:10"),
}

# These are source-specific unit sanity checks. They never clip or convert values.
UNITS = {"T2": "degC", "T6": "degC", "RH_2": "percent"}
LIMITS = {"T2": (0, 50), "T6": (-40, 60), "RH_2": (0, 100)}
LAGS = {
    "indoor_c": ("T2", 0),
    "indoor_lag10_c": ("T2", 10),
    "indoor_lag20_c": ("T2", 20),
    "indoor_lag30_c": ("T2", 30),
    "indoor_lag60_c": ("T2", 60),
    "outdoor_c": ("T6", 0),
    "outdoor_lag30_c": ("T6", 30),
    "indoor_rh_pct": ("RH_2", 0),
}
GROUPS = {
    "current": ("indoor_c",),
    "history": ("indoor_lag10_c", "indoor_lag20_c", "indoor_lag30_c", "indoor_lag60_c"),
    "outdoor": ("outdoor_c", "outdoor_lag30_c"),
    "humidity": ("indoor_rh_pct",),
    "clock": ("time_sin", "time_cos"),
}
FEATURES = tuple(name for group in GROUPS.values() for name in group)
TIMES = ("history_start", "origin", "target_time")
TARGETS = ("target_c", "delta_c")
COLUMNS = TIMES + FEATURES + TARGETS
STAMP = "%Y-%m-%d %H:%M:%S"
