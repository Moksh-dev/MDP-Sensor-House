# MDP Sensor House — project review report

**Review build:** 15 December 2026
**Purpose:** concise progress summary for an academic review.

## 1. Project introduction

MDP Sensor House studies thermal management and natural ventilation in a concrete-based room. The planned physical prototype represents one room with ESP32-based sensing and a ventilation mechanism. A separate digital simulation compares multiple independent rooms under the same weather conditions.

## 2. Problem statement

Room temperature depends on outdoor weather, solar exposure, internal gains, ventilation and heat stored in the envelope. A long temperature series can support prediction, but it cannot alone establish that opening a vent caused a better outcome. The research therefore needs thermal-response evidence and ventilation action-response evidence.

## 3. Proposed solution

The project combines an instrumented room, public research data, and a transparent engineering simulation. The demonstration dashboard presents these as three distinct data sources. Public datasets inform analysis and model design; local prototype measurements will eventually calibrate the simulation and support intervention evaluation.

## 4. Physical prototype architecture

The inspected workspace contains no firmware, pin configuration file, Wokwi diagram or backend endpoint, so no live hardware connection is claimed in this review build. The user brief supplies the intended reference wiring: ESP32 DevKit C V4, MQ-2 AOUT GPIO34, and MPU6050 SDA GPIO21 / SCL GPIO22. The new read-only adapter keeps the specified `gas_level` and `motion` fields, but remains unconfigured until the actual backend URL and response are verified.

## 5. Dataset research methodology

Candidate sources were compared for indoor/outdoor temperature, humidity, weather, ventilation state or airflow, CO₂, sampling rate, building context, access and licence. Four packages were acquired, verified and inspected; other sources remain explicitly unavailable or pending. Each study should first be analysed independently because buildings, climates, sensors, units and sampling rates differ.

## 6. Important datasets and contributions

| Dataset | Project contribution | Key limitation |
|---|---|---|
| IOB test house V2 | One-minute weather, opening/door states, CO₂, temperature, RH and air speed; supports ventilation and air-change research | Typical-use schedule and substantial missingness; no randomized benefit labels |
| Annex 81 V3 | Seventeen CSV files from six studies; routine operation and PRBS excitation for thermal-response analysis | Heterogeneous schemas and mostly mechanical control conditions |
| UCI Appliances Energy Prediction | Multi-zone indoor temperature/RH and weather baseline at 10-minute intervals | No explicit natural-ventilation state |
| Zenodo 6187723 façade tests | Controlled airflow, temperature and heat-flux component evidence | Forty-nine steady-state mock-up runs, not whole-room dynamics; opening-size encoding unresolved |
| Daylit office and Twin Houses | Useful candidates for occupant opening behaviour and whole-building response | Office download returned 503/502; Twin Houses file returned 403 |

## 7. Dataset acquisition and inspection results

UCI contains 19,735 rows ×29 columns, 10-minute cadence, no missing or exact duplicate records. IOB contains 145,425 rows ×73 columns at one-minute cadence; the scan found 900,318 blank cells and no exact duplicate rows. Annex 81 contains 17 CSV files with differing schemas, missingness and resolution. Zenodo 6187723 contains 49 runs ×95 columns, 98 blank cells and no timestamp. Seven acquired local files passed size/hash integrity checks. The quality report and manifest contain the per-file details.

The office source, Twin Houses Annex 58 and Zenodo 5808012 remain unacquired after HTTP 503/502, 403 and 504 responses respectively. Public availability is not treated as local inspection.

## 8. Research gaps

No acquired public dataset provides a project-matched causal label saying when opening this room's vent improves comfort or indoor air quality. The IOB study is the closest ventilation-response source, but its schedules are not randomized interventions. The project still needs measured vent position/free area, airflow or tracer-based air-change rate, synchronized local weather, wall response, occupancy/internal gains and repeated counterbalanced open/closed trials.

## 9. Dashboard architecture and implemented functionality

The dashboard is a dependency-free HTML/CSS/JavaScript application. Its navigation covers Overview, Digital Twin, Room Monitoring, Dataset Research, Simulation Lab and Model Guide. The restored Digital Twin section contains an interactive SVG apartment floor plan for the living room, kitchen, hall and bedroom, plus eight independently switchable lights, fans, TV, refrigerator and extractor controls. Dataset cards show source, acquisition status, inspected size/resolution, contribution and limitations. Existing thermal simulation results are visibly labelled; relative humidity is an assumed input and CO₂ is unavailable. Charts and the floor plan use local SVG, so no external visual library is required.

