/* Deterministic apartment appliance and session-energy simulation. */
(function apartmentTwin(global) {
  'use strict';

  const APPLIANCES = [
    { id: 'living-light', room: 'Living room', name: 'Ceiling light', watts: 12, initialOn: true },
    { id: 'living-fan', room: 'Living room', name: 'Ceiling fan', watts: 55, initialOn: true },
    { id: 'television', room: 'Living room', name: 'Television', watts: 90, initialOn: false },
    { id: 'kitchen-light', room: 'Kitchen', name: 'Ceiling light', watts: 14, initialOn: true },
    { id: 'refrigerator', room: 'Kitchen', name: 'Refrigerator', watts: 110, initialOn: true },
    { id: 'kitchen-exhaust', room: 'Kitchen', name: 'Extractor fan', watts: 35, initialOn: false },
    { id: 'bedroom-light', room: 'Bedroom', name: 'Bedside light', watts: 10, initialOn: false },
    { id: 'bedroom-fan', room: 'Bedroom', name: 'Ceiling fan', watts: 55, initialOn: false }
  ];
  const states = new Map(APPLIANCES.map(device => [device.id, device.initialOn]));
  const session = { energyKwh: 0, startedAt: Date.now(), lastTick: Date.now() };
  const byId = id => document.getElementById(id);

  function activeWatts() {
    return APPLIANCES.reduce((sum, device) => sum + (states.get(device.id) ? device.watts : 0), 0);
  }

  function integrateEnergy(now = Date.now()) {
    const current = Math.max(session.lastTick, now);
    const elapsedMs = current - session.lastTick;
    session.energyKwh += activeWatts() * elapsedMs / 3600000000;
    session.lastTick = current;
  }

  function durationLabel(totalSeconds) {
    const seconds = Math.max(0, Math.floor(totalSeconds));
    const hours = String(Math.floor(seconds / 3600)).padStart(2, '0');
    const minutes = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
    const rest = String(seconds % 60).padStart(2, '0');
    return `${hours}:${minutes}:${rest}`;
  }

  function renderControls() {
    const root = byId('appliance-controls');
    if (!root) return;
    root.replaceChildren();
    APPLIANCES.forEach(device => {
      const isOn = states.get(device.id);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `device-toggle${isOn ? ' is-on' : ''}`;
      button.dataset.appliance = device.id;
      button.setAttribute('aria-pressed', String(isOn));
      button.setAttribute('aria-label', `${device.room} ${device.name}, ${isOn ? 'on' : 'off'}, estimated ${device.watts} watts`);

      const main = document.createElement('span');
      main.className = 'device-toggle-main';
      const indicator = document.createElement('span');
      indicator.className = 'device-toggle-indicator';
      indicator.setAttribute('aria-hidden', 'true');
      const name = document.createElement('span');
      name.className = 'device-toggle-name';
      const strong = document.createElement('strong');
      strong.textContent = device.name;
      const room = document.createElement('small');
      room.textContent = device.room;
      name.append(strong, room);
      main.append(indicator, name);

      const side = document.createElement('span');
      side.className = 'device-toggle-side';
      const status = document.createElement('strong');
      status.className = 'device-state';
      status.textContent = isOn ? 'ON' : 'OFF';
      const wattage = document.createElement('small');
      wattage.textContent = `${device.watts} W estimate`;
      side.append(status, wattage);
      button.append(main, side);
      root.append(button);
    });
  }

  function renderMap() {
    document.querySelectorAll('.appliance-device[data-appliance]').forEach(element => {
      const device = APPLIANCES.find(item => item.id === element.dataset.appliance);
      if (!device) return;
      const isOn = states.get(device.id);
      element.classList.toggle('is-on', isOn);
      element.setAttribute('aria-pressed', String(isOn));
      element.setAttribute('aria-label', `${device.room} ${device.name}, ${isOn ? 'on' : 'off'}, estimated ${device.watts} watts`);
    });
  }

  function renderMetrics() {
    integrateEnergy();
    const power = byId('apartment-power');
    const energy = byId('apartment-energy');
    const elapsed = byId('session-elapsed');
    if (power) power.textContent = String(activeWatts());
    if (energy) energy.textContent = session.energyKwh.toFixed(6);
    if (elapsed) elapsed.textContent = `Session ${durationLabel((Date.now() - session.startedAt) / 1000)}`;
  }

  function toggle(deviceId) {
    if (!states.has(deviceId)) return;
    integrateEnergy();
    states.set(deviceId, !states.get(deviceId));
    renderControls();
    renderMap();
    renderMetrics();
    global.dispatchEvent(new CustomEvent('mdp:apartment-update', { detail: getSnapshot() }));
  }

  function getSnapshot() {
    return {
      source: 'simulation',
      electrical_load_w: activeWatts(),
      session_energy_kwh: session.energyKwh,
      elapsed_seconds: Math.max(0, (Date.now() - session.startedAt) / 1000),
      appliances: APPLIANCES.map(device => ({ ...device, on: states.get(device.id) }))
    };
  }

  function init() {
    renderControls();
    renderMap();
    renderMetrics();
    const controls = byId('appliance-controls');
    const map = byId('apartment-map');
    if (controls) controls.addEventListener('click', event => {
      const button = event.target.closest('[data-appliance]');
      if (button) toggle(button.dataset.appliance);
    });
    if (map) {
      map.addEventListener('click', event => {
        const device = event.target.closest('[data-appliance]');
        if (device) toggle(device.dataset.appliance);
      });
      map.addEventListener('keydown', event => {
        const device = event.target.closest('[data-appliance]');
        if (device && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          toggle(device.dataset.appliance);
        }
      });
    }
    const reset = byId('reset-energy');
    if (reset) reset.addEventListener('click', () => {
      session.energyKwh = 0;
      session.startedAt = Date.now();
      session.lastTick = session.startedAt;
      renderMetrics();
    });
    global.setInterval(renderMetrics, 1000);
    global.MDPApartmentTwin = Object.freeze({ getSnapshot });
  }

  document.addEventListener('DOMContentLoaded', init, { once: true });
})(window);
