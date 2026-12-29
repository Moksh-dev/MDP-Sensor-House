#!/usr/bin/env python3
"""Inspect acquired CSV/TSV files; preserve inputs and report schema, quality and cadence."""
from __future__ import annotations

import csv
import hashlib
import io
import json
import re
import zipfile
from collections import Counter
from datetime import datetime
from pathlib import Path
from statistics import median
from typing import Iterable, TextIO

ROOT = Path(__file__).resolve().parents[1]
PROJECT = ROOT.parent.parent
REPORT = ROOT / "reports" / "data_inspection.json"
MISSING_MARKERS = {"", "na", "n/a", "nan", "null", "none", "-", "--"}


def normal(value: str | None) -> str:
    return (value or "").strip()


def parse_time(value: str, member: str | None = None) -> tuple[datetime | None, bool]:
    value = normal(value)
    if not value:
        return None, False
    # Annex 81 uses different date orders. Varennes switches separators within the file.
    filename = (member or "").rsplit("!", 1)[-1]
    if filename == "ds4-Varennes-library.csv":
        return datetime.strptime(value.replace(".", "/"), "%m/%d/%Y %H:%M"), False
    if filename in {"ds6-Case1.csv", "ds6-Case2.csv"}:
        return datetime.strptime(value, "%d/%m/%Y %H:%M"), False
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return dt, dt.tzinfo is not None
    except ValueError:
        for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M", "%d/%m/%Y %H:%M:%S", "%m/%d/%Y %H:%M:%S", "%Y-%m-%d", "%d.%m.%Y %H:%M:%S"):
            try:
                return datetime.strptime(value, fmt), False
            except ValueError:
                pass
    return None, False


def open_text(binary) -> TextIO:
    return __import__("io").TextIOWrapper(binary, encoding="utf-8-sig", errors="replace", newline="")


def infer_type(values: list[str]) -> str:
    nonempty = [v for v in values if normal(v).lower() not in MISSING_MARKERS]
    if not nonempty:
        return "empty"
    if all(parse_time(v)[0] is not None for v in nonempty):
        return "datetime"
    try:
        for value in nonempty:
            float(value.replace(",", "."))
        return "numeric"
    except ValueError:
        pass
    if all(v.lower() in {"true", "false", "0", "1", "open", "closed"} for v in nonempty):
        return "boolean/categorical"
    return "text/categorical"


