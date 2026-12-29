# Dataset research summary

The [29 December forecasting audit](ML_RESEARCH.md) checks field availability and study clocks against the original files. Its [aggregate results](../research/datasets/reports/forecast_audit.json) distinguish missing exterior probe positions from missing indoor measurements.

## Why public datasets were needed

The project needs two types of evidence. Thermal-response data help describe how weather, envelope heat storage and internal gains affect indoor temperature over time. Ventilation studies add information about openings, airflow, air change or indoor air quality. A long temperature series by itself cannot show that opening a vent caused an improvement.

## Search and selection

Research covered UCI, Mendeley Data, IEA Annex 81, NIST, Zenodo and university data repositories, along with other sources listed in [`../research/datasets/SOURCE_REFERENCES.md`](../research/datasets/SOURCE_REFERENCES.md). Sources were compared for temperature and humidity, weather, time resolution, ventilation signals, building context, access and licensing.

Four packages were acquired and inspected locally:

| Dataset | What it contributes | Main limitation |
|---|---|---|
| IOB naturally ventilated test house V2 | 145,425 one-minute rows, 73 fields, weather, window/door states, CO₂, temperature, RH, air speed and mechanical ventilation | 900,318 missing cells; typical-use schedule rather than randomized interventions |
| IEA Annex 81 six buildings V3 | 268,932 timestamped rows in 17 CSVs across six studies, including routine operation and programmed heating tests | Overlapping resolutions, parallel streams, missing periods and different control regimes |
| UCI Appliances Energy Prediction | 19,735 rows, 29 columns including timestamp, 10-minute data and multiple indoor climate/weather fields | No explicit window or ventilation state |
| Zenodo 6187723 double-skin façade | 49 controlled steady-state runs and 95 fields including airflow, temperatures and heat flux | Component mock-up rather than a room; opening-size encoding remains unresolved |

Three attempted acquisitions remain unavailable: the daylit-office source returned HTTP 503/502, Twin Houses Annex 58 returned 403, and Zenodo 5808012 returned 504. Their catalogue descriptions are kept separate from local inspection results.

## Why the sources are not interchangeable

Each source represents different buildings, climates, controls, sensors and sampling intervals. They should first be analysed separately, with within-dataset baselines and explicit timezone and unit handling. Cross-building transfer should be evaluated as a separate question. Observed opening behaviour can support behaviour analysis, but it does not supply a causal label for ventilation benefit.

## What the prototype still needs to measure

The project's own room needs synchronized indoor and outdoor temperature and RH, vent position and effective free area, airflow or air-change rate, wind and solar conditions, wall or surface temperatures, internal gains, occupancy and door/HVAC state. Actual wall layers and thermal properties should be measured or sourced from the construction record. Repeated, counterbalanced open/closed periods are needed to estimate action response. Until then, the public data support research and model design, not project-specific calibration.

See [`../research/datasets/DATASET_CATALOG.md`](../research/datasets/DATASET_CATALOG.md), [`../research/datasets/DATASET_COMPARISON.md`](../research/datasets/DATASET_COMPARISON.md), and [`../research/datasets/reports/dataset_quality_report.md`](../research/datasets/reports/dataset_quality_report.md) for detailed records.
