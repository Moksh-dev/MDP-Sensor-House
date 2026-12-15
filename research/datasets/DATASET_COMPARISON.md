# Dataset comparison and suitability method

## Scoring

Each candidate receives a 0–5 rating on each dimension. The score is `sum(weight × rating / 5)` out of 100, rounded to the nearest whole number for the ranking table. The criteria and weights are:

| Criterion | Weight |
|---|---:|
| Indoor/outdoor temperature availability | 12 |
| Thermal time-series quality | 10 |
| Thermal-mass or envelope information | 12 |
| Ventilation intervention/status information | 20 |
| Humidity and weather information | 10 |
| Completeness | 8 |
| Temporal resolution | 8 |
| Source credibility | 8 |
| Licensing and accessibility | 5 |
| Relevance to this project | 7 |

Tiers: Tier 1 = 75–100 and directly useful to a defined task; Tier 2 = 55–74; Tier 3 = 35–54; Tier 4 = below 35 or unusable under available terms. Scores are a prioritization aid, not proof of causal validity. A dataset cannot train a “vent is beneficial” target unless ventilation exposure and the resulting response are observed under a defensible design. Window status alone earns some ventilation points, not a validated benefit label.

Ratings prioritize research utility based on official metadata and associated papers. All four acquired datasets were checked for their actual variables, missingness, row counts and time structure; source-to-file interpretation issues are called out in the catalog and quality report. Ratings for datasets not acquired remain provisional. “Not applicable” or unreported evidence is scored 0 rather than silently omitted. Per-criterion ratings, rationales and computed weighted scores for all 17 candidates are in [`metadata/suitability_scores.csv`](metadata/suitability_scores.csv), generated from [`metadata/suitability_ratings.json`](metadata/suitability_ratings.json) by `scripts/calculate_suitability_scores.py`.

## Ranked candidates

| Dataset | Indicative score | Tier | Main role | Main caveat |
|---|---:|---|---|---|
| Mendeley IOB test-house ventilation campaign | 85 | 1 | Ventilation, indoor air/temperature response, CO2-based air-change research | Locally inspected; 900,318 missing cells and typical-use schedules do not provide causal benefit labels |
| NIST NZERTF instrumented data | 83 | 1 | Multi-zone indoor/outdoor/environment/energy time series | Large subsystem archive; mechanically ventilated test facility and simulated occupancy |
| Mendeley daylit-office window data V2 | 83 | 1 | Long-term window operation with indoor/outdoor climate | Observational behavior, no randomized open/closed counterfactual |
| Strathclyde Annex 58 Twin Houses, Experiment 1 | 79 | 1 | Thermal lag, whole-building response and simulation validation | Mechanical ventilation/heat injection; not natural window opening |
| ThermBuild (raw measurement component) | 74 | 2 | Residential multi-zone thermal dynamics and transfer | Exact CC variant not stated in reviewed record; very large simulation package; no natural-window intervention |
| Zenodo DSF dataset 5808012 | 72 | 2 | Controlled and dynamic facade thermal/fluid response | Facade-specific; local file endpoint timed out |
| Zenodo DSF dataset 6187723 | 70 | 2 | Controlled opening/solar/chamber component comparisons | Small facade mock-up, steady state; CSV opening-size factor encoding unresolved |
| IEA Annex 81 six buildings V3 | 68 | 2 | System identification and cross-building control benchmarks | 17 heterogeneous CSVs; PRBS excitation is not window ventilation |
| UCI Appliances Energy Prediction | 63 | 2 | Verified indoor temperature/RH/weather and energy baseline | About 4.5 months; no ventilation state or material data |
| OpenEI multifamily programmable thermostats | 49 | 3 | HVAC state, indoor temperature/RH and energy behavior | No outdoor temperature/window status in the reviewed description |
| Harvard nearly-zero-energy clinic office | 43 | 3 | Multi-zone indoor temperature and site energy | File-level terms and paired outdoor variables still need verification |
| Building Data Genome Project 2 / meter-only mirrors | 40 | 3 | Energy demand benchmark | No indoor-zone temperature or natural-vent status |
| OEDI Arizona cooling-outage record | 38 | 3, pending access | Possible passive survivability/recovery context | OEDI record is awaiting curation and archive not available there |
| ASHRAE Global Thermal Comfort Database II | 36 | 3 | Human comfort response context | Survey/comfort observations are not a continuous ventilation intervention series |
| ASHRAE Climatic Design Data | 35 | 3 | Design-climate boundary context | Licensing requires purchase; design statistics are not a measured time series |
| Kaggle building-energy mirrors/search | 19 | 4 | No item selected | Provenance, schema and licences vary; no well-documented item was selected |
| EU BSO / BPIE stock statistics | 19 | 4 | Broad stock context only | Aggregate statistics cannot train temporal room control |

