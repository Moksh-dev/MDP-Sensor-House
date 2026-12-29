# Data dictionary

This dictionary distinguishes names present in acquired files from publisher descriptions. Local scans are in `reports/data_inspection.json`. Raw files are immutable. The CSV inspector reads the UCI ZIP directly and skips interim copies. It separates three Zenodo footer notes from the measurements and preserves the notes in the inspection JSON.

## UCI Appliances Energy Prediction

Locally acquired archive: `raw/indoor_outdoor_temperature/uci_appliances_energy_374/appliances+energy+prediction.zip`. Its `energydata_complete.csv` member has 19,735 data rows and 29 columns (timestamp plus 28 variables), 10-minute cadence, no missing or exact duplicate records, and naive timestamps from 2016-01-11 17:00 to 2016-05-27 18:00. Units and semantics below follow the UCI field documentation; preserve the original names.

| Field(s) | Meaning | Unit / type | Notes |
|---|---|---|---|
| `date` | Observation timestamp | Datetime | No timezone marker in file; do not treat it as UTC. |
| `Appliances`, `lights` | Household appliance and lighting energy use | Wh per 10-minute record | Energy measurements, not room heat flux. |
| `T1`–`T5`, `T7`–`T9` | Indoor air temperatures | °C, numeric | Kitchen, living room, laundry, office, bathroom, ironing room, teenager room and parents' room, respectively. |
| `RH_1`–`RH_5`, `RH_7`–`RH_9` | Relative humidity at indoor sensor locations | %, numeric | Pair with the matching numbered temperature. |
| `T6`, `RH_6` | Outdoor-side north-facade temperature and relative humidity | °C; %, numeric | Local exterior sensor; distinct from merged airport weather. |
| `T_out`, `RH_out` | Outdoor temperature and relative humidity from Chievres Airport weather | °C; %, numeric | Station series merged to building measurements; source notes that some weather values are interpolated. |
| `Press_mm_hg` | Airport atmospheric pressure | mm Hg, numeric | Original header uses this exact spelling. |
| `Windspeed`, `Visibility`, `Tdewpoint` | Airport wind speed, visibility and dew point | m/s; km; °C, numeric | Preserve source names. |
| `rv1`, `rv2` | Random non-predictive variables | Numeric | Exclude from physical interpretation/model inputs unless reproducing the source benchmark. |

## Naturally ventilated double-skin façade (Zenodo 6187723)

Locally acquired source package: `raw/natural_ventilation/zenodo_dsf_6187723_complete/`. The publisher CSV begins with an instrument-code row, a semantic field-name row and a units row. It then contains 49 experiment records followed by three explanatory text rows describing punctuation in sensor codes. The CSV has 95 columns: six experiment factors and 89 sensor channels. The full per-channel mapping from the publisher's `Guide.xlsx` is exported to [`metadata/zenodo_6187723_sensor_dictionary.csv`](metadata/zenodo_6187723_sensor_dictionary.csv); the export retains source headers, instrument codes, units, descriptions, inferred value type and missing counts. Several channel names are repeated in the source, so the export and inspector add suffixes such as `__2` to distinguish duplicate column names while preserving the original names.

| Field(s) | Meaning | Unit / type | Notes |
|---|---|---|---|
| `StdOrder` | Experimental design run order | Integer | Only 26 distinct values across 49 runs. Preserve source row identity. |
| `Radiation` | Solar simulator irradiance factor | W/m², per publisher record | Raw values: 0, 350, 700. |
| `Temperature` | Outdoor climate-chamber temperature factor | °C, per publisher record | Raw values: 15, 25, 35. |
| `Slat angle` | Venetian blind angle factor | Degrees, per publisher record | Raw values: 0, 45, 90; publisher describes 0° as closed and 90° as open. |
| `Opening size` | Façade opening factor | Not encoded in CSV units row | Raw values are 5, 15, 30; Zenodo metadata describes opening sizes as 7, 21, 42 dm². The acquired PDF and spreadsheet guides do not resolve the encoding. Do not convert or use quantitatively until clarified. |
| `Fans` | Fan factor/status | Blank in the CSV for all 49 runs | No numeric factor level is present in the data rows. |
| `SM*`, `HD*` channels | Measured airflow, temperature, surface temperature, heat flux, pressure, radiation, humidity, dew point and CO₂ channels | Per the third CSV row (e.g. m/s, °C, W/m², Pa, ppm, %) | `Guide.xlsx` maps each channel to its sensor type and position. `Guide.pdf` defines code sections (inner/outer glazing, cavities, room, shading), height and orientation/location suffixes. See the linked field-level CSV for each channel. |
| Sensor-code punctuation `?`, `!`, `-` | Data-quality / sensor-position annotations | Text metadata | Three footer notes state `?` marks malfunctioning/defective sensors, `!` recalibrated measurements, and `-` sensors whose position changed. Keep these flags when selecting channels. |

