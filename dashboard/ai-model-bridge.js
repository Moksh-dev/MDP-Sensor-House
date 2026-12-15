/* Optional, validated-by-the-project model hook. No predictor is bundled here. */
(function aiModelBridge(global) {
  'use strict';

  let registeredModel = null;
  const byId = id => document.getElementById(id);

  function isPredictor(model) {
    return Boolean(model && typeof model.predict === 'function');
  }

  function setStatus(label, connected) {
    const status = byId('ai-model-status');
    const note = byId('ai-model-note');
    const button = byId('ai-predict');
    if (status) {
      status.className = `sensor-status ${connected ? 'status-connected' : 'status-offline'}`;
      status.textContent = label;
    }
    if (button) button.disabled = !connected;
    if (note) note.textContent = connected
      ? `${registeredModel.name || 'Predictor adapter'} is loaded. Outputs are displayed as model estimates and still require validation against held-out ESP32 measurements.`
      : 'No trained predictor or model artifact was found in the inspected project. The deterministic thermal simulator and research catalogue remain available as the next integration inputs.';
  }

  function register(model) {
    if (!isPredictor(model)) throw new TypeError('AI model adapter must provide a predict(input) function.');
    registeredModel = model;
    global.MDP_AI_MODEL = model;
    setStatus('Adapter loaded', true);
    return getStatus();
  }

  function getStatus() {
    return registeredModel ? { loaded: true, name: registeredModel.name || 'Predictor adapter', version: registeredModel.version || null } : { loaded: false, name: null, version: null };
  }

  function buildInput() {
    return {
      timestamp: new Date().toISOString(),
      apartment: global.MDPApartmentTwin ? global.MDPApartmentTwin.getSnapshot() : null,
      sensor_telemetry: global.MDPSensorAdapter ? global.MDPSensorAdapter.getSnapshot() : { source: 'unavailable', gas_level: null, motion: null },
      thermal_scenario: global.MDPDashboardAPI ? global.MDPDashboardAPI.getScenarioSnapshot() : null,
      source_labels: {
        apartment: 'simulation',
        sensor_telemetry: global.MDPSensorAdapter && global.MDPSensorAdapter.getSnapshot().status === 'connected' ? 'physical_backend' : 'unavailable',
        thermal_scenario: 'deterministic_simulation_inputs'
      }
    };
  }

  function formatOutput(output) {
    if (!output || typeof output !== 'object') throw new Error('Model output must be an object.');
    const parts = [];
    const temperature = output.indoor_temperature_c;
    if (typeof temperature === 'number' && Number.isFinite(temperature)) parts.push(`Indoor temperature estimate: ${temperature.toFixed(1)} °C`);
    const action = typeof output.ventilation_action === 'string' ? output.ventilation_action.toLowerCase() : '';
    if (['open', 'close', 'hold'].includes(action)) parts.push(`Ventilation suggestion: ${action}`);
    const confidence = output.confidence;
    if (typeof confidence === 'number' && Number.isFinite(confidence) && confidence >= 0 && confidence <= 1) parts.push(`Model confidence: ${(confidence * 100).toFixed(0)}%`);
    if (typeof output.rationale === 'string' && output.rationale.trim()) parts.push(output.rationale.trim());
    if (!parts.length) throw new Error('Model returned no supported temperature or ventilation fields.');
    return parts.join(' · ');
  }

  async function runPrediction() {
    if (!registeredModel) return { ok: false, error: 'No model adapter is registered.' };
    const outputEl = byId('ai-prediction-output');
    const button = byId('ai-predict');
    if (button) button.disabled = true;
    if (outputEl) outputEl.textContent = 'Running the registered model…';
    try {
      const result = await registeredModel.predict(buildInput());
      const output = formatOutput(result);
      if (outputEl) outputEl.textContent = `${output} · model estimate, not validated control advice.`;
      return { ok: true, output: result };
    } catch (error) {
      const message = error && error.message ? error.message : 'Model call failed.';
      if (outputEl) outputEl.textContent = `${message} No AI output is displayed.`;
      return { ok: false, error: message };
    } finally {
      if (button) button.disabled = !registeredModel;
    }
  }

  function init() {
    const button = byId('ai-predict');
    if (button) button.addEventListener('click', runPrediction);
    const existing = global.MDP_AI_MODEL;
    if (isPredictor(existing)) {
      registeredModel = existing;
      setStatus('Adapter loaded', true);
    } else {
      setStatus('No model loaded', false);
    }
  }

  global.MDPAIIntegration = Object.freeze({ register, getStatus, runPrediction, buildInput });
  document.addEventListener('DOMContentLoaded', init, { once: true });
})(window);