## Recommended dataset combinations by task

### A. Indoor-temperature prediction

Start with UCI Appliances Energy Prediction for a compact, clean pipeline baseline and the window-office V2 records for multiseason observations with direct outdoor conditions. Use Annex 58 or Annex 81 to test system identification and thermal response under known building/control conditions. Use a time-based split, preserve building identity, and never join records across studies by timestamp alone.

### B. Ventilation decision prediction

Use the acquired IOB test-house data to study ventilation and air-change response where the supplied one-minute window/door states, CO2/air-velocity data and typical-use schedule support it. The office V2 dataset can be added for observed opening behaviour once downloaded and its 20 window-state signals aligned to environmental streams. Neither dataset automatically labels whether opening improved the target room. Create benefit labels only in controlled ESP32 experiments: repeat matched open/closed periods, record vent state and opening area, local indoor/outdoor temperature and RH, wind, solar, occupancy/internal gains, air speed or calibrated air-change rate, and a prespecified comfort/IAQ outcome. Use randomized or counterbalanced intervention order and hold other inputs as stable as possible. A simple temperature-difference rule is a baseline, not ground truth.

### C. Thermal lag and material response

Use Annex 58 Twin Houses and Annex 81 PRBS periods for dynamic model identification. Use the DSF datasets for component-level effects of opening geometry and solar boundary conditions. UCI can inform a basic time-lag model but has no wall/roof surface or material properties. For the physical simulation, collect wall/roof layer thickness, conductivity, density, specific heat, surface temperatures and heat flux. The EnergyPlus material schema requires thickness, conductivity, density and specific heat for a transient mass layer; record literature/design values separately from measured specimen values.

### D. Digital simulation parameters

The reviewed public time-series candidates mostly provide response measurements rather than full as-built concrete composition. As a literature-only starting point, a NIST compilation lists normal-weight concrete at 20°C with density 2,200 kg/m³, conductivity 1.75 W/(m·K) and specific heat 1,000 J/(kg·K); treat these as a baseline scenario, not measured values for this house. NIST's Heat Transmission Properties database provides measured conductivity records for building materials. For a project specimen, measure density, specific heat and diffusivity and derive conductivity using `k = α ρ c` (the ERDC concrete method describes this relationship). Use drawings or onsite measurements for thickness and layer order. EnergyPlus documentation confirms the transient material inputs of thickness, conductivity, density and specific heat. Mark every parameter as measured, manufacturer-declared, literature-derived or assumed. Estimate heat-transfer coefficients and ventilation rates from local flux/airflow measurements where possible; do not fit them from room air temperature alone and claim unique identification. Links and limitations are recorded in `SOURCE_REFERENCES.md`.

## Compatibility

Do not concatenate the candidates into one training table. UCI is 10-minute data over one house and 4.5 months; office V2 is one-minute data over two years with 20 event-based window states; Annex 58 has test-house campaigns and controlled internal gains; Annex 81 combines six different buildings and sensors; and the acquired DSF record is 49 steady-state component runs with no timestamp. It cannot be aligned with UCI as a time series. Keep each study in its own namespace. Within a dataset, join only with documented timestamps, timezone, resampling method and sensor mapping. For model transfer, normalize units and time zones, then retain building/site IDs and evaluate per-building and out-of-site performance.
