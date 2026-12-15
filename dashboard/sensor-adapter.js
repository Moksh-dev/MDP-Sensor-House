/* Read-only adapter for the existing gas_level and motion backend fields. */
(function sensorAdapter(global) {
  'use strict';

  const byId = id => document.getElementById(id);
  const state = {
    status: 'unconfigured',
    gas_level: null,
    motion: null,
    updatedAt: null,
    receivedAt: null,
    error: null
  };

  function configuredEndpoint() {
    const endpoint = global.MDP_SENSOR_CONFIG && global.MDP_SENSOR_CONFIG.endpoint;
    return typeof endpoint === 'string' ? endpoint.trim() : '';
  }

  function setBackendStatus(status, label) {
    const chip = byId('sensor-backend-status');
    if (!chip) return;
    chip.className = `sensor-status ${status === 'connected' ? 'status-connected' : status === 'connecting' ? 'status-connecting' : status === 'error' ? 'status-error' : 'status-offline'}`;
    chip.textContent = label;

    const overviewChip = byId('prototype-status-chip');
    if (overviewChip) {
      const overviewClass = status === 'connected' ? 'status-connected' : status === 'connecting' ? 'status-connecting' : status === 'error' ? 'status-error' : 'status-pending';
      overviewChip.className = `status-chip ${overviewClass}`;
      overviewChip.replaceChildren(document.createElement('span'), document.createTextNode(` ${label}`));
    }
  }

  function motionReading(value) {
    if (typeof value === 'boolean') return { label: value ? 'Motion detected' : 'No motion', active: value };
    if (typeof value === 'number' && (value === 0 || value === 1)) return { label: value ? 'Motion detected' : 'No motion', active: value === 1 };
    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      if (['1', 'true', 'yes', 'active', 'detected', 'motion'].includes(normalized)) return { label: 'Motion detected', active: true };
      if (['0', 'false', 'no', 'inactive', 'clear', 'none'].includes(normalized)) return { label: 'No motion', active: false };
    }
    return { label: value == null ? '—' : `Raw: ${String(value)}`, active: false };
  }

  function displayTime(value) {
    if (value) {
      const date = new Date(value);
      if (!Number.isNaN(date.getTime())) return `${date.toLocaleString()} · backend time`;
    }
    return `Received ${new Date().toLocaleTimeString()} · browser time`;
  }

  function clearReadings() {
    state.gas_level = null;
    state.motion = null;
    [byId('sensor-gas-level'), byId('sensor-panel-gas'), byId('sensor-motion'), byId('sensor-panel-motion')].forEach(el => {
      if (!el) return;
      el.textContent = '—';
      el.classList.remove('motion-detected');
    });
    const gasNote = byId('sensor-gas-note');
    if (gasNote) gasNote.textContent = 'No physical reading · raw gas_level';
    const motionNote = byId('sensor-motion-note');
    if (motionNote) motionNote.textContent = 'No physical reading · motion';
  }

  function updatePhysicalSource(data, receivedAt) {
    const fields = [];
    if (Object.prototype.hasOwnProperty.call(data, 'gas_level')) fields.push('gas_level');
    if (Object.prototype.hasOwnProperty.call(data, 'motion')) fields.push('motion');
    const details = fields.length ? `Connected to backend · received ${fields.join(' and ')}. Thermal charts remain simulation outputs.` : 'No telemetry response received.';

    const hero = byId('hero-data-status');
    if (hero) hero.textContent = state.status === 'connected'
      ? `Physical ${fields.join(' and ')} telemetry is connected. Thermal readings remain simulated.`
      : 'Thermal readings are simulated. Physical telemetry is unavailable until a sensor endpoint is configured.';
    const copy = byId('prototype-evidence-copy');
    if (copy) copy.textContent = details;
    const summary = byId('physical-reading-summary');
    if (summary) summary.textContent = fields.length ? `Available · ${fields.join(', ')}` : 'Unavailable';
    const updated = byId('sensor-updated-at');
    if (updated) updated.textContent = state.status === 'connected'
      ? displayTime(data.updated_at || data.timestamp || data.last_updated || receivedAt)
      : 'No physical reading received';
  }

  function renderReading(data, receivedAt) {
    const hasGas = Object.prototype.hasOwnProperty.call(data, 'gas_level') && data.gas_level !== null;
    const hasMotion = Object.prototype.hasOwnProperty.call(data, 'motion') && data.motion !== null;
    if (!hasGas && !hasMotion) throw new Error('Response must contain gas_level and/or motion.');
    if (hasGas && !['number', 'string'].includes(typeof data.gas_level)) throw new Error('gas_level must be a number or string.');
    if (hasMotion && !['boolean', 'number', 'string'].includes(typeof data.motion)) throw new Error('motion must be a boolean, number, or string.');

    state.gas_level = hasGas ? data.gas_level : null;
    state.motion = hasMotion ? data.motion : null;
    state.updatedAt = data.updated_at || data.timestamp || data.last_updated || null;
    state.receivedAt = receivedAt;
    state.status = 'connected';
    state.error = null;

    const gasText = hasGas && (typeof data.gas_level === 'string' || typeof data.gas_level === 'number') ? String(data.gas_level) : '—';
    const gasEls = [byId('sensor-gas-level'), byId('sensor-panel-gas')];
    gasEls.forEach(el => { if (el) el.textContent = gasText; });
    const gasNote = byId('sensor-gas-note');
    if (gasNote) gasNote.textContent = hasGas ? 'Physical backend reading · raw, not calibrated' : 'No gas_level field in latest response';

    const motion = hasMotion ? motionReading(data.motion) : { label: '—', active: false };
    [byId('sensor-motion'), byId('sensor-panel-motion')].forEach(el => {
      if (el) {
        el.textContent = motion.label;
        el.classList.toggle('motion-detected', motion.active);
      }
    });
    const motionNote = byId('sensor-motion-note');
    if (motionNote) motionNote.textContent = hasMotion ? 'Physical backend field · motion' : 'No motion field in latest response';

    setBackendStatus('connected', 'Connected');
    updatePhysicalSource(data, receivedAt);
    global.dispatchEvent(new CustomEvent('mdp:sensor-update', { detail: { ...state, source: 'physical' } }));
  }

  async function readLatest() {
    const endpoint = configuredEndpoint();
    if (!endpoint) {
      state.status = 'unconfigured';
      state.error = null;
      clearReadings();
      setBackendStatus('unconfigured', 'Not configured');
      const note = byId('sensor-connection-error');
      if (note) note.textContent = 'No endpoint configured. Add the read-only URL in sensor-config.js to enable physical readings.';
      updatePhysicalSource({}, null);
      return { ok: false, status: state.status };
    }

    state.status = 'connecting';
    setBackendStatus('connecting', 'Connecting');
    const note = byId('sensor-connection-error');
    if (note) note.textContent = 'Requesting the latest backend reading…';

    const controller = new AbortController();
    const timeoutId = global.setTimeout(() => controller.abort(), 7000);
    try {
      const response = await global.fetch(endpoint, {
        method: 'GET',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
        signal: controller.signal
      });
      if (!response.ok) throw new Error(`Backend returned HTTP ${response.status}.`);
      const payload = await response.json();
      const data = payload && payload.data && typeof payload.data === 'object' ? payload.data : payload;
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Backend response was not a telemetry object.');
      renderReading(data, new Date().toISOString());
      if (note) note.textContent = 'Connected · values are backend readings only. MQ-2 gas_level is shown raw; it is not calibrated ppm.';
      return { ok: true, status: state.status };
    } catch (error) {
      state.status = 'error';
      state.error = error && error.message ? error.message : 'Connection failed.';
      clearReadings();
      setBackendStatus('error', 'Unavailable');
      if (note) note.textContent = `${state.error} No simulated sensor value is substituted.`;
      updatePhysicalSource({}, null);
      return { ok: false, status: state.status, error: state.error };
    } finally {
      global.clearTimeout(timeoutId);
    }
  }

  function getSnapshot() {
    return state.status === 'connected'
      ? { source: 'physical', status: state.status, gas_level: state.gas_level, motion: state.motion, updated_at: state.updatedAt, received_at: state.receivedAt }
      : { source: 'unavailable', status: state.status, gas_level: null, motion: null, updated_at: null, error: state.error };
  }

  function init() {
    const retry = byId('sensor-retry');
    if (retry) retry.addEventListener('click', async () => {
      retry.disabled = true;
      try { await readLatest(); } finally { retry.disabled = false; }
    });
    if (configuredEndpoint()) {
      readLatest();
      global.setInterval(() => { if (document.visibilityState !== 'hidden') readLatest(); }, 15000);
    } else {
      readLatest();
    }
  }

  global.MDPSensorAdapter = Object.freeze({ readLatest, getSnapshot });
  document.addEventListener('DOMContentLoaded', init, { once: true });
})(window);