def inspect_stream(stream: TextIO, label: str, member: str | None = None) -> dict:
    sample = stream.read(8192)
    stream.seek(0)
    try:
        dialect = csv.Sniffer().sniff(sample, delimiters=",;\t|")
    except csv.Error:
        dialect = csv.excel
    reader = csv.reader(stream, dialect)
    try:
        first_header = [h.strip() for h in next(reader)]
    except StopIteration:
        return {"file": label, "member": member, "error": "empty tabular file"}

    headers = first_header
    units_row: list[str] = []
    skipped_header_rows = 0
    if (member or "").rsplit("!", 1)[-1] == "ds1-PRBS-5min.csv":
        units_row = [h.strip() for h in next(reader, [])]
        if len(units_row) != len(headers) or units_row[:3] != ["", "l/s", "l/s"]:
            raise ValueError("Unexpected Annex 81 DS1 units row")
        skipped_header_rows = 1
    if first_header and first_header[0].upper() == "RSD":
        semantic = [h.strip() for h in next(reader, [])]
        units_row = [h.strip() for h in next(reader, [])]
        if semantic and semantic[0].lower() == "stdorder":
            headers = semantic
            skipped_header_rows = 2
    source_headers = headers[:]
    # Preserve repeated instrument channel names while making JSON maps unambiguous.
    seen_headers: Counter = Counter()
    headers = []
    for header in source_headers:
        seen_headers[header] += 1
        headers.append(header if seen_headers[header] == 1 else f"{header}__{seen_headers[header]}")
    width = len(headers)
    units = [units_row[i] if i < len(units_row) else "" for i in range(width)]
    units_by_column = {h: units[i] for i, h in enumerate(headers)}
    channel_codes = {h: first_header[i] for i, h in enumerate(headers) if i < len(first_header) and first_header[i]}
    counts = [0] * width
    samples: list[list[str]] = [[] for _ in range(width)]
    numeric_min = [None] * width
    numeric_max = [None] * width
    rows = 0
    duplicate_hashes: set[bytes] = set()
    duplicate_count = 0
    duplicate_cap = 1_500_000
    time_col = next((i for i, h in enumerate(headers) if re.search(r"time|date|timestamp|datetime", h, re.I)), None)
    times: list[datetime] = []
    aware_flags: set[bool] = set()
    temp_outlier_count = 0
    rh_outlier_count = 0
    factors: dict[str, Counter] = {}
    footer_notes: list[str] = []

    for row in reader:
        if not row or all(not normal(x) for x in row):
            continue
        if first_header and first_header[0].upper() == "RSD" and row and not normal(row[0]).lstrip("+-").isdigit():
            note = ";".join(normal(x) for x in row).strip(";")
            if note:
                footer_notes.append(note)
            continue
        rows += 1
        row = row[:width] + [""] * max(0, width - len(row))
        for i, value in enumerate(row[:width]):
            value = normal(value)
            if value.lower() in MISSING_MARKERS:
                counts[i] += 1
            elif len(samples[i]) < 1200:
                samples[i].append(value)
            header = headers[i]
            unit = units[i].strip().lower()
            is_temp = unit in {"degc", "°c", "c", "celsius"} or bool(re.search(r"temp|(^t\d?$)|^t_?(?:out|outdoor)$|^to$|outdoor.?t|indoor.?t", header, re.I))
            is_rh = (unit in {"%", "%rh", "rh%"} and ("rh" in header.lower() or "humid" in header.lower())) or bool(re.search(r"(^rh)|humid", header, re.I))
            if value and is_temp:
                try:
                    number = float(value.replace(",", "."))
                    numeric_min[i] = number if numeric_min[i] is None else min(numeric_min[i], number)
                    numeric_max[i] = number if numeric_max[i] is None else max(numeric_max[i], number)
                    if number < -40 or number > 80:
                        temp_outlier_count += 1
                except ValueError:
                    pass
            if value and is_rh:
                try:
                    number = float(value.replace(",", "."))
                    if number < 0 or number > 100:
                        rh_outlier_count += 1
                except ValueError:
                    pass
        for factor in ("Radiation", "Temperature", "Slat angle", "Opening size", "Fans", "StdOrder"):
            if factor in source_headers:
                j = source_headers.index(factor)
                if normal(row[j]):
                    factors.setdefault(factor, Counter())[normal(row[j])] += 1
        if rows <= duplicate_cap:
            fingerprint = hashlib.blake2b("\x1f".join(row).encode("utf-8", errors="replace"), digest_size=12).digest()
            if fingerprint in duplicate_hashes:
                duplicate_count += 1
            else:
                duplicate_hashes.add(fingerprint)
        if time_col is not None:
            dt, aware = parse_time(row[time_col], member)
            if dt:
                if len(times) < 200_000:
                    times.append(dt)
                aware_flags.add(aware)

    types = [infer_type(v) for v in samples]
    if time_col is not None and len(times) == rows and rows:
        types[time_col] = "datetime"
    time_deltas = [(b - a).total_seconds() for a, b in zip(times, times[1:]) if (b - a).total_seconds() > 0]
    cadence = "not applicable (no timestamp column)" if time_col is None else "event-based/irregular"
    if time_deltas:
        mid = median(time_deltas)
        cadence = f"median {mid:g} seconds" if len(set(round(x, 3) for x in time_deltas)) > 1 else f"{mid:g} seconds (observed sample)"
    return {
        "file": label,
        "member": member,
        "rows": rows,
        "columns": width,
        "header_rows_skipped_after_channel_header": skipped_header_rows,
        "unit_row_present": bool(units_row),
        "footer_notes": footer_notes,
        "column_names": headers,
        "source_column_names": source_headers,
        "units_by_column": units_by_column,
        "instrument_code_by_column": channel_codes,
        "inferred_types_from_first_1200_nonmissing_values": dict(zip(headers, types)),
        "missing_by_column": dict(zip(headers, counts)),
        "duplicate_rows_exact_hash_first_1500000_rows": duplicate_count if rows <= duplicate_cap else None,
        "duplicate_check_limit_rows": duplicate_cap,
        "timestamp_column_detected": headers[time_col] if time_col is not None else None,
        "timestamp_start_in_scan": times[0].isoformat() if times else None,
        "timestamp_end_in_scan": times[-1].isoformat() if times else None,
        "timestamp_timezone": "aware" if aware_flags == {True} else "naive" if aware_flags == {False} else "mixed/unknown" if aware_flags else "not parseable",
        "estimated_sampling": cadence,
        "temperature_min_by_column": {headers[i]: numeric_min[i] for i in range(width) if numeric_min[i] is not None},
        "temperature_max_by_column": {headers[i]: numeric_max[i] for i in range(width) if numeric_max[i] is not None},
        "temperature_outside_generic_-40_to_80C_count": temp_outlier_count,
        "RH_outside_0_to_100_percent_count": rh_outlier_count,
        "experimental_factor_value_counts": {key: dict(value) for key, value in factors.items()},
    }


