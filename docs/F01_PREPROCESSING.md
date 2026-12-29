# F01 · Preparing living-room temperature forecasts

**Phase II report · 29 December 2026 · Dataset version f01-v1**

**Ready for review.** The primary table contains 19,699 forecast origins, including 11,553 for training. Each has ten predictors and a measured living-room temperature 30 minutes later. Every predictor and target was checked against the original CSV. A second build reproduced all 16 output files byte for byte. No model was fitted and no performance scores were calculated on UCI.

[Reproduce the build](#reproduce-the-build) · [Read three examples](#read-three-examples) · [Plan the first comparison](#phase-iii-proposal)

## What was measured

The approved [F01 design](ML_RESEARCH.md#experiment-design) asks whether one hour of recorded temperatures improves on repeating the latest reading. All data come from **one house** in [Luis Candanedo's UCI Appliances Energy Prediction dataset](https://doi.org/10.24432/C5VC8G), 2017, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We use the living-room sensor as the forecast target. The original study's appliance-energy target does not enter F01.

The [UCI variable definitions](https://archive.ics.uci.edu/dataset/374/appliancesenergyprediction) describe ten-minute averages of sensor readings. The CSV has no explicit unit row, UTC offset, publication time or interval-edge flag. Treat each row as available **only after that interval finishes**. Forecast leads are between like-labelled completed observations on the recorded clock. Keep the timestamps unzoned. Real-time use would require checking measurement latency and interval alignment.

| Raw field | Meaning | Check applied |
| --- | --- | --- |
| `date` | Recorded clock | Exact YYYY-MM-DD HH:MM:SS, strictly increasing, unique, ten-minute grid |
| `T2` | Living-room temperature, °C | Numeric, finite, 0 to 50 |
| `T6` | Exterior north-side temperature, °C | Numeric, finite, −40 to 60 |
| `RH_2` | Living-room relative humidity, % | Numeric, finite, 0 to 100 |

The temperature limits are deliberately broad sanity checks for this house. Units come from source documentation. Range checks can catch a Kelvin-scale mistake but cannot establish calibration or detect every unit error. Violations stop the build. No clipping, imputation, timezone shifts, interpolation, rounding of sensor readings or normalization took place.

**Why only these inputs?** `T6` measures conditions at the house. Airport observations such as `T_out` were interpolated from hourly data and may reveal later conditions. Exclude all airport channels, random controls, whole-house energy, exterior RH with unusual edge values, and other rooms. F01 contains no simulator output, ESP32 measurements, ventilation actions or fabricated labels.

## From 19,735 observations to forecast samples

1. Read the UCI entry in the [acquisition manifest](../research/datasets/manifest.json). Verify ZIP size and SHA-256, exactly one named CSV, member CRC and the approved CSV digest. Read only `date`, `T2`, `T6` and `RH_2`. No extraction, redownload or use of the interim copy.
2. Check the complete clock from 11 January 2016 at 17:00 to 27 May at 18:00 inclusive. There are 19,734 consecutive ten-minute steps. All three channels are present throughout.
3. Divide the **raw timestamps** into the four previously approved calendar blocks. Start is inclusive, stop is exclusive. For every origin *t* and horizon *h*, require all ten-minute ticks from *t − 60 min* through *t + h* in the same block. A missing intermediate tick also invalidates that window, even if the missing tick is not a predictor.
4. Look up every feature by its exact timestamp at or before *t*. Look up the future `T2` separately at *t + h*. Save absolute temperature and change as alternative labels. Build each horizon independently. A 10-minute origin stays usable even when a 60-minute label would cross a cutoff.
5. Write one ordered CSV per block and horizon. Save the reasons for rejected origins, partition summaries, per-column statistics and a checksum manifest. These aggregates are descriptive only. No statistic is fed back into feature construction or training.

### Counts and exclusions

All dates refer to 2016. Each row below is one block. The same measurement can support forecasts at several horizons. Adding the three sample columns would count overlapping evidence repeatedly.

| Partition | Source period, inclusive | Raw rows | 10 min | **30 min** | 60 min |
| --- | --- | ---: | ---: | ---: | ---: |
| Train | 11 Jan 17:00 – 31 Mar 23:50 | 11,562 | 11,555 | **11,553** | 11,550 |
| Selection | 1 Apr 00:00 – 21 Apr 23:50 | 3,024 | 3,017 | **3,015** | 3,012 |
| Calibration | 22 Apr 00:00 – 5 May 23:50 | 2,016 | 2,009 | **2,007** | 2,004 |
| Test | 6 May 00:00 – 27 May 18:00 | 3,133 | 3,126 | **3,124** | 3,121 |
| **Total** | | **19,735** | **19,707** | **19,699** | **19,687** |

Each block loses six initial origins because they lack a full hour of history. The last 1, 3 or 6 origins lack a same-block future label. For a block of *N* uninterrupted readings, **usable origins = N − 6 − h / 10**. Thus the 30-minute training count is 11,562 − 6 − 3 = 11,553. The three horizons lose 28, 36 and 48 origins respectively. The exclusion log contains 112 horizon-specific entries. There were no clock-gap exclusions or missing sensor readings.

Exclusion applies to a forecast origin only. A reading at 00:00 can be part of the 01:00 history even though it cannot itself be an origin. For 30-minute forecasts, the last training origin is 31 March 23:20, labelled at 23:50. The first selection origin is 1 April 01:00, using history beginning at 00:00. The two windows share no measurements.

### Descriptive statistics for the primary target

All values below are °C. SD is the sample standard deviation. These summaries describe observed labels, not predictions or errors. The calibration and test blocks have been checked for data quality only.

| Partition | Minimum | Mean | SD | Maximum | SD of 30-minute change |
| --- | ---: | ---: | ---: | ---: | ---: |
| Train | 16.100 | 19.414 | 1.423 | 23.600 | 0.186 |
| Selection | 17.600 | 20.483 | 1.596 | 24.600 | 0.293 |
| Calibration | 17.100 | 20.418 | 2.137 | 27.067 | 0.369 |
| Test | 20.200 | 23.582 | 1.946 | 29.857 | 0.346 |

The final block is warmer than the training period. Its mean is about 4.17 °C higher. A random split would mix these periods. Preserve the time order and report later errors honestly. Do not use the final block to choose features, thresholds or model settings.

## Feature dictionary

Each row has **three timestamps, ten predictors and two labels**. The partition and horizon are identified by the directory and filename. The model receives only the ten approved predictors or a named subset.

| Column | Definition | Role |
| --- | --- | --- |
| `history_start` | *t* − 60 min, first required tick | Audit only |
| `origin` | *t*, latest completed observation | Audit only |
| `target_time` | *t* + *h* | Audit only |
| `indoor_c` | `T2(t)`, °C | Current condition |
| `indoor_lag10_c` | `T2(t − 10 min)`, °C | History |
| `indoor_lag20_c` | `T2(t − 20 min)`, °C | History |
| `indoor_lag30_c` | `T2(t − 30 min)`, °C | History |
| `indoor_lag60_c` | `T2(t − 60 min)`, °C | History |
| `outdoor_c` | `T6(t)`, °C | Local outdoor |
| `outdoor_lag30_c` | `T6(t − 30 min)`, °C | Local outdoor |
| `indoor_rh_pct` | `RH_2(t)`, % | Humidity |
| `time_sin` | sin(2π × minute of day / 1,440) | Clock |
| `time_cos` | cos(2π × minute of day / 1,440) | Clock |
| `target_c` | Measured `T2(t + h)`, °C | Absolute label |
| `delta_c` | `target_c − indoor_c`, °C | Change label |

Sine and cosine keep 23:50 and 00:00 close on a daily cycle. These two derived values are rounded to 12 decimals. The change uses positive for warming. Never pass either label to the predictor, even when fitting the other label. If training on change, reconstruct the future temperature as `indoor_c + predicted_change`.

## Read three examples

The following 30-minute training rows are rounded for display. The command `--preview` displays every column transposed for easy comparison.

| Origin | Indoor 60 min ago | 30 min ago | Indoor now | Exterior now | RH % | Target time | Target °C | Change °C |
| --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| 11 Jan 18:00 | 19.200 | 19.200 | 19.200 | 6.263 | 44.500 | 18:30 | 19.230 | +0.030 |
| 12 Jan 14:00 | 19.200 | 19.100 | 19.100 | 7.690 | 43.425 | 14:30 | 19.100 | 0.000 |
| 31 Mar 23:20 | 20.633 | 20.390 | 20.200 | 6.030 | 41.560 | 23:50 | 20.067 | −0.133 |

For the first row, the inputs stop at 18:00. The later 18:30 reading supplies the answer of 19.23 °C. Subtracting 19.20 gives a change of +0.03 °C. The second row shows why a simple persistence comparison matters. The third is the final permissible training origin. Moving it ahead by ten minutes would require a measurement from April.

## Leakage prevention and verification

- The source digest fixes which measurements enter the experiment. The loader rejects missing or invalid required readings, repeated or reversed clocks, off-grid timestamps and any departure from the approved full clock. The window builder additionally rejects windows spanning a hole when tested independently.
- Forecasting uses exact time lookups. Exclude observations whose history or label crosses either boundary. No centered windows, forward or backward fills, learned transformations, or smoothing from future observations.
- The `xy` helper chooses named predictor groups, never “all columns except the target.” The two labels contain equivalent future information when combined with current temperature. Removing just one would leak the answer.
- Overlap **within** a block is expected. Neighbouring forecasts are correlated. Compare models on the same origins and summarize paired errors by day. Do not treat every ten-minute sample as independent.
- Development uses three expanding folds in training only. For a cutoff *c*, keep fit rows with `target_time < c`. Validation rows require `history_start >= c` and `target_time < c + 7 days`. Preprocessing that learns parameters, such as standardization for Ridge, must be fitted only on the fit side of each fold.

| Primary validation week | Fit rows | Validation rows | Last fit label | First validation history |
| --- | ---: | ---: | --- | --- |
| 11–17 Mar | 8,529 | 999 | 10 Mar 23:50 | 11 Mar 00:00 |
| 18–24 Mar | 9,537 | 999 | 17 Mar 23:50 | 18 Mar 00:00 |
| 25–31 Mar | 10,545 | 999 | 24 Mar 23:50 | 25 Mar 00:00 |

Each validation week has 1,001 and 996 examples for 10 and 60 minutes respectively. The subsequent selection block is for comparing a short list, calibration estimates uncertainty after freezing the predictor, and the final test measures generalization once. Never use calibration or test results to tune the model.

### Verification results

**14 F01 tests passed** with warnings treated as errors. The five previous audit tests also passed. The independent rebuild check compared every expected byte, including checksums. No approved-source, clock or unit check failed.

| Group | Tests | Evidence |
| --- | ---: | --- |
| Input checks | 3 | Ignore disallowed channels, reject missing fields, zoned/invalid clocks, missing or infinite readings and implausible scales |
| Window and leakage checks | 5 | Reject missing intermediate ticks, perturb later values, compute features from a prefix alone, isolate adjacent blocks, reject unsupported groups and horizons |
| Reference arithmetic | 1 | Verify the two formulas on a two-row synthetic fixture only |
| Original data and saved files | 5 | Reconcile counts and exclusions, check every row with an independent CSV parser and positional indexing, verify rolling boundaries, recalculate all 144 sets of summary statistics, reject altered tables |

The independent check covers all **59,093 horizon-specific examples**. This number is the sum of the three distinct tasks, not an expanded set of independent observations. The smoke checks constructed the three proposed estimator configurations without calling `fit`. No UCI baseline scores, model files or claims of accuracy exist at this checkpoint.

## Files and provenance

The [approved design](ML_RESEARCH.md) and this report have separate roles. The former records the research questions. This report describes the actual build. All paths below start at the repository root.

| Added file | Responsibility |
| --- | --- |
| [ml/f01/__init__.py](../ml/f01/__init__.py) | F01 package |
| [ml/f01/spec.py](../ml/f01/spec.py) | Version, partitions, source identity, sensor units, bounds, exact lags, model input groups and labels |
| [ml/f01/dataset.py](../ml/f01/dataset.py) | Load and validate the original archive, form windows, read one verified table and separate predictors from labels |
| [ml/f01/prepare.py](../ml/f01/prepare.py) | Build, check and preview tables, generate metadata and statistics |
| [ml/f01/development.py](../ml/f01/development.py) | Print guarded fold sizes and provide a separate manual command for the first two reference forecasts |
| [ml/f01/requirements.txt](../ml/f01/requirements.txt) | Tested preprocessing dependencies |
| [ml/tests/test_f01.py](../ml/tests/test_f01.py) | Automated leakage, reconciliation and integrity tests |
| [.gitignore](../.gitignore) | Exclude local F01 outputs, future artifacts and Python caches |
| [docs/F01_PREPROCESSING.md](F01_PREPROCESSING.md) | This report and reproduction guide |

Updated [README.md](../README.md), [docs/ML_RESEARCH.md](ML_RESEARCH.md) and [docs/DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) for the new milestone. The earlier Phase I edits remain in place. No changes to source data, acquisition metadata, other datasets, dashboard or hardware.

### Local outputs

All 16 generated files are under `research/datasets/processed/f01/` and are ignored by Git. Rebuilding creates only these named outputs. Existing raw archives and unrelated files are left alone.

| Relative path | Contents |
| --- | --- |
| `h10/`, `h30/`, `h60/` | Each contains `train.csv`, `selection.csv`, `calibration.csv`, `test.csv`. Each CSV has the same 15-column schema. |
| `summary.csv` | Counts, exclusions and first/last origins and last target for each of the 12 tables |
| `statistics.csv` | Count, min, mean, sample SD, max and missing count for every feature and label in each table |
| `excluded_origins.csv` | All rejected timestamps, reasons, partitions and horizons |
| `provenance.json` | Source credit, licence, acquisition details, SHA-256 digests, version, units, cutoff and feature definitions, runtime and checksums of the other 15 files |

**Reproduction fingerprints** for the reviewed build, with LF-normalized code hashes. The parsing environment was Windows x64, Python 3.14.6, pandas 3.0.5 and NumPy 2.5.3.

| SHA-256 input | Digest |
| --- | --- |
| Acquired ZIP | `2fccf354445d886e7917620b0195db1f3e3e34d5a067a93b844694a4c561255a` |
| Original CSV member | `2820bf712ad0275cb18b85a05250926100d8e65ebb9f4d2d016ca91ea152a25d` |
| 30-minute training CSV | `41cec58aad553c0f14f27de226ee9d3887a1a7df3032c1952c4b5fe1f089e26e` |
| Generated provenance JSON | `7778b2e8ce5903d0a72afb276e1a0506dc92e2ee16606312b7262dfd3ef6860f` |

## Reproduce the build

Use the VS Code terminal in the project root. The following commands work in both Command Prompt and PowerShell from that directory. The tested interpreter already has the packages. On a fresh environment install the pinned packages with `python3.14 -m pip install -r ml/f01/requirements.txt` first.

```powershell
python3.14 -B -m ml.f01.prepare --check
python3.14 -B -m ml.f01.prepare --write
python3.14 -B -m ml.f01.prepare --check
python3.14 -B -W error -m unittest discover -s ml/tests -v
python3.14 -B -m ml.f01.prepare --preview --horizon 30
python3.14 -B -m ml.f01.development --plan --horizon 30
```

The first command verifies existing files before rewriting them. On a fresh checkout, start with `--write` because generated files are local. The second check must report 16 verified files. Preview changes only the display. Replace 30 with 10 or 60 to inspect another horizon. The plan prints the three development folds without scoring.

**If verification fails**, check interpreter and package versions, the specific missing or changed filename, source hashes and any changes to the protocol. The provenance file includes the runtime and code digests, so version changes can legitimately change it. Preserve unexpected differences before rebuilding. Never modify the raw data to satisfy a checksum.

To inspect the first three examples, exclusions or summary in PowerShell, run these commands.

```powershell
$folder = 'research/datasets/processed/f01'
Import-Csv "$folder/summary.csv" | Format-Table partition,horizon_min,raw_rows,short_history,late_target,clock_gap,samples -AutoSize
Import-Csv "$folder/h30/train.csv" | Select-Object -First 3 | Format-List
Import-Csv "$folder/excluded_origins.csv" | Group-Object horizon_min,reason
Get-FileHash "$folder/h30/train.csv" -Algorithm SHA256
```

To check the model inputs from either terminal without fitting a model, run the following. Expect `(11553, 10)` for X and `(11553,)` for y. The target defaults to absolute °C. Pass `target='delta_c'` to `xy` for change.

```powershell
python3.14 -B -c "from ml.f01.dataset import read_samples, xy; X,y=xy(read_samples('train',30)); print(X.shape,y.shape); print(X.columns.tolist())"
```

## Phase III proposal

**Primary question.** On identical 30-minute origins, can a predictor reduce mean absolute error in °C compared with persistence, consistently across weeks? Use signed bias (forecast minus observation), RMSE, 95th-percentile absolute error and worst days to diagnose trade-offs. Only after settling the protocol repeat it at 10 and 60 minutes. The following settings are proposals.

| Method | First comparison | Reason and limit |
| --- | --- | --- |
| Persistence | Predict the latest `indoor_c` at every horizon. | No fit. Establishes the value of knowing the present temperature. |
| Simple trend | Predict current temperature plus `(h / 30) × (indoor_c − indoor_lag30_c)`. | No fit. Tests whether recent direction continues. A reversal or noisy reading can make extrapolation worse. |
| [Ridge](https://scikit-learn.org/stable/modules/generated/sklearn.linear_model.Ridge.html) | Fit standardization and Ridge together inside each fold. Start at α = 1 and, if justified, compare 0.1, 1 and 10. | Correlated temperature lags make unregularized coefficients unstable. The penalty shrinks coefficients, so scales matter. |
| [Histogram Gradient Boosting](https://scikit-learn.org/stable/modules/generated/sklearn.ensemble.HistGradientBoostingRegressor.html) | 100 iterations, learning rate 0.05, at most 15 leaves, `early_stopping=False`, seed 42. | Tests nonlinear interactions. Automatic early stopping can activate above 10,000 rows in only some folds. Keep the chronological folds in control. |
| [Random Forest](https://scikit-learn.org/stable/modules/generated/sklearn.ensemble.RandomForestRegressor.html) | Optional one bounded run, 100 trees, depth ≤10, at least 10 samples per leaf, two workers, seed 42. | Computationally feasible at this size. Compare if an independent nonlinear method would add evidence. Avoid an exhaustive grid and never use out-of-bag estimates as temporal validation. |

The 11,553 × 10 training matrix occupies about 0.88 MiB as dense float64. At depth ten a binary tree has at most 2,047 nodes. For 100 single-output trees, 64 bytes of node data plus 8 bytes of value storage per node gives about 14.1 MiB of nominal node payload at that bound in the installed scikit-learn 1.9.1. These are arithmetic estimates. Training also needs input copies, workers and scratch memory. Record actual time and peak memory before deciding whether the forest merits more runs. No GPU or neural network is required for these comparisons.

### Absolute temperature or change

Fit each candidate on the same timestamps with either label. Always score reconstructed temperature in °C. Predicting zero change is exactly persistence. An unpenalized linear model with current temperature among its predictors can express either formulation by adjusting the current-temperature coefficient. Ridge imposes a different penalty on those equivalent coefficients. A tree fitted to absolute levels may struggle outside observed temperature levels. A change model adds the estimated change to the current level. These are reasons to compare both formulations without assuming a winner.

### What each feature group adds

Keep the target and origins fixed within each comparison. Start with `current`, then add `history`, `outdoor`, `humidity` and `clock` in that order. Compare the full set against variants dropping each **optional** group in turn to check whether the order influenced the result. Report the paired difference in daily MAE, its variability across contiguous days and whether high errors grow. An inconsistent gain across folds is inconclusive. A predictive feature is not evidence of a causal effect.

### Next manual step after approval

The next milestone is limited to the reference forecasts. Run these commands yourself after approving Phase III, starting with the primary horizon.

```powershell
python3.14 -B -m ml.f01.development --baselines --horizon 30
python3.14 -B -m ml.f01.development --baselines --horizon 10
python3.14 -B -m ml.f01.development --baselines --horizon 60
```

Each command reads only its training CSV and provenance, prints six rows of metrics (two methods × three validation weeks) and writes `ml/artifacts/f01/references_h<minutes>.json`. Rerunning replaces that horizon's reference report. No estimator is fitted by these commands. Compare the two methods week by week. If scores are missing or fold counts differ, check preprocessing before proceeding. Review the reference results together before preparing the first learned model. Keep selection, calibration and test out of that step.