The apartment estimates electrical load by summing example watt ratings for ON devices. It integrates session energy in kWh from that same load and elapsed browser-session time. The figures are explicitly simulation data and do not represent meter readings or switch physical appliances. The optional sensor adapter reads only a configured backend JSON response containing the known `gas_level` and/or `motion` fields; no values are synthesized when disconnected. The AI/ML panel exposes a model registration and output contract, but remains unavailable because no predictor code or model artifact was present.

## 10. Thermal simulation methodology

Each room uses an air node and an effective envelope-mass node connected by heat conductance. The mass node exchanges heat with shared outdoor air. Solar and internal gains are included. Ventilation heat exchange uses estimated airflow from effective opening area, wind pressure and buoyancy pressure, plus assumed background infiltration. Three rooms can be configured independently and run against a common daily outdoor-temperature and solar profile. The full equations and units are in [`SIMULATION_METHODOLOGY.md`](SIMULATION_METHODOLOGY.md).

The reference concrete preset uses NIST values at 20°C: 2,200 kg/m³ density, 1.75 W/(m·K) conductivity and 1,000 J/(kg·K) specific heat. These are literature assumptions, not measurements of the prototype wall. [NIST source](https://tsapps.nist.gov/publication/get_pdf.cfm?pub_id=101567)

## 11. Multi-room simulation results and interpretation

For the default 24-hour illustrative scenario, all rooms share 31°C mean outdoor temperature, ±4°C daily swing, 2.5 m/s wind and 450 W/m² peak solar input. The example starts at 27.5–28°C. The lower-mass scenario peaks at 35.39°C and ends at 31.07°C; the reference-concrete scenario peaks at 33.72°C and ends at 31.60°C; the larger-opening scenario peaks at 34.13°C and ends at 30.26°C. Estimated end ACH is 2.89, 2.96 and 11.97 h⁻¹ respectively.

In this assumed scenario, the lower-mass room responds more quickly to solar and outdoor changes, while the higher-mass room has a lower peak and later response. The larger opening couples the room more strongly to outside air, reducing the end temperature here. This outcome depends on assumed weather and airflow coefficients; it is not a measured prototype result or a general vent recommendation. Repeating the same inputs produces identical curves.

## 12. Current limitations

The model is uncalibrated and simplified. It assumes a well-mixed room, fixed surface coefficients, a single effective wall node, constant wind, a repeating weather profile, fixed infiltration and an approximate single-opening flow relationship. It omits humidity/latent heat, CO₂ transport, cross-ventilation geometry, thermal bridges, ground coupling, occupancy schedules and sensor uncertainty. No ML model or control policy is present in the inspected project.

## 13. Work completed

- Preserved the existing dataset repository and source archives.
- Added a responsive dashboard with research catalogue, source status, room schematic and SVG charts.
- Added deterministic, independently configurable multi-room thermal simulation, playback, saved-run comparison and one-at-a-time ±20% sensitivity analysis.
- Added the interactive apartment twin, eight appliance toggles, load-based energy accumulation, disconnected sensor telemetry handling and an optional AI model bridge without fabricating readings or predictions.
- Added research summary, simulation methodology, digital-twin integration note, development status and review speaking notes.
- Git review found no older twin files or deleted components; the current branch has one initial commit. Checked JavaScript syntax and thermal-model repeatability. Isolated DOM harnesses verified appliance-state/power/energy updates, session reset, disconnected and successful telemetry responses, and optional AI output validation. Static checks found unique HTML IDs, all four rooms and all local assets. The local-file browser preview was blocked by browser URL policy, so visual browser verification remains outstanding. The repository has no build script or existing automated test suite.

## 14. Work remaining

Configure and verify the physical sensor stream after the actual backend URL, firmware, wiring and response details are available. Confirm the example appliance ratings against the intended devices. Measure actual room geometry and wall layers; calibrate airflow, conductance and thermal capacity; validate against held-out room measurements. Train, register and validate an AI predictor against held-out prototype data before presenting model outputs as reliable. Improve the weather and moisture/air-quality models before operational use.

## 15. Future development roadmap

1. Confirm the ESP32 sensor and actuator inventory, reference pins, units, timestamps and transport against the physical prototype.
2. Configure and verify the read-only telemetry adapter with the actual backend response and explicit provenance; retain a separate simulated data source.
3. Collect synchronized prototype and controlled ventilation trials.
4. Calibrate parameters and validate thermal response on held-out episodes.
5. Only then evaluate decision support, comfort constraints and any learned model against controlled outcomes.