def walk_zip_tabular_members(archive: zipfile.ZipFile, prefix: tuple[str, ...] = (), depth: int = 0) -> Iterable[tuple[str, ...]]:
    for member in archive.namelist():
        suffix = Path(member).suffix.lower()
        if member.endswith("/"):
            continue
        if suffix in {".csv", ".tsv", ".txt"}:
            yield prefix + (member,)
        elif suffix == ".zip" and depth < 3:
            try:
                with zipfile.ZipFile(io.BytesIO(archive.read(member))) as nested:
                    yield from walk_zip_tabular_members(nested, prefix + (member,), depth + 1)
            except (OSError, zipfile.BadZipFile):
                continue


def inspect_zip_member(path: Path, chain: tuple[str, ...], label: str) -> dict:
    buffers: list[io.BytesIO] = []
    archive = zipfile.ZipFile(path)
    try:
        for member in chain[:-1]:
            buffer = io.BytesIO(archive.read(member))
            buffers.append(buffer)
            archive.close()
            archive = zipfile.ZipFile(buffer)
        with archive.open(chain[-1]) as binary:
            return inspect_stream(open_text(binary), label, "!".join(chain))
    finally:
        archive.close()
        for buffer in buffers:
            buffer.close()


def walk_sources() -> Iterable[tuple[Path, tuple[str, ...]]]:
    base = ROOT / "raw"
    if not base.exists():
        return
    for path in base.rglob("*"):
        if path.is_file():
            if path.suffix.lower() in {".csv", ".tsv", ".txt"}:
                yield path, ()
            elif path.suffix.lower() == ".zip":
                try:
                    with zipfile.ZipFile(path) as archive:
                        for chain in walk_zip_tabular_members(archive):
                            yield path, chain
                except zipfile.BadZipFile:
                    continue


