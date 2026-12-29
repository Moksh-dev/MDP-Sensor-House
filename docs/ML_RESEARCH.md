# Thermal forecasting and ventilation research

**Phase I · 29 December 2026 · First collaboration checkpoint**

**Recommendation.** Start with a 30-minute forecast of the UCI living-room temperature. Test whether the last hour of indoor readings and current outdoor conditions can beat simply repeating the latest reading. Study window state separately on the IOB test house. Reserve the concrete slab measurements in Annex 81 for the first physics comparison.

Moksh independently reproduced the audit and approved F01. The [Phase II report](F01_PREPROCESSING.md) documents the prepared UCI dataset and second checkpoint. [Jump to the design](#experiment-design) or [reproduce the audit](#reproduce-the-audit).

## Repository discovery

The checkout is [Moksh-dev/MDP-Sensor-House](https://github.com/Moksh-dev/MDP-Sensor-House) in the supplied Windows project folder, on `main` at `0c6ac1c2123d`. The working tree and index were clean at discovery. The local tracking reference pointed to the same commit. The recursive inventory contained 56 tracked files and no additional on-disk AGENTS.md. No pull, branch change or installation was needed.

| Component | What exists | Boundary for the experiment |
| --- | --- | --- |
| [Dashboard](../dashboard/index.html) and [apartment](../dashboard/apartment-twin.js) | Four drawn spaces, three initial thermal assignments, one to six independent scenarios, shared weather, charts, comparisons and sensitivity. Eight simulated switches sum nominal watts and integrate session kWh. | The hall is schematic. Adjacent rooms exchange neither air nor heat. The appliance switches do not measure heat gains or drive physical devices. |
| [Thermal solver](../dashboard/simulation.js) | Air and envelope mass exchange heat through conductances. The air term includes ρcₚQ(Tout − Tin), 60% of internal gains and 25% of transmitted solar gains. The mass receives the remaining gains. Explicit 60 s steps give 5 min outputs. | Wind and stack pressure drive estimated opening flow. Total flow adds assumed 0.15 ACH infiltration. Weather repeats, wind stays fixed and both nodes start at the same temperature. The concrete preset and transfer coefficients are assumptions. Large openings and high wind can destabilize integration. |
| [Telemetry](../dashboard/sensor-adapter.js) and [configuration](../dashboard/sensor-config.js) | Read-only GET, empty endpoint, optional timestamps, root or nested `data` with `gas_level` and/or `motion`. | No temperature history, RH, calibrated CO₂, vent position, room-specific weather, backend, firmware or prototype log in this checkout. The wiring description is a reference. Motion does not establish occupancy. |
| [Prediction bridge](../dashboard/ai-model-bridge.js) | Running a registered model calls `predict(input)` with a browser timestamp, simulated apartment, telemetry snapshot, scenario inputs and source labels. It can display a temperature, open/close/hold, confidence and rationale. | No model registered by the project. The [scenario snapshot](../dashboard/app.js) supplies room settings, weather and duration. It lacks a measured history and forecast origin. A future adapter needs a horizon, units, source, model version, prediction interval and explicit abstention. Hold is an action. Missing evidence is a separate state. |
| [Research archive](../research/datasets/README.md) | Catalogue, acquisition logs, checksums, scanner, field maps, quality report, plots and four packages. | No trained artifact, calibration, deployed inference, experiment results or validated opening policy. The one physical room must have its own evaluation. |

[Simulation methodology](SIMULATION_METHODOLOGY.md) and [integration notes](DIGITAL_TWIN_INTEGRATION.md) describe the assumptions. The current JavaScript takes precedence over older review notes. The solver computes neither humidity nor CO₂ transport. A comparison between two simulated openings remains a scenario estimate.

### Local data and tools

The [manifest](../research/datasets/manifest.json) lists seven acquired files. The [verifier](../research/datasets/scripts/verify_datasets.py) passed all seven size and SHA-256 checks, including CRC checks on the archives and nested Annex ZIP. Three attempted packages remain absent from the raw tree (daylit office V2, Annex 58 and Zenodo 5808012). See the [acquisition log](../research/datasets/DATASET_ACQUISITION_LOG.md). Existing interim copies are extractions, not independent samples.

At discovery, the [scanner](../research/datasets/scripts/inspect_datasets.py) counted a units row and could not parse three study clocks. The corrected scanner and the independent [forecast audit](../research/datasets/scripts/audit_forecasting.py) now distinguish these formats. The latter also checks omissions, repeated times and reversals. The original dictionary exporters read the IOB DOCX and Zenodo workbook.

PowerShell resolved plain `python` to an inaccessible WindowsApps alias in this session. `python3.14` works. CPython 3.14.6 imported NumPy 2.5.3, pandas 3.0.5, SciPy 1.18.1 and scikit-learn 1.9.1, including Ridge, RandomForestRegressor and HistGradientBoostingRegressor. These were import checks only. No training library beyond the installed stack is needed to start.

## Data audit and fitness

**Source counts** come from the [independent audit](../research/datasets/reports/forecast_audit.json) of the original packages. The [quality report](../research/datasets/reports/dataset_quality_report.md) gives all 20 tables individually. The two scans agree on dimensions, missing-cell and duplicate-row counts, and date endpoints. No table has duplicate rows. All 19 timestamped tables have strictly increasing clocks within each file. Overlap between files remains an issue.

| Source | Verified structure | Feasible use | Exclude from |
| --- | --- | --- | --- |
| [Candanedo, UCI 374](https://doi.org/10.24432/C5VC8G) | 19,735 × 29, regular 10 min, zero missing cells | First within-house forecast. Compare indoor history with and without local exterior temperature. | Window-response and material identification |
| [Schreck, IOB V2](https://doi.org/10.17632/7bv6wyvzjg.2) | 145,425 × 73, usually 1 min, 900,318 missing cells | Forecast at a living-room probe. Study responses around recorded configuration changes and the limits of schedule coverage. | Causal action labels or a policy for the prototype |
| [Sartori et al., Annex 81 V3](https://doi.org/10.17632/xztfbtsgys.3) | 17 CSVs, 268,932 timestamped rows, 168,501 missing cells, 6 studies | Heating response, thermal storage, regime change and later transfer to a held-out building | Pooled row-level training and natural-vent effectiveness claims |
| [Jankovic and Goia, Zenodo 6187723](https://doi.org/10.5281/zenodo.6187723) | 49 × 95, 98 blank cells, no clock | Controlled façade component comparisons at matched factors after channel review | Time-series forecasting, room calibration and quantitative opening-area effects |

The [licence register](../research/datasets/LICENSE_REGISTER.md) records CC BY 4.0 for all four. The UCI and Mendeley pages confirm this. The Zenodo page available during this review did not expose the licence text, so recheck before redistributing that package. Retain creator credits, version, DOI, applicable notices and [licence link](https://creativecommons.org/licenses/by/4.0/), identify changes, and avoid added restrictions. No new raw copies or training data are part of the audit.

### UCI provides the simplest first test

From 11 January 2016 at 17:00 to 27 May at 18:00 all 19,734 steps are ten minutes apart. The civil clock has no offset. Preserve the recorded order without inferring UTC or a daylight-saving adjustment. According to [UCI's variable definitions](https://archive.ics.uci.edu/dataset/374/appliancesenergyprediction), the wireless sensors were averaged over ten minutes. Treat a row as available only once its measurement interval has closed. Use the row three steps ahead for a 30-minute forecast, never an interpolated 15-minute target.

- Living-room `T2` spans 16.10–29.86 °C and `RH_2` spans 20.46–56.03%. In 7,249 adjacent pairs the reported temperature is identical. Predicting the last reading is a meaningful benchmark.
- `T6` is the north exterior sensor (−6.07 to 28.29 °C). The separate station field `T_out` spans −5.0 to 26.1 °C. Station weather was interpolated from hourly observations. Even the value stamped at the forecast origin could contain information from the next hour. Exclude all station channels from the first benchmark.
- `RH_6` is ≤5% in 1,951 rows and ≥99.9% in 751. Flag these for reliability review and omit that channel initially. Neither edge proves a sensor failure. `rv1` and `rv2` are identical random controls. Exclude both. `Appliances` and `lights` are whole-house Wh per interval with uncertain reporting latency. Neither measures living-room heat directly.

### IOB exposes where a comparison is missing

The [publisher description](../research/datasets/interim/iob_testhouse_ventilation_v2/IOB_TestHouse_Ventilation_WindowOpenings_MetabolicCO2/DatasetDescriptionVisualization.docx) identifies the east and west masts in the living room, north in the kitchen and SC in the staircase (figures 2 and 4). Choose `T_E_70` (east, 0.7 m, 19.36–33.80 °C) as the point target and `T_W_70` as a separate spatial check. Keep 2.1 m readings distinct. Indoor probe accuracy is listed as ±0.3 °C and ambient temperature accuracy as ±0.4 °C over the stated ranges (tables 1 and 3). These specifications do not establish calibration or the uncertainty of a forecast.

The campaign spans 26 May through 3 September 2023. The CSV lacks a suffix. Use UTC per `Date_UTC` and table 4, retaining the French summer clock separately for local schedules. Three breaks omit 1, 13 and 1 minutes before 8 June 07:10, 17 July 06:47 and 31 July 15:14 UTC. A shift by a fixed number of rows would sometimes assign the wrong target time.

| Issue | Local evidence | Consequence |
| --- | --- | --- |
| Exterior probe position | Eight speed/direction columns account for 872,734 missing cells. Only one pair is populated on 145,333 rows. On 92 rows none is populated. | Requiring every column would discard the entire file. Keep position metadata. Never impute a reading at one façade from another. |
| Weather outage | Eight weather fields each miss 3,034 records. `T_a` is missing from 10 June 05:01 through 12 June 07:34. | Break any history requiring these fields. Observed `T_a` spans 9.72–40.00 °C and `S_GH` 0–1,367.45 W/m². |
| Indoor outage | 36 channels each miss 92 readings. `T_E_70` is missing on 12 July from 13:22 through 14:53. | Never fill missing outcomes. Simultaneous `T_E_70`, `RH_E_70`, `T_a`, `RH_a`, `S_GH` and `Win_Conf` exist on 142,299 rows, before requiring histories or targets. |
| Wind and airspeed | The publisher reports substitute airport wind interpolated from six minutes for 29 June–17 July and 24 July–2 August. Speed fields include negative values. 315 exterior direction values fall outside 0–360°. | Omit wind initially. Resolve timing, direction convention and measurement noise before using these probes. Point velocity alone does not give ACH. |
| CO₂ provenance | The description reports 450 ppm substitution on 22 June. The 1,440 UTC records of `CO2_Ext` that day span 463.7–628.2 ppm, with zero equal to 450. | Preserve the discrepancy. Exclude external CO₂ from inference and tracer calculations until reconciled. Injection channels in L/h and scripted headcounts describe experimental inputs. |
| Constant controls | `Door_K` is always true, `Door_LR` always false. `Q_MV_in` is always 21.2. Table 2 uses m³/h and table 4 m³/s. | Do not infer door or mechanical flow effects. Seek unit confirmation before conversion. House volumes are specific to this study. |

**Window support.** Closed accounts for 77,971 rows, north–south cross-flow configuration 25,387, east–west 24,602 and south only 17,465. The four flags agree with `isOpen` on every row. Use one encoding. There are 606 configuration changes across adjacent one-minute observations, far fewer than the number of rows. Repeated transitions within a day are dependent.

| UTC hour block | Minutes with a window open | Recorded minutes |
| --- | ---: | ---: |
| 00:00–03:59 | 22,560 | 24,240 |
| 08:00–13:59 | 0 | 36,360 |
| 21:00–23:59 | 16,920 | 18,180 |

These selected blocks illustrate schedule confounding. A model can learn the hour from the opening state. No same-hour open comparison exists in the 08:00–13:59 UTC block. Even where both states occur, weather, injection and prior thermal state can differ. Forecasting under the historical schedule and estimating what would have happened under a different action are separate questions.

### Annex 81 has six distinct experiments or study groups

Use the [data paper, tables 1–6 and experimental design](https://doi.org/10.1016/j.dib.2023.109149) for sensor definitions. Keep study, file, experiment, room, resolution and original timestamp as keys. A timestamped row can contain only a clock or duplicate evidence reported at another resolution. The effective sample size is smaller.

| Study | Clock and coverage | Use and restrictions |
| --- | --- | --- |
| DS1 · Oslo office | 6–13 April 2020, +01:00 as recorded, 5 min | The earlier count of 2,305 included units. There are 2,304 observations. Each of `Tv_sup` and `Tv_ext` misses 1,116. Use heat power in W and extract temperatures in °C for response identification. Extract air differs from an occupied-zone probe. |
| DS2 · ZEB Living Lab | February–March 2019, UTC. Detailed 1, 5 and 30 min views overlap. | Select one detailed resolution, e.g. 5 min with 5,598 complete rows and `RTD30` at 0.8 m in the living room. The minimal 30 min file includes a 67 h jump and forecast columns. Exclude those columns unless origin and release time are verified. Keep parallel views in the same partition. |
| DS3 · FlexHouse | February–April 2009, 5 min. Naive stamps, table 3 specifies UTC. | Two programmed heater excitation runs (PRBS) and three thermostat runs. Hold out entire runs. Distinguish wall-mounted `T0…T7` from central `HT0…HT7` in °C. `T0` alone misses 655 readings in PRBS1. Solar `G` is in kW/m². |
| DS4 · Varennes library | 1 January–1 March 2018, Montréal local. Parsing month first with dots or slashes yields 5,760 complete 15 min observations. | Strongest stored-heat comparison. `T_int` is an area-weighted indoor temperature, `T_slab` a concrete slab temperature. The file's `T_diff` agrees with `T_ext − T_int` to 0.001 °C, opposite the paper's definition. Recompute from the measured pair. A heated library slab is a proxy for storage, not the prototype wall. |
| DS5 · FLEXLAB | July–August 2020, Los Angeles local, 1 min. Four parallel streams start a minute apart. | Align cell A/B, exterior and setpoints by timestamp within efficiency, load-shifting and load-shedding campaigns. All four contain a 3,145-minute run of timestamp-only rows from 17 July 17:01 to 19 July 21:25. Split at outages. Hold out both cells together for shared periods. |
| DS6 · Singapore office | December 2018–March 2019, local day-first dates. Two files, modal 5 min. | Thermostat and model predictive control are different regimes. There are 10 and 959 off-cadence steps, respectively, with a maximum of 24 min in case 2. Supply RH exceeds 100% on 610 and 411 rows, peaking at 100.03%. Room RH stays in bounds. Flag supply RH and require exact target times. |

### Zenodo is a component study

The [CSV](../research/datasets/raw/natural_ventilation/zenodo_dsf_6187723_complete/Complete_data.csv) has three header rows and three footer notes. The 49 factor combinations are distinct, but `StdOrder` has only 26 distinct values. Use source row plus package version for identity. `Fans` and the recalibrated `SM90_8` channel are empty throughout. Preserve the ten defective, four recalibrated and two repositioned channel annotations. Both generic temperature flags occur on the defective `SM50_4` channel. Exclude defective channels from comparisons.

The [PDF guide](../research/datasets/raw/natural_ventilation/zenodo_dsf_6187723_complete/Guide.pdf) and [workbook guide](../research/datasets/raw/natural_ventilation/zenodo_dsf_6187723_complete/Guide.xlsx) explain instrument tags and positions. Neither supplied a verified mapping between the unitless CSV opening codes 5/15/30 and the [record's](https://zenodo.org/records/6187723) 7/21/42 dm². Do not convert or regress on these values. For a future component check, compare a reliable cavity temperature at different irradiances while holding chamber temperature, blind angle and opening code fixed. Require matching combinations and report how many exist.

## Experiment design

### F01 · Forecast the UCI living-room temperature

At the end of each completed observation interval, call the latest available timestamp *t*. Predict **T2(t + 30 min)** in °C. For a last reading at 14:00, use information available by 14:00 and score against the 14:30 reading. Persistence predicts the 14:00 temperature again. A model must add value over that simple alternative.

| Candidate | Available at the forecast origin | Question it answers |
| --- | --- | --- |
| Persistence | Latest completed `T2` | How much error follows from assuming no change? |
| Ridge regression with indoor history | `T2` at 0, 10, 20, 30 and 60 min ago | Does the recent trend help? Ridge limits unstable weights from correlated lags. |
| Add local weather | `T6` now and 30 min ago | Does exterior temperature help after accounting for indoor history? For linear models use either exterior temperature or the gap with indoor temperature, avoiding redundant columns. |
| Add humidity and time separately | Current `RH_2` in %, then sine and cosine of 2π × recorded minute of day / 1,440 | Does humidity or a daily pattern explain a gain? Remove each group in turn. |
| Nonlinear comparison | Same allowable features and origins, histogram gradient boosting | Are interactions worth the added tuning and inference cost? Defer neural networks until simpler models leave repeatable residual structure and enough independent episodes are available. |

Primary horizon 30 min balances a practical lead with three observed steps. Secondary horizons 10 and 60 min use separate direct targets. No synthetic 5 or 15 min targets on this source. Use indoor-only and weather-enhanced comparisons on the same eligible timestamps. Keep missing-input availability counts separately.

### Splitting and evaluation

F01 cutoffs were approved at midnight in the source clock. Each block includes its start and excludes the next block's start. They are calendar choices, made before comparing errors. The IOB study remains a proposal.

| Purpose | UCI 2016 | IOB 2023, later study |
| --- | --- | --- |
| Fit and rolling validation inside development data | First record through 31 March | First record through 20 July |
| Select features, model and settings | 1–21 April | 21 July–3 August |
| Calibrate uncertainty after freezing the predictor | 22 April–5 May | 4–17 August |
| Final test, once | 6 May through last record | 18 August through last record |

1. Split raw clocks first. Keep an origin only when its entire history and target span fit in a single block and continuous episode. For F01, require every expected 10-minute stamp from *t − 60 min* through *t + h*. At a midnight cut and a 30-minute horizon, the last prior origin is 23:20 and the first new origin is 01:00. Require a separate guard at each rolling fold too.
2. Match by elapsed time. Do not bridge gaps, interpolate targets, center windows or backfill from the future. Future measurements may serve only as outcomes. Fit scaling, imputers if ever justified, feature selection and physical parameters within each training fold. Keep an audit trail of excluded origins, raw hashes and configuration.
3. Use expanding training periods and the next complete week for internal comparisons. Compare on matched origins. For IOB forecasting, split at clock gaps and use fixed calendar blocks. In separate event analyses exclude entire configuration runs straddling a cutoff. Treat within-block state changes as observed events. Never condition forecast eligibility on whether a future window stays open. Keep event analyses by day and configuration. Annex experiments and parallel representations stay grouped.
4. Select on **30-minute mean absolute error (MAE) in °C**. Also report root mean square error, signed bias (forecast minus observation), 95th-percentile absolute error and worst days. Report errors by horizon, thermal gradient, hour and window regime where supported. Use paired daily errors and contiguous day-block intervals for differences, with sensitivity to block length. Overlapping forecasts do not provide independent evidence. Report inconclusive results when uncertainty spans zero.
5. For an initial nominal 90% prediction interval, take the rank `ceil(0.9 × (n + 1))` of the *n* absolute errors in the separate calibration block per horizon and add/subtract it from the frozen forecast. If that rank is unavailable, withhold the interval. Check empirical coverage, width and drift on later days. Dependence and seasonal shift limit coverage guarantees. Few independent days make subgroup estimates exploratory.
6. Preserve failures, runtime, versions and seeds. Show actual and predicted trajectories, residuals, ablations and errors per horizon at the training milestone. Keep persistence if a more complex approach lacks a consistent improvement or increases large errors materially. Never retune on the final test.

### Research questions and hypotheses

All are untested. A tie, reversal or lack of support is a reportable result.

| ID | Hypothesis | Comparison and evidence against it |
| --- | --- | --- |
| H1 | Recent history improves 30-minute forecasts. | Compare F01 Ridge with persistence. No reduction in paired MAE weakens the claim. |
| H2 | Exterior temperature provides information beyond indoor history. | Remove the `T6` group on identical origins. Similar errors, including at large temperature gaps, argue against it. |
| H3 | Past indoor temperature contributes more than calendar effects. | Keep current temperature. Remove older lags or time features separately. Compare increases in error across weeks. |
| H4 | Stored heat helps beyond a statistical history. | On DS4, compare adding `T_slab`, a train-calibrated thermal baseline alone, and that baseline plus a learned residual against the same data-driven baseline. Separate the benefit of a sensor from that of the equations. |
| H5 | Recorded window state adds predictive value after weather and schedule. | On IOB, compare forecasts with and without past state, retaining clock and weather. Check day-block errors around transitions as well as stable periods. If improvement vanishes after controlling for hour, report that. |
| H6 | A model transfers to an unseen building. | Freeze a common 30-minute model with shared units and available lags. Evaluate on a whole unseen site such as DS2, compared with its own persistence. A loss of skill indicates domain shift. Separate later local refitting from zero-shot results. |
| H7 | Uncertainty worsens under less familiar conditions. | Compare interval coverage and absolute error across predeclared weather and state groups. Report unsupported groups explicitly. A missing action comparison cannot be recovered by narrow forecast intervals. |

### Subsequent work and physical evidence

**F02** would predict `T_E_70` at 5, 15, 30 and 60 minutes on IOB's native clock. Start with current and past temperatures, then add available local weather, RH and solar readings. Compare adding current configuration and observed minutes open in the preceding hour. Use only completed history. Event summaries may describe subsequent changes alongside pre-event conditions, without treating observed changes as the effect of an action.

**F03** would test a hybrid on DS4 at 15, 30 and 60 minutes. First compare indoor history with the same inputs plus slab temperature. Then test a two-node heat balance with effective parameters estimated on training periods only. Initialize from available history, hold unknown future forcing at its last observed level or use documented forecasts available at issue time. Check numerical stability and compare against the uncorrected physical forecast. Fit residuals using earlier rolling predictions, never in-sample fitted outcomes from later periods. This is an experiment about heat storage. The dashboard's fixed weather and example building parameters cannot stand in for measured conditions.

**Physical validation** requires the actual room, dimensions, wall layers, opening geometry and calibrated measurement inventory. The [collection plan](../research/datasets/DATASET_GAPS.md) gives the starting requirements. Log synchronized indoor and shaded outdoor temperature/RH, position and free area, airflow or independently estimated ACH, wall temperature, weather, solar, door/HVAC state, occupancy and gains. Include sensor ID, calibration version, UTC capture and receipt times, experiment ID, quality flags and units. Separate public observations, simulated quantities, model estimates and measured prototype channels throughout.

Before collecting outcomes, agree on the thermal objective, humidity and air-quality constraints, trial duration and settling period. Repeat counterbalanced open/closed pairs across comparable weather and starting wall states. Reserve entire later trial days for evaluation. Compare paired temperature changes and measured air exchange alongside humidity and air-quality outcomes. Co-located checks reveal sensor disagreement, while held-out residuals by weather, building and operating mode help diagnose transfer and model assumptions. Missing telemetry, unknown exposure, unsupported conditions or excessive uncertainty require **insufficient evidence**. No command path or actuator control is authorized.

## Reproduce the audit

From the project root in PowerShell, run the following read-only checks. The independent audit uses pandas and NumPy at the versions listed above. The original verifier uses the standard library.

```powershell
python3.14 -B research/datasets/scripts/verify_datasets.py
python3.14 -B research/datasets/scripts/audit_forecasting.py --check
python3.14 -B -m unittest discover -s research/datasets/tests -v
```

Expect seven verified files, agreement with the saved four-source report and five passing tests. A hash mismatch calls for checking the source version and checkout line endings before proceeding. The Zenodo CSV has CRLF in this checkout and LF in the Git index. Do not rewrite raw files to make a check pass. Without options the audit prints aggregate JSON. Only `--save` refreshes the [saved audit](../research/datasets/reports/forecast_audit.json).

**First checkpoint approved.** Moksh approved the F01 target, horizons, sensor inputs and calendar splits. Only preprocessing and verification have run. Moksh runs the major training commands after reviewing the scripts, expected outputs and compute requirements. Model cards and results follow actual experiments.
