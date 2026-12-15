# Data gaps and next collection plan

## Do we have enough data to train a genuine ventilation-benefit model?

**No.** The public evidence found is useful for temperature prediction, occupant window-operation modelling, thermal-system identification and component physics. It does not provide a sufficiently validated, project-matched target that says “opening this single-room vent improved indoor conditions” while holding other causes distinguishable. The acquired IOB test-house CSV has window/door state, CO2 injection, indoor CO2, temperature, humidity, air speed and weather at one-minute resolution. Its source describes a typical summer-use schedule, so these observations help study response and air-change estimation but do not create randomized open/closed benefit labels. The long-term office study also logs observed window events and climate; actions may reflect unmeasured comfort, occupancy, noise or air quality.

## Missing information

1. **Intervention outcome:** repeated open/closed trials with a matched baseline and a prespecified outcome over a defined horizon.
2. **Room-local ventilation exposure:** vent/window open fraction, position, effective free area, actuator state and exact start/stop times.
3. **Air exchange:** direct calibrated airflow or tracer/CO2-based air-change estimate, with sensor placement and uncertainty. A single indoor/outdoor temperature difference is not an airflow measurement.
4. **Concrete/envelope truth:** as-built layer composition and thickness; measured conductivity, density and specific heat for the actual material; inside/outside surface temperatures and heat flux.
5. **Matched local boundary conditions:** outdoor air temperature/RH at the opening, wind speed/direction and rain, solar radiation/shading, and optionally outdoor PM/CO2/noise.
6. **Confounders:** occupancy, internal heat gains, door state, HVAC status, cooking/equipment, room orientation and adjacent-zone conditions.
7. **Comfort and safety target:** operative temperature or globe temperature, occupant comfort feedback where applicable, RH/moisture constraints, CO2/IAQ limits, and location-appropriate outdoor air quality.
8. **Physical-model transfer:** public reference studies are mostly office/test-house/facade systems in European climates. The project's concrete single-room geometry, climate, sensor placement and operating conditions need local calibration.

For simulation seed values, the cited NIST normal-weight concrete table gives 2,200 kg/m³ density, 1.75 W/(m·K) conductivity and 1,000 J/(kg·K) specific heat at 20°C. These are literature-derived comparison values, not measurements of the project's concrete. Record mix, aggregate, curing, moisture and temperature dependence; measure the actual specimen where possible. The NIST materials database and ERDC method are listed in `SOURCE_REFERENCES.md` for property lookup and test design. Wall thickness/layer order must come from the actual construction, not a generic concrete entry.

## Minimal experimental collection design

- Use one calibrated ESP32 logger with synchronized indoor/outdoor temperature and RH, vent/window state and exact command/position telemetry. Add a shaded, aspirated or otherwise properly placed outdoor sensor; record weather/solar/wind and relevant outdoor pollution.
- Install multiple indoor air sensors to detect gradients, plus wall/roof surface sensors and a heat-flux sensor if the objective includes identifying thermal mass. Record construction layers and sensor calibration.
- Run repeated, counterbalanced open/closed periods across hot-day, evening/night and unsuitable-outdoor-condition regimes. Keep HVAC off or explicitly log its operation. Record occupancy and internal gains.
- Measure airflow/air-change rate directly or by a documented tracer method for representative opening configurations. A vent command is an intervention proxy; confirm the physical airflow actually occurred.
- Predefine benefit as a multi-objective change over a horizon (for example, improved operative-temperature/comfort without unacceptable humidity, CO2 or outdoor-air-quality exposure). Keep raw outcomes and uncertainty; do not synthesize labels from `outdoor_temp < indoor_temp`.
- Split training/evaluation by day or campaign, not randomly by adjacent minutes. Hold out complete weather episodes and, when possible, building configurations.

## Acquisition omissions

- Four datasets were acquired and verified: UCI Appliances Energy Prediction, IOB test-house V2, Annex 81 V3 and Zenodo 6187723. Alternate public Mendeley routes succeeded for IOB and Annex 81 after the initial API requests returned HTTP 401. Three attempted datasets remain unacquired: the daylit-office V2 bulk route returned 503 and its direct file route 502; the Twin Houses official file returned 403; the Zenodo 5808012 dynamic CSV returned 504. Recheck official routes when available.
- The Zenodo 6187723 CSV has 49 experiment rows plus three explanatory footer notes, matching the source record's stated 49 runs. Its `Opening size` factor contains 5/15/30 while record metadata describes 7/21/42 dm²; use the acquired guide to resolve units/encoding before quantitative reuse.

- NIST NZERTF exposes a broad year-scale archive with subsystem downloads and validation hashes. It was not pulled wholesale because it is a large multi-subsystem source and the more focused first batch covers the immediate variable gaps; selected channel downloads should be considered for later comparison.
- The 13.09 GB ThermBuild simulation archive was not acquired. Its compact real measurements may be useful, but the reviewed page identifies only a generic Creative Commons licence; verify the exact variant before reuse.
- ASHRAE climate-design tables require a paid developer licence; no paywall or authentication was bypassed.
- The OEDI Arizona cooling-outage record was marked “Awaiting curation” and did not expose its archive through the reviewed OEDI page.
- Files from Mendeley whose latest-version sizes were not exposed in the public page should be downloaded only with a per-file cap and recorded size/hash.
