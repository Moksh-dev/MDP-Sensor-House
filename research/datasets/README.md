# MDP Sensor House dataset repository

This repository collects public measurements and metadata for research on building thermal response and intelligent natural ventilation. It separates untouched source files (`raw/`), safe extractions and other intermediate material (`interim/`), and any later cleaned/derived data (`processed/`). Raw source files must never be edited in place.

The complete research synthesis is [`DATASET_RESEARCH_REPORT.md`](DATASET_RESEARCH_REPORT.md); the acquisition log, quality scan and generated summary are in `reports/`.

## Current status

Four datasets have been downloaded and verified: UCI Appliances Energy Prediction, the IOB test-house ventilation campaign, the IEA Annex 81 six-building archive, and the Zenodo 6187723 controlled façade package. Three other attempted datasets remain unavailable; see the acquisition log for exact responses and retry actions. `manifest.json` is the authoritative per-file acquisition record. A dataset is marked acquired only after a local file exists and its integrity check succeeds.

## Folders

- `raw/indoor_outdoor_temperature/` — UCI and other indoor/outdoor time series.
- `raw/building_thermal_performance/` — building response and envelope experiments.
- `raw/natural_ventilation/` — window and ventilation observations or interventions.
- `raw/weather_environment/` — standalone weather sources where useful.
- `raw/building_energy/` — energy and operation datasets.
- `interim/` — extracted source archives and format conversions; never the only copy.
- `processed/` — reserved for documented, reproducible transformations.
- `metadata/` — source candidate records and machine-readable metadata.
- `scripts/` — repeatable discovery, download, verification, inspection and report tools.
- `reports/` — generated quality and acquisition summaries, inspection JSON and plots.
- `reports/plots/` — plots generated from acquired observations. The UCI temperature plot is descriptive only; it does not encode ventilation benefit.

## Reproduce

To verify the existing files without downloading or overwriting anything, use the [Phase I audit commands](../../docs/ML_RESEARCH.md#reproduce-the-audit). The additional forecast audit uses pandas 3.0.5 and NumPy 2.5.3. It reads original files and reports aggregates only.

The original acquisition and inspection workflow below uses Python 3.10 or newer. It can download files and rewrite reports. Run it from the project root when refreshing the archive.

```powershell
python research/datasets/scripts/discover_datasets.py
python research/datasets/scripts/download_datasets.py
python research/datasets/scripts/verify_datasets.py
python research/datasets/scripts/inspect_datasets.py
python research/datasets/scripts/build_iob_data_dictionary.py
python research/datasets/scripts/build_zenodo_field_dictionary.py
python research/datasets/scripts/calculate_suitability_scores.py
python research/datasets/scripts/generate_dataset_report.py
```

Downloads go only to the category-specific `raw/` folders. Existing files are skipped and never replaced. Download failures and skips are recorded. The downloader caps individual files to avoid unexpectedly large acquisitions; the cap can be changed with `--max-file-mb` after reviewing the source size. The IOB field-dictionary export uses optional `python-docx` to read the publisher's schema table. The Zenodo field-dictionary export uses optional `openpyxl` to join publisher guide tags to CSV columns.

## Research interpretation

Observed window status and environmental measurements are useful for modelling occupant operation and predicting temperature. They do not, by themselves, identify the causal effect of opening a vent. A credible benefit label needs a controlled or carefully matched intervention with airflow/air-change information, thermal response and relevant external conditions. Public data should therefore seed prediction and simulation validation; the physical model should collect intervention data for the final decision task.

Before reuse, cite each dataset and follow its individual licence. Do not assume repository access implies a particular licence. Source versions, original links and file hashes are recorded in the catalog, licence register and manifest.
