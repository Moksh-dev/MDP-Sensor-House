#!/usr/bin/env python3
"""Join IOB CSV fields with the publisher's Table 4 schema."""
from __future__ import annotations

import csv
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INSPECTION = ROOT / "reports" / "data_inspection.json"
SOURCE_DOC = (
    ROOT / "interim" / "iob_testhouse_ventilation_v2"
    / "IOB_TestHouse_Ventilation_WindowOpenings_MetabolicCO2"
    / "DatasetDescriptionVisualization.docx"
)
OUT = ROOT / "metadata" / "iob_testhouse_data_dictionary.csv"
TABLE_GROUPS = {
    0: "Time scale",
    1: "Weather data",
    2: "Building data",
    3: "Measured temperature and relative humidity",
    4: "Measured air speed and direction",
    5: "Measured CO2",
}


def main() -> None:
    try:
        from docx import Document
    except ImportError as exc:
        raise SystemExit("Install python-docx to read the publisher's field table") from exc

    inspection = json.loads(INSPECTION.read_text(encoding="utf-8"))
    scan = next(
        item for item in inspection["files"]
        if "df_IOB_PreProcessed.csv" in (item.get("member") or "")
    )
    source_table = Document(SOURCE_DOC).tables[3]
    fields = scan["column_names"]
    mapped: dict[str, dict[str, str]] = {}

    for row in source_table.rows[1:]:
        for col_index, group in TABLE_GROUPS.items():
            cell = row.cells[col_index].text.replace("\n", " ").strip()
            if not cell:
                continue
            for field in fields:
                match = re.search(
                    rf"(?<![A-Za-z0-9_]){re.escape(field)}\s*\[([^\]]+)\]",
                    cell,
                )
                if match:
                    mapped[field] = {"group": group, "unit": match.group(1).strip()}
                elif re.search(rf"(?<![A-Za-z0-9_]){re.escape(field)}(?![A-Za-z0-9_])", cell):
                    mapped[field] = {"group": group, "unit": "Not stated in Table 4"}

    type_map = scan.get("inferred_types_from_first_1200_nonmissing_values", {})
    missing_map = scan.get("missing_by_column", {})
    with OUT.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(
            handle,
            fieldnames=[
                "field", "publisher_group", "publisher_unit", "observed_type",
                "missing_values", "missing_percent", "source_mapping_note",
            ],
        )
        writer.writeheader()
        for field in fields:
            source = mapped.get(field)
            if field == "Date_UTC":
                unit = "yyyy-mm-dd hh:mm:ss (UTC per publisher schema)"
            else:
                unit = source["unit"] if source else "Not stated"
            note = (
                "Matched to publisher Table 4."
                if source
                else "Present in the CSV but absent from publisher Table 4; confirm semantics before use."
            )
            if source and source["unit"] == "Not stated in Table 4":
                note = "Listed in publisher Table 4, but no unit is supplied there."
            missing = int(missing_map.get(field, 0))
            writer.writerow(
                {
                    "field": field,
                    "publisher_group": source["group"] if source else "Unmapped in publisher table",
                    "publisher_unit": unit,
                    "observed_type": type_map.get(field, "not inferred"),
                    "missing_values": missing,
                    "missing_percent": f"{100 * missing / scan['rows']:.4f}",
                    "source_mapping_note": note,
                }
            )

    print(f"Wrote {len(fields)} field mappings to {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
