# Development status

## F01 preprocessing · 29 December 2026

Moksh approved F01 after reproducing the audit. The [Phase II report](F01_PREPROCESSING.md) documents the training-ready UCI tables, partition boundaries, leakage tests and next commands. All 14 F01 tests passed. The 30-minute task has 11,553 training origins and 19,699 across all partitions. The first comparison awaits approval. No fitted predictor or UCI performance results exist.

## Forecasting audit · 29 December 2026

The [discovery report and research plan](ML_RESEARCH.md) cover source integrity, sensor placement, clock formats, missing data, ventilation schedule coverage, seven research hypotheses and the proposed evaluation. The audit and scanner now agree across 20 tables. Five tests cover parsing, measurement support and report consistency. The first collaboration checkpoint precedes feature processing and training. The simulation, telemetry and model bridge remain unchanged.

Status is based on files present in the inspected workspace and features implemented in this demonstration. A visible placeholder does not count as a working hardware or backend connection.

## Completed

- Preserved the existing `research/datasets/` foundation and its raw archives.
- Organized the dependency-free dashboard into Digital twin, Simulation lab, Systems and Research. The room inspector and model guide are integrated into these workspaces.
- Added a responsive SVG cutaway of the living room, kitchen, hall and bedroom with architecture, temperature, airflow and sensor views.
- Added eight keyboard-accessible appliance controls whose states update the floor plan and nominal electrical load together.
- Added session kWh integration based on active modeled watts and elapsed time, with a session timer and reset.
- Added an optional read-only telemetry adapter for `gas_level` and `motion`, including connection status, latest-update information and retry. It makes no request while the endpoint is blank and displays no generated sensor values.
- Added an optional AI model registration and forecast bridge; it remains unavailable unless a model with `predict(input)` is explicitly registered.
- Added a dataset catalogue view for the four acquired and three unavailable sources, with local statistics, contributions, limitations and source links.
- Added a deterministic two-node heat-balance model with shared weather and independently configurable rooms.
- Added estimated opening airflow/ACH, time-series plots, playback controls, scenario comparison and ±20% parameter sensitivity.
- Separated physical sensor data from simulation outputs. RH is labelled as an input; CO₂ is shown as unavailable and is not estimated.
- Added the review report, dataset research summary, simulation methodology, digital-twin integration note and presentation notes.

## Partially completed

- The read-only adapter matches the supplied backend field names, but no actual endpoint, response example, credentials or CORS settings were available for live compatibility verification.
- The thermal model includes envelope storage, ventilation, solar and internal gains, but parameters are assumptions and model scope is simplified.
- The AI handoff is a documented interface only. No trained model or predictor implementation exists in the inspected workspace.
- Appliance watt ratings and initial states are illustrative load assumptions, not power-meter readings.

## Not implemented

- ESP32 firmware, sensor wiring/Wokwi files, backend URL configuration, backend storage, authentication or actuator control.
- Live humidity or CO₂ estimation, contaminant transport, occupancy inference, AI training or ventilation-benefit labels.
- A production-grade multi-zone airflow network, detailed weather service, or calibrated comfort recommendation.

## Pending physical testing

- Confirm the ESP32 sensors, pin assignments, wiring and transport format against the physical hardware project. The task brief supplies a reference mapping but no firmware files were present.
- Set the verified backend GET URL in `dashboard/sensor-config.js` and confirm its response, timestamp format and browser access policy.
- Measure room dimensions, wall layers, opening free area, local weather, wall temperatures, airflow, occupancy and internal gains.
- Run repeated, counterbalanced opening trials with safe CO₂ measurement and a predefined comfort/IAQ outcome.

## Pending validation

- Calibrate wall and ventilation parameters against physical measurements.
- Check energy-balance behaviour, numerical stability and sensitivity over the intended parameter range.
- Compare the model against held-out prototype episodes and report uncertainty before making control claims.

## Architectural interface update · 17 December 2026

- `dashboard/index.html` and `dashboard/styles.css` define the workspace, room inspector, timeline, local controls, research index, responsive layouts and reduced-motion presentation.
- `dashboard/architecture.js` projects the original four-space plan and openings into a furnished SVG cutaway. The room assignments are documented in [Digital twin integration](DIGITAL_TWIN_INTEGRATION.md).
- `dashboard/app.js` connects room and probe selection, vent controls, playback, layers and comparisons. `dashboard/charts.js` draws the curves and shares the sample cursor with the simulation clock.
- `dashboard/apartment-twin.js` synchronizes both HTML control sets with the SVG devices. The solver, load calculations, adapter contracts, configuration and research files retain their original behaviour.

## Dashboard verification performed in December 2026

No automated test suite was present in the repository. JavaScript syntax checks and local Chrome tests passed using the standalone page and the Python HTTP server. Rendered screenshots were inspected at desktop, tablet and phone sizes. Checks covered room and probe selection, chart keyboard access, layers, reduced motion, vent and airflow response, eight appliances, energy reset, playback, all durations, scenario management up to six rooms, sensitivity calculations, research filters and offline operation. Displayed values were compared with direct solver output. Browser checks reported no JavaScript errors. Temporary test fixtures exercised telemetry success and failure and predictor registration. Hardware and model accuracy remain unverified.

Some combinations of high wind and large openings can destabilize the existing one-minute explicit integration. For example, the larger-opening scenario at 20 m/s and 100% opening can diverge. The interface flags nonfinite temperatures, values below absolute zero and temperatures above a conservative all-gains-to-air bound. It omits those results and disables saving until inputs recover. This check catches gross failures only. The solver and time step remain unchanged.
