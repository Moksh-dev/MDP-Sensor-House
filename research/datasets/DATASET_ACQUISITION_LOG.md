# Dataset acquisition log

This log separates files that actually exist locally from candidates that are only public or planned. The downloader appends exact timestamps, source URLs, paths, sizes, hashes and failures to `metadata/acquisition_events.jsonl`. The machine-readable status is `manifest.json`.

## Initial inspection

- **Date:** 6 December 2026 (Asia/Kolkata)
- **Repository root:** the supplied workspace folder; it contained no existing application files and was not a Git checkout.
- **Data folders:** created under `research/datasets/`.
- **Initial state:** workspace was empty and was not a Git checkout. The category folders and research documentation were created under `research/datasets/`.

## Download decisions

- UCI, IOB test-house V2, Annex 81 V3 and Zenodo 6187723 were acquired from their original repositories and verified by size and SHA-256; ZIP CRC checks passed for the three archives, including Annex 81's nested archive.
- Attempts were made for the daylit-office V2, IOB test-house V2, Annex 81 V3, Twin Houses Annex 58 Experiment 1 and Zenodo 5808012 dynamic CSV. Exact failures are recorded below and in `metadata/acquisition_events.jsonl`.
- Do not fetch the 13.09 GB ThermBuild simulation package, the unbounded NIST archive or paid ASHRAE climate datasets in the initial batch.
- Existing raw files are never overwritten. Reruns skip completed targets; failed transfers are not counted as acquisitions.

## Event history

All times below are UTC on 6 December 2026. The corresponding local timestamped records are in `metadata/acquisition_events.jsonl`.

| Dataset | Result | Local file / response |
|---|---|---|
| UCI Appliances Energy Prediction | Downloaded and verified | `raw/indoor_outdoor_temperature/uci_appliances_energy_374/appliances+energy+prediction.zip`; 11,979,507 bytes; SHA-256 `2fccf354445d886e7917620b0195db1f3e3e34d5a067a93b844694a4c561255a`, ZIP CRC passed; extracted to `interim/uci_appliances_energy_374/`. |
| Daylit-office window V2 | Not acquired | Mendeley API endpoint returned HTTP 401. The current public bulk route returned 503 and direct public-file route 502; no file saved. Recheck the Mendeley download service. |
| IOB test-house ventilation V2 | Downloaded and verified | The first API route returned HTTP 401; the official public route succeeded at `https://data.mendeley.com/public-api/zip/7bv6wyvzjg/download/2`. `raw/natural_ventilation/iob_testhouse_ventilation_v2/IOB_TestHouse_Ventilation_WindowOpenings_MetabolicCO2_v2.zip`; 35,698,248 bytes; SHA-256 `5b2427e58f207dcb26eab61f4befd573bd360dd520d6a59fc368f17cb5fbedd0`; extracted and CRC-verified to `interim/iob_testhouse_ventilation_v2/`. The preprocessed CSV has 145,425 rows ×73 columns; its publisher schema is in `metadata/iob_testhouse_data_dictionary.csv`. |
| Annex 81 six-building V3 | Downloaded and verified | The first API route returned HTTP 401; the official public route succeeded at `https://data.mendeley.com/public-api/zip/xztfbtsgys/download/3`. `raw/building_thermal_performance/annex81_six_buildings_v3/annex81_six_buildings_v3.zip`; 9,583,716 bytes; SHA-256 `5e7652e23e33220f3211e959942e336b71078095a0aef9457917efe50dba316b`; outer and nested ZIP CRCs passed. The archive contains 17 CSVs, scanned individually from the nested ZIP. |
| Twin Houses Annex 58 Experiment 1 | Not acquired | Official Strathclyde supplementary ZIP returned HTTP 403. Check whether the repository offers an alternate official mirror or manual access. |
| Zenodo DSF 5808012 dynamic profile | Not acquired | Official Zenodo CSV returned HTTP 504 Gateway Time-out. Retry the same record file endpoint later. |
| Zenodo DSF 6187723 controlled façade dataset | Complete official package downloaded; all four files verified | `Complete_data.csv` 24,975 bytes, SHA-256 `1d99bb4475c55b49f2f623b196b77f8f644febfa4b14a51c8cc9ac346d49bfc7`; `Complete_data.xlsx` 67,799 bytes, SHA-256 `c60f4a59597333cae246d9ff7f4d3a5288a899baa2772494fb506f49e3d023c2`; `Guide.pdf` 523,011 bytes, SHA-256 `3f59899c35d01fc896c66720562f075af3a88e1337aa43ad17c8d1fbb02cce71`; `Guide.xlsx` 1,613,936 bytes, SHA-256 `584f6df282c044ccec79f054cae8943cd2467fe80e7f1c005bf20dca25758ee6`. |

All four acquisitions were scanned locally. UCI has 19,735 records and 29 columns with no missing or exact duplicate rows. IOB has 145,425 one-minute rows ×73 columns; its scan found 900,318 missing cells and no exact duplicate rows. Annex 81 contains 17 heterogeneous CSVs inside a nested archive. Zenodo has 49 experiment rows and 95 columns; its guides map sensor codes but do not resolve the `Opening size` factor (CSV values 5/15/30 versus record metadata 7/21/42 dm²). See `reports/dataset_quality_report.md`, `reports/data_inspection.json` and both field dictionaries.