def make_uci_temperature_plot() -> str | None:
    archive_path = ROOT / "raw" / "indoor_outdoor_temperature" / "uci_appliances_energy_374" / "appliances+energy+prediction.zip"
    if not archive_path.is_file():
        return None
    points: list[tuple[int, float, float, float]] = []
    row_count = 0
    with zipfile.ZipFile(archive_path) as archive:
        csv_name = next((n for n in archive.namelist() if Path(n).name == "energydata_complete.csv"), None)
        if not csv_name:
            return None
        with archive.open(csv_name) as binary:
            for row in csv.DictReader(open_text(binary)):
                try:
                    indoor = float(row["T2"])
                    outdoor = float(row["T_out"])
                except (KeyError, TypeError, ValueError):
                    row_count += 1
                    continue
                if row_count % 20 == 0:
                    points.append((row_count, indoor, outdoor, indoor - outdoor))
                row_count += 1
    if not points:
        return None
    width, height = 1100, 700
    left, right = 82, 1060
    top1, bottom1 = 85, 330
    top2, bottom2 = 415, 645
    values = [v for p in points for v in p[1:3]]
    deltas = [p[3] for p in points]
    tmin, tmax = min(values) - 1, max(values) + 1
    dmin, dmax = min(deltas) - 1, max(deltas) + 1
    xmax = max(1, row_count - 1)

    def coord(x: int, value: float, bounds: tuple[float, float], top: int, bottom: int) -> tuple[float, float]:
        lo, hi = bounds
        return left + (right - left) * x / xmax, bottom - (bottom - top) * (value - lo) / (hi - lo)

    def polyline(series: list[tuple[int, float]], bounds: tuple[float, float], top: int, bottom: int, color: str) -> str:
        xy = [coord(x, y, bounds, top, bottom) for x, y in series]
        points_text = " ".join(f"{x:.1f},{y:.1f}" for x, y in xy)
        return f'<polyline fill="none" stroke="{color}" stroke-width="1.5" points="{points_text}"/>'

    svg = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" role="img">',
           '<rect width="100%" height="100%" fill="white"/>',
           '<style>text{font-family:Arial,sans-serif;fill:#243042}.axis{stroke:#687385;stroke-width:1}.grid{stroke:#d9dee7;stroke-width:1}</style>',
           '<text x="550" y="30" text-anchor="middle" font-size="22" font-weight="bold">UCI Appliances Energy Prediction: measured temperatures</text>',
           '<text x="550" y="53" text-anchor="middle" font-size="13">19,735 records; every 20th observed record plotted; source timestamps have no timezone</text>']
    for i in range(5):
        value = tmin + (tmax - tmin) * i / 4
        y = bottom1 - (bottom1 - top1) * i / 4
        svg.append(f'<line class="grid" x1="{left}" y1="{y:.1f}" x2="{right}" y2="{y:.1f}"/><text x="{left-10}" y="{y+4:.1f}" text-anchor="end" font-size="12">{value:.1f}</text>')
    svg.extend([f'<line class="axis" x1="{left}" y1="{top1}" x2="{left}" y2="{bottom1}"/>', f'<line class="axis" x1="{left}" y1="{bottom1}" x2="{right}" y2="{bottom1}"/>',
                f'<text transform="translate(22 {(top1+bottom1)//2}) rotate(-90)" text-anchor="middle" font-size="14">Temperature (°C)</text>',
                polyline([(p[0], p[1]) for p in points], (tmin, tmax), top1, bottom1, "#c43b43"),
                polyline([(p[0], p[2]) for p in points], (tmin, tmax), top1, bottom1, "#2878b5"),
                '<line x1="790" y1="72" x2="820" y2="72" stroke="#c43b43" stroke-width="3"/><text x="827" y="77" font-size="13">Living-room T2</text>',
                '<line x1="945" y1="72" x2="975" y2="72" stroke="#2878b5" stroke-width="3"/><text x="982" y="77" font-size="13">Outdoor T_out</text>',
                '<text x="550" y="375" text-anchor="middle" font-size="15" font-weight="bold">Derived indoor–outdoor difference (T2 − T_out)</text>'])
    for i in range(5):
        value = dmin + (dmax - dmin) * i / 4
        y = bottom2 - (bottom2 - top2) * i / 4
        svg.append(f'<line class="grid" x1="{left}" y1="{y:.1f}" x2="{right}" y2="{y:.1f}"/><text x="{left-10}" y="{y+4:.1f}" text-anchor="end" font-size="12">{value:.1f}</text>')
    svg.extend([f'<line class="axis" x1="{left}" y1="{top2}" x2="{left}" y2="{bottom2}"/>', f'<line class="axis" x1="{left}" y1="{bottom2}" x2="{right}" y2="{bottom2}"/>',
                f'<text transform="translate(22 {(top2+bottom2)//2}) rotate(-90)" text-anchor="middle" font-size="14">Temperature difference (°C)</text>',
                polyline([(p[0], p[3]) for p in points], (dmin, dmax), top2, bottom2, "#6a9c52"),
                f'<text x="{left}" y="{height-22}" font-size="12">2016-01-11</text><text x="{right}" y="{height-22}" text-anchor="end" font-size="12">2016-05-27</text>',
                '<text x="550" y="685" text-anchor="middle" font-size="12">Observed series; the difference is derived and is not a ventilation-benefit label.</text>', '</svg>'])
    plot_dir = ROOT / "reports" / "plots"
    plot_dir.mkdir(parents=True, exist_ok=True)
    plot_path = plot_dir / "uci_appliances_temperature.svg"
    plot_path.write_text("\n".join(svg), encoding="utf-8")
    return str(plot_path.relative_to(PROJECT)).replace("\\", "/")


def main() -> int:
    reports = []
    for path, chain in walk_sources():
        label = str(path.relative_to(PROJECT)).replace("\\", "/")
        try:
            if not chain:
                with path.open("rb") as binary:
                    reports.append(inspect_stream(open_text(binary), label))
            else:
                reports.append(inspect_zip_member(path, chain, label))
        except (OSError, UnicodeError, csv.Error, zipfile.BadZipFile) as exc:
            reports.append({"file": label, "member": "!".join(chain) if chain else None, "error": str(exc)})
    plot = make_uci_temperature_plot()
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    payload = {"files": reports, "visualizations": [plot] if plot else []}
    REPORT.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Inspected {len(reports)} CSV/TSV files; report: {REPORT.relative_to(PROJECT)}")
    if plot:
        print(f"Generated visualization from observed data: {plot}")
    for item in reports:
        print(f"{item['file']}!{item.get('member') or ''}: rows={item.get('rows', 'n/a')}, columns={item.get('columns', 'n/a')}")
    return 0 if not any("error" in item for item in reports) else 1


if __name__ == "__main__":
    raise SystemExit(main())
