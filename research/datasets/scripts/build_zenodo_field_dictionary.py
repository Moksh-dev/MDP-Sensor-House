#!/usr/bin/env python3
"""Join Zenodo 6187723 CSV columns to the publisher's Guide.xlsx sensor dictionary."""
from __future__ import annotations

import csv
from collections import Counter
from pathlib import Path

try:
    from openpyxl import load_workbook
except ImportError as exc:  # pragma: no cover - optional companion utility
    raise SystemExit("This optional guide-export script requires openpyxl.") from exc

ROOT = Path(__file__).resolve().parents[1]
PACKAGE = ROOT / "raw" / "natural_ventilation" / "zenodo_dsf_6187723_complete"
CSV_PATH = PACKAGE / "Complete_data.csv"
GUIDE_PATH = PACKAGE / "Guide.xlsx"
OUTPUT = ROOT / "metadata" / "zenodo_6187723_sensor_dictionary.csv"


def main() -> int:
    workbook = load_workbook(GUIDE_PATH, read_only=True, data_only=True)
    sheet = workbook["Tags"]
    guide: dict[str, dict[str, str]] = {}
    for row in sheet.iter_rows(min_row=3, values_only=True):
        tag_id = str(row[5]).strip() if row[5] is not None else ""
        if not tag_id:
            continue
        guide[tag_id] = {
            "tag_name": str(row[6] or ""),
            "guide_unit": str(row[7] or ""),
            "description": str(row[8] or ""),
        }

    with CSV_PATH.open("r", encoding="utf-8-sig", newline="") as stream:
        reader = csv.reader(stream, delimiter=";")
        instrument_codes = next(reader)
        source_names = next(reader)
        units = next(reader)
        data_rows = [row for row in reader if row and row[0].strip().lstrip("+-").isdigit()]

    duplicate_counts: Counter[str] = Counter()
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT.open("w", encoding="utf-8", newline="") as stream:
        fields = [
            "column_key", "source_column_name", "instrument_code", "guide_tag_name",
            "unit_in_data_csv", "unit_in_publisher_guide", "guide_description",
            "data_type", "missing_values_in_49_runs", "source_code_annotation",
        ]
        writer = csv.DictWriter(stream, fieldnames=fields)
        writer.writeheader()
        for index, source_name in enumerate(source_names):
            source_name = source_name.strip()
            duplicate_counts[source_name] += 1
            column_key = source_name if duplicate_counts[source_name] == 1 else f"{source_name}__{duplicate_counts[source_name]}"
            values = [row[index].strip() if index < len(row) else "" for row in data_rows]
            nonempty = [value for value in values if value]
            if not nonempty:
                data_type = "empty"
            else:
                try:
                    parsed = [float(value.replace(",", ".")) for value in nonempty]
                    data_type = "integer" if all(value.is_integer() for value in parsed) else "numeric"
                except ValueError:
                    data_type = "text/categorical"
            instrument_code = instrument_codes[index].strip() if index < len(instrument_codes) else ""
            description = guide.get(source_name, {})
            annotation = ""
            if instrument_code.endswith("?"):
                annotation = "publisher note: sensor malfunction/defective"
            elif instrument_code.endswith("!"):
                annotation = "publisher note: recalibrated measurement"
            elif instrument_code.endswith("-"):
                annotation = "publisher note: sensor position changed"
            writer.writerow({
                "column_key": column_key,
                "source_column_name": source_name,
                "instrument_code": instrument_code,
                "guide_tag_name": description.get("tag_name", ""),
                "unit_in_data_csv": units[index].strip() if index < len(units) else "",
                "unit_in_publisher_guide": description.get("guide_unit", ""),
                "guide_description": description.get("description", ""),
                "data_type": data_type,
                "missing_values_in_49_runs": len(values) - len(nonempty),
                "source_code_annotation": annotation,
            })
    print(f"Wrote {len(source_names)} field mappings from publisher guide: {OUTPUT.relative_to(ROOT.parent.parent)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
