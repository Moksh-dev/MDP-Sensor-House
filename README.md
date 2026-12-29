# MDP Sensor House

Research and demonstration workspace for thermal response and intelligent natural ventilation in a concrete-based room.

**Current research milestone** · [F01 preprocessing report and commands](docs/F01_PREPROCESSING.md). The UCI living-room forecast tables are ready at 10, 30 and 60 minutes. The 30-minute horizon is primary. No model has been trained. The [Phase I audit](docs/ML_RESEARCH.md) documents the research design and evidence limits.

## Project areas

- [`dashboard/`](dashboard/index.html) is a standalone, dependency-free research dashboard with the thermal simulator and an interactive apartment twin. Appliance load and session energy are simulated; physical sensor values appear only when a backend endpoint is configured.
- [`research/datasets/`](research/datasets/README.md) contains the dataset catalogue, acquisition record, inspected source files, quality reports and field dictionaries.
- [`docs/`](docs/DEVELOPMENT_STATUS.md) contains the academic review report, dataset summary, simulation methodology, implementation status and speaking notes.
- [`docs/DIGITAL_TWIN_INTEGRATION.md`](docs/DIGITAL_TWIN_INTEGRATION.md) describes appliance energy assumptions, the read-only sensor adapter and the optional AI-model handoff.

## Open the demonstration

From this folder, run a local web server:

```powershell
python -m http.server 8000
```

Then open `http://localhost:8000/dashboard/`. Serving from the workspace root keeps the dashboard's links to the research catalogue and review documents available. No package install or network connection is required. The dashboard also works when its `dashboard/index.html` is opened directly in a current browser.

## Explore the apartment

Select a room label or a probe in **Digital twin**. The initial 24-hour example opens at 14:00. Play, pause, reset or drag the clock to inspect another time. In **Airflow**, room labels report flow through the vent only. The inspector includes background infiltration in total flow. The **Temperature** view colours each floor by simulated room air temperature.

Open **Simulation lab** to edit the selected scenario or the shared weather. **Display in** assigns a scenario to a space. Use **Lab only** to compare additional scenarios without placing them on the drawing. Charts show calculated trajectories for the full period. Inspect samples with the arrow keys and press Enter to set the clock.

## Digital twin and sensor connection

The cutaway's lights, fans, TV, refrigerator, and extractor are browser-only simulation controls. Estimated watts are nominal example loads, and session kWh is calculated from their ON duration. They do not control physical appliances.

The ESP32 adapter is disabled until a real endpoint is set in [`dashboard/sensor-config.js`](dashboard/sensor-config.js). It expects the existing `gas_level` and/or `motion` JSON fields. MQ-2 values are shown raw because the workspace does not include calibration or units. The documented wiring reference is ESP32 DevKit C V4, MQ-2 AOUT GPIO34, and MPU6050 SDA GPIO21 / SCL GPIO22.

No AI model was present in the inspected workspace. The deterministic thermal simulator and acquired research data remain separate and preserved. The optional prediction registration contract is documented in `docs/DIGITAL_TWIN_INTEGRATION.md`.

## Data integrity and scientific scope

The acquired research packages remain under `research/datasets/raw/`. They are not changed by the dashboard. Public research observations, physical prototype readings and simulated values are separate sources. The workspace has no firmware, backend endpoint or data transport configured, so prototype readings remain unavailable unless a real endpoint is supplied.

The multi-room model is a deterministic engineering baseline for comparing assumptions. It is not calibrated or validated, does not predict humidity or CO₂, and cannot establish that a particular vent action improves comfort. See [`docs/SIMULATION_METHODOLOGY.md`](docs/SIMULATION_METHODOLOGY.md) before interpreting results.