The generic scan found 98 blank cells across the 49 data rows (including all 49 blank `Fans` cells), no exact duplicate rows, and no timestamp or time cadence. Two temperature-unit values fell outside the generic −40 to 80 °C review range; this is a review cue, not an automatic correction. The guide marks sensor codes ending in `?` as malfunctioning/defective, `!` as recalibrated and `-` as changed position. Consult the channel map and these flags before filtering.

## IOB naturally ventilated test-house campaign (Mendeley V2)

**Audit note.** The [29 December checks](../../docs/ML_RESEARCH.md#iob-exposes-where-a-comparison-is-missing) found no 450 ppm value in `CO2_Ext` on 22 June UTC, despite the publisher's statement below. The controller and variable tables also disagree on the units of the constant `Q_MV_in`. Exclude both from physical calculations pending clarification.

Locally acquired archive: `raw/natural_ventilation/iob_testhouse_ventilation_v2/IOB_TestHouse_Ventilation_WindowOpenings_MetabolicCO2_v2.zip`. The preprocessed CSV contains 145,425 one-minute rows ×73 fields from 2023-05-26 through 2023-09-03. The source calls the timestamp `Date_UTC`; stored values have no timezone suffix, so use UTC only because the publisher defines it that way. The scan found 900,318 missing cells (about 8.5% of all cells), affecting 52 fields, and no exact duplicate rows. The publisher notes multi-day missing weather data and some sensor gaps; see its description document and `DATASET_RESEARCH_REPORT.md` before imputing.

The publisher's Table 4 mapping, field group, stated units, inferred data type and per-field missing count are exported to [`metadata/iob_testhouse_data_dictionary.csv`](metadata/iob_testhouse_data_dictionary.csv). It maps weather (`T_a`, `RH_a`, `P_a`, solar and wind), building operation (`Win_*`, `Door_*`, CO2 injection, occupancy proxy, mechanical ventilation and room volumes), and spatial indoor temperature/RH, air speed/direction and CO2 channels. `isOpen` is present in the CSV but absent from Table 4; confirm its derivation before using it. Some Table 4 entries omit units, explicitly marked in the export. The source description says external CO2 on 22 June was replaced by a 450 ppm baseline; weather is missing for 10–12 June; gaps in wind speed/direction were filled from a nearby Meteo-France mast and interpolated from six-minute to one-minute values; and occasional sensor gaps remain. The authors report no further noise/outlier removal, temporal averaging or spatial averaging. The publisher describes typical-use schedules, so window state and response remain observational rather than randomized benefit labels.

## IEA EBC Annex 81 six-building data (Mendeley V3)

The archive `raw/building_thermal_performance/annex81_six_buildings_v3/annex81_six_buildings_v3.zip` contains `6_datasets.zip` with 17 CSV files from six buildings. The 268,932 timestamped rows exclude the DS1 units row. Tables span 5 to 200 columns with nominal 1, 5, 15 and 30 minute intervals. DS4 uses month-first dates with dots or slashes. DS6 uses day-first dates and includes irregular steps. DS4's `T_diff` follows outdoor minus indoor in the file, opposite the published description. See the [study-specific audit](../../docs/ML_RESEARCH.md#annex-81-has-six-distinct-experiments-or-study-groups) and [per-file inspection](reports/data_inspection.json) before choosing fields or episodes.

## Candidates not acquired

The daylit-office V2, Twin Houses Annex 58 and Zenodo 5808012 records remain unacquired; their publisher-level descriptions in `DATASET_CATALOG.md` are not verified local schemas. Exact access outcomes are in `DATASET_ACQUISITION_LOG.md`.

## Derived fields

Any future field created under `processed/` must document its formula, source columns, timezone handling, resampling, missing-value treatment and code version. For example, indoor-minus-outdoor temperature is derived and is not a measured variable or a ventilation-benefit label.
