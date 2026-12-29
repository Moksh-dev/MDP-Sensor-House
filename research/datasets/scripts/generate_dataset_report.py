#!/usr/bin/env python3
"""Regenerate acquisition and local-inspection summaries from repository metadata."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROJECT = ROOT.parent.parent


def main() -> int:
    manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    inspected_path = ROOT / "reports" / "data_inspection.json"
    inspection_data = json.loads(inspected_path.read_text(encoding="utf-8")) if inspected_path.exists() else {"files": [], "visualizations": []}
    inspections = inspection_data.get("files", []) if isinstance(inspection_data, dict) else inspection_data
    visualizations = inspection_data.get("visualizations", []) if isinstance(inspection_data, dict) else []
    acquired = [d for d in manifest["datasets"] if d.get("status") == "acquired_verified"]
    pending = [d for d in manifest["datasets"] if d.get("status") != "acquired_verified"]
    summary = ["# Acquisition summary", "", f"Verified acquired datasets: **{len(acquired)}**.", f"Pending/failed datasets in the download manifest: **{len(pending)}**.", "", "| Dataset | Status | Local files |", "|---|---|---|"]
    for d in manifest["datasets"]:
        files = ", ".join(f"`{f['path']}` ({f['size_bytes']:,} bytes, SHA-256 `{f['sha256']}`)" for f in d.get("local_files", [])) or "—"
        summary.append(f"| {d['name']} | {d.get('status', 'pending')} | {files} |")
    summary.extend(["", "Detailed timestamped events, failures and skip decisions are in `metadata/acquisition_events.jsonl`.", ""])
    (ROOT / "reports" / "acquisition_summary.md").write_text("\n".join(summary), encoding="utf-8")

    quality = ["# Dataset quality report", "", "Generated from local file scans. Publisher metadata is not substituted for acquired-file inspection.", "", "| File / member | Rows | Columns | Cadence estimate | Missing fields | Duplicate rows | Temperature flags | RH flags |", "|---|---:|---:|---|---:|---:|---:|---:|"]
    if not inspections:
        quality.append("| No CSV/TSV local files scanned | — | — | Pending | — | — | — | — |")
    for item in inspections:
        if "error" in item:
            quality.append(f"| `{item['file']}` | — | — | Error: {item['error']} | — | — | — | — |")
            continue
        name = item["file"] + (f"!{item['member']}" if item.get("member") else "")
        missing = sum(item.get("missing_by_column", {}).values())
        dup = item.get("duplicate_rows_exact_hash_first_1500000_rows")
        quality.append(f"| `{name}` | {item['rows']} | {item['columns']} | {item['estimated_sampling']} | {missing} | {dup if dup is not None else 'not computed past scan limit'} | {item.get('temperature_outside_generic_-40_to_80C_count', 0)} | {item.get('RH_outside_0_to_100_percent_count', 0)} |")
    quality.extend(["", "Timestamp timezone, start/end, detected columns, missing counts, inferred types, units and temperature ranges are in `data_inspection.json`. Generic range flags are review cues only, not deleted outliers; sensor specifications take precedence.", ""])
    zenodo = next((item for item in inspections if "zenodo_dsf_6187723_complete/Complete_data.csv" in item.get("file", "")), None)
    uci = next((item for item in inspections if "uci_appliances_energy_374" in item.get("file", "")), None)
    iob = next((item for item in inspections if "df_IOB_PreProcessed.csv" in (item.get("member") or "")), None)
    annex = [item for item in inspections if "6_datasets.zip!" in (item.get("member") or "")]
    quality.extend(["## Interpretation notes", ""])
    if uci:
        quality.append(f"- **UCI:** {uci.get('rows'):,} rows at {uci.get('estimated_sampling')}; timestamps are {uci.get('timestamp_timezone')} with no timezone marker, and the scan found {sum(uci.get('missing_by_column', {}).values())} missing values and {uci.get('duplicate_rows_exact_hash_first_1500000_rows')} exact duplicates.")
    if iob:
        total_missing = sum(iob.get("missing_by_column", {}).values())
        quality.append(f"- **IOB test house:** {iob.get('rows'):,} rows ×{iob.get('columns')} fields at {iob.get('estimated_sampling')}; {total_missing:,} missing cells and {iob.get('duplicate_rows_exact_hash_first_1500000_rows')} exact duplicates. The CSV timestamp is naive even though the publisher schema names it `Date_UTC`.")
    if annex:
        annex_rows = sum(item.get("rows", 0) for item in annex)
        annex_missing = sum(sum(item.get("missing_by_column", {}).values()) for item in annex)
        quality.append(f"- **IEA Annex 81:** {len(annex)} CSV files inside the nested archive, {annex_rows:,} rows combined and {annex_missing:,} missing cells; keep the six building studies and their different resolutions/schemas separate.")
        quality.append("- The Annex count excludes the DS1 units row. DS4 uses month-first dates with two separators. DS6 uses day-first dates. See the [forecasting audit](../../../docs/ML_RESEARCH.md) for gaps and limitations.")
    if zenodo:
        notes = len(zenodo.get("footer_notes", []))
        quality.append(f"- **Zenodo 6187723:** {zenodo.get('rows'):,} experiment rows; {notes} explanatory footer notes are preserved separately in the inspection JSON. The first six factor fields have no units in the CSV units row; `Opening size` values need source-guide/record reconciliation before quantitative use.")
        quality.append("- The Zenodo file has no timestamp, so it supports controlled component comparisons rather than time-series model fitting.")
    quality.append("")
    if visualizations:
        quality.extend(["## Visualizations", ""])
        for visualization in visualizations:
            relative = visualization.replace("research/datasets/reports/", "")
            quality.append(f"- [Observed UCI indoor/outdoor temperature plot]({relative})")
        quality.append("")
    (ROOT / "reports" / "dataset_quality_report.md").write_text("\n".join(quality), encoding="utf-8")
    print(f"Updated summaries from {len(acquired)} verified acquisitions and {len(inspections)} inspected tables.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
