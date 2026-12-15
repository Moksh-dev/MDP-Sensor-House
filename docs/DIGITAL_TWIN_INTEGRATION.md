# Digital apartment twin and integration boundaries

## Recovery findings

The inspected Git repository contains one commit (`bad44a6`, `initial commit`) and no earlier branches or deleted apartment simulation files. The attachment folder contains the written task brief but no separate floor-plan screenshot. There was no frontend framework, backend service, firmware, Wokwi project, AI model code, or trained model artifact to recover. The apartment below is a new implementation of the requested interaction, integrated into the existing static research dashboard. The research archive and deterministic thermal simulator remain in place.

## Apartment simulation

`dashboard/index.html` contains a vector floor plan for the living room, kitchen, hall, and bedroom. The appliance marks are interactive SVG controls with keyboard support; the adjacent HTML controls expose the same state.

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
