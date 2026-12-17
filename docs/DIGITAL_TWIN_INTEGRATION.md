# Digital apartment twin and integration boundaries

## Integration scope

The dashboard runs as local HTML, CSS, SVG and JavaScript. The research archive, electrical simulation, thermal solver, sensor adapter and optional predictor have separate data sources.

## Apartment simulation

`dashboard/architecture.js` draws the apartment once. `dashboard/app.js` maps the existing scenarios to its spaces by stable scenario ID. The initial assignments are visual conventions for the demonstration.

| Space | Initial assignment | Interpretation |
| --- | --- | --- |
| Living room | B · reference concrete | Simulated air and envelope temperatures |
| Kitchen | C · larger opening | Simulated air and envelope temperatures |
| Bedroom | A · lower-mass wall | Simulated air and envelope temperatures |
| Hall | No thermal model | Schematic motion marker for the optional MPU6050 field |

Use **Simulation lab → Display in** to change the mapping. Assigning to an occupied space swaps the two assignments. A displaced scenario without a space remains available in the lab. Removing a scenario leaves its place unassigned. The lab supports one to six independent scenarios.

The plan keeps its proportions when you edit dimensions. Adjacent spaces do not exchange heat or air in this solver. The window sash follows the opening input. The animated lines reflect the magnitude of estimated opening flow. Their paths and travel direction are illustrative. Total flow and air changes include background infiltration. Thermal markers represent simulated room air. The backend provides no confirmed physical sensor coordinates.

Use the SVG appliances with a pointer, Enter or Space. The inspector and **Systems** share the same state. All three control surfaces preserve keyboard focus during switching.

The example appliance ratings in `dashboard/apartment-twin.js` are explicit nominal assumptions: living light 12 W, living fan 55 W, television 90 W, kitchen light 14 W, refrigerator 110 W, kitchen extractor 35 W, bedroom light 10 W, and bedroom fan 55 W. Initial ON states are demo inputs. Electrical load is the sum of the ratings for ON appliances. They are not readings from a meter and do not switch real devices.

Session energy is integrated from the same state used by the load display:

```text
energy_kWh += active_load_W × elapsed_ms / 3,600,000,000
```

The browser session starts at zero and can be reset. A device toggle first accounts for elapsed energy at the old load, then changes the load, so the energy history corresponds to the displayed controls.

## ESP32 telemetry adapter

The user-provided hardware reference is ESP32 DevKit C V4, MQ-2 AOUT on GPIO34, and MPU6050 I²C SDA GPIO21 / SCL GPIO22. These pins are displayed as reference information; no firmware or pin configuration file was present to modify.

`dashboard/sensor-config.js` leaves the endpoint empty by default, so the page makes no telemetry request and displays no substitute sensor values. To enable a read-only connection, set its `endpoint` to the backend's actual GET URL. The adapter accepts JSON with `gas_level` and/or `motion` at the root, or inside a `data` object. It also reads optional `updated_at`, `timestamp`, or `last_updated` timestamps.

The gas field is displayed as a raw backend value because calibration and units were not supplied; the UI does not claim ppm or a safety level. Boolean and 0/1 motion values are rendered as status labels. Other values are shown as raw signals. Failed requests clear the displayed reading and mark the connection unavailable. No actuator writes are sent.

The current workspace did not contain a backend endpoint, credentials, response example, or CORS policy. Thus the adapter preserves the supplied field names and makes the connection point explicit, but a real request must be checked against the actual backend before claiming compatibility.

## AI / ML handoff

No trained predictor or AI source files were present. The existing two-node thermal model and dataset research remain unchanged; the thermal model is a deterministic engineering baseline, not an AI prediction. The AI panel stays unavailable until a predictor is registered.

`dashboard/ai-model-bridge.js` exposes an optional registration point:

```js
window.MDPAIIntegration.register({
  name: 'Validated predictor',
  version: '1.0',
  async predict(input) {
    return {
      indoor_temperature_c: predictedTemperatureC,
      ventilation_action: recommendedAction, // open, close, or hold
      confidence: modelConfidence,            // optional, from 0 to 1
      rationale: modelRationale
    };
  }
});
```

The fields above describe the response shape only; no example predictions are bundled. The bridge passes a timestamp, simulated appliance states, the sensor snapshot with an explicit `physical` or `unavailable` source, and the current thermal scenario inputs. Outputs are shown as model estimates and are not sent to hardware or presented as validated control advice. A bundle loaded before the bridge should assign `window.MDP_AI_MODEL`; a bundle loaded after it can call `window.MDPAIIntegration.register(...)`.

## Local preview

From the project root, start `python -m http.server 8000` and open `http://localhost:8000/dashboard/`. The existing research pages and methodology links remain available from that root.
