# Development status

Status is based on files present in the inspected workspace and features implemented in this demonstration. A visible placeholder does not count as a working hardware or backend connection.

## Completed

- Preserved the existing `research/datasets/` foundation and its raw archives.
- Added a responsive, dependency-free dashboard with Overview, Digital Twin, Room Monitoring, Dataset Research, Simulation Lab and Model Guide sections.
- Added an interactive SVG apartment floor plan for the living room, kitchen, hall and bedroom.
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

## Verification performed

The repository has one initial Git commit and no prior apartment implementation or deleted simulation files to recover. The attachment folder contained the written brief but no separate screenshot. The implementation uses local HTML/CSS/JavaScript and has no package manifest, build step, or external runtime dependency; no existing automated test suite was present. Node syntax checks passed. Isolated DOM harnesses verified appliance toggles, energy integration and reset; sensor disconnect/response handling; and AI registration/output validation. A static HTML check found unique IDs, all four rooms and all local links. The local-file browser preview was blocked by the browser URL policy, so this restoration has not had a visual browser check. The dataset archive verifier previously confirmed all seven acquired local files.
