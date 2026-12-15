(function startDashboard() {
  'use strict';

  const COLORS = ['#568497', '#b79a68', '#72a094', '#c17d6e', '#847cac', '#8d9c69'];
  const PRESETS = {
    reference: { label: 'NIST reference concrete', density: 2200, conductivity: 1.75, specificHeat: 1000 },
    lightweight: { label: 'Lower-mass scenario', density: 1600, conductivity: 0.70, specificHeat: 840 },
    highMass: { label: 'Higher-mass scenario', density: 2400, conductivity: 1.90, specificHeat: 960 },
    custom: { label: 'Custom properties' }
  };
  const DATASETS = [
    {
      name: 'IOB naturally ventilated test house', source: 'Mendeley Data · V2', href: 'https://data.mendeley.com/datasets/7bv6wyvzjg/2',
      status: 'Acquired & inspected', statusClass: 'dataset-acquired', stats: ['145,425 rows', '73 fields', '1 min'],
      contribution: 'Ventilation response · CO₂ · indoor climate', tier: 'Tier 1', group: 'ventilation',
      description: 'Window and door states, CO₂ injection, mechanical airflow, weather and spatial temperature, humidity and air-speed channels.',
      limitation: '900,318 blank cells; typical-use schedules are observational, not randomized benefit trials.'
    },
    {
      name: 'IEA Annex 81 · six buildings', source: 'Mendeley Data · V3', href: 'https://data.mendeley.com/datasets/xztfbtsgys/3',
      status: 'Acquired & inspected', statusClass: 'dataset-acquired', stats: ['17 CSV files', '6 studies', '1–30 min'],
      contribution: 'Thermal dynamics · system identification', tier: 'Tier 2', group: 'thermal',
      description: 'Indoor climate and energy records include routine operation and PRBS periods that help assess dynamic response.',
      limitation: 'Schemas and missingness differ by building; much of the control context is mechanical.'
    },
    {
      name: 'Appliances Energy Prediction', source: 'UCI Machine Learning Repository', href: 'https://archive.ics.uci.edu/dataset/374/appliancesenergyprediction',
      status: 'Acquired & inspected', statusClass: 'dataset-acquired', stats: ['19,735 rows', '29 columns', '10 min'],
      contribution: 'Indoor temperature baseline · weather prediction', tier: 'Tier 2', group: 'thermal',
      description: 'Multiple indoor temperature and humidity points paired with external weather and household energy over about 4.5 months.',
      limitation: 'No explicit vent state, airflow measurement or construction properties.'
    },
    {
      name: 'Double-skin façade experiment', source: 'Zenodo · record 6187723', href: 'https://zenodo.org/records/6187723',
      status: 'Acquired & inspected', statusClass: 'dataset-acquired', stats: ['49 runs', '95 columns', 'Steady-state'],
      contribution: 'Component airflow · surface heat transfer', tier: 'Tier 2', group: 'ventilation',
      description: 'Controlled façade runs include air speed and temperature, surface temperatures, heat flux and environmental factors.',
      limitation: 'A façade mock-up rather than a room; opening-size values conflict between the CSV and record metadata.'
    },
    {
      name: 'Daylit office window behaviour', source: 'Mendeley Data · V2', href: 'https://data.mendeley.com/datasets/jvg8dmm3xp/2',
      status: 'Access unavailable', statusClass: 'dataset-unavailable', stats: ['~2 years', '20 window streams', '1 min + events'],
      contribution: 'Observed occupant window operation', tier: 'Tier 1', group: 'ventilation',
      description: 'Indoor temperature and humidity, outdoor temperature, roof wind and window-state events across an office study.',
      limitation: 'Public download returned 503/502; observed opening choices do not establish causal benefit.'
    },
    {
      name: 'Twin Houses · Annex 58', source: 'University of Strathclyde', href: 'https://pureportal.strath.ac.uk/en/datasets/twin-houses-empirical-dataset-experiment-1/',
      status: 'Access unavailable', statusClass: 'dataset-unavailable', stats: ['Full-scale homes', 'Minute + averages', 'Dynamic tests'],
      contribution: 'Thermal lag · model validation', tier: 'Tier 1', group: 'thermal',
      description: 'Twin-house measurements with weather boundaries, internal gains and controlled thermal-response experiments.',
      limitation: 'Supplementary archive returned 403; heat injection and mechanical operation differ from the prototype.'
    },
    {
      name: 'Dynamic double-skin façade profile', source: 'Zenodo · record 5808012', href: 'https://zenodo.org/records/5808012',
      status: 'Access unavailable', statusClass: 'dataset-unavailable', stats: ['Dynamic profile', 'Facade mock-up', '12.4 MB listed'],
      contribution: 'Component thermal/fluid response', tier: 'Tier 2', group: 'ventilation',
      description: 'The record describes controlled steady-state cases and a dynamic hot-summer-day profile.',
      limitation: 'The official dynamic CSV endpoint returned 504; local schema could not be checked.'
    }
  ];

  let rooms = [
    makeRoom('room-a', 'Room A · lower-mass wall', { length: 4.0, width: 3.0, height: 2.7, wallThickness: 0.12, density: 1600, conductivity: 0.70, specificHeat: 840, initialTemp: 27.5, openingPct: 25, openingArea: 0.12, internalGains: 130, solarAperture: 1.1, preset: 'lightweight' }),
    makeRoom('room-b', 'Room B · reference concrete', { length: 4.0, width: 3.0, height: 2.7, wallThickness: 0.20, density: 2200, conductivity: 1.75, specificHeat: 1000, initialTemp: 28.0, openingPct: 25, openingArea: 0.12, internalGains: 130, solarAperture: 1.1, preset: 'reference' }),
    makeRoom('room-c', 'Room C · larger opening', { length: 4.0, width: 3.0, height: 2.7, wallThickness: 0.20, density: 2200, conductivity: 1.75, specificHeat: 1000, initialTemp: 28.0, openingPct: 75, openingArea: 0.18, internalGains: 130, solarAperture: 1.1, preset: 'reference' })
  ];
  let nextRoomNumber = 4;
  let weather = { meanTemp: 31, dailySwing: 4, windSpeed: 2.5, solarPeak: 450 };
  let durationHours = 24;
  let results = [];
  let cursor = 0;
  let playback = null;
  let activeRoomId = 'room-b';
  let savedScenarios = [];
  let resultsAreCurrent = false;

  function makeRoom(id, name, config) { return { id, name, ...config }; }
  const $ = (selector, parent = document) => parent.querySelector(selector);
  const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const fmt = (n, digits = 1) => Number.isFinite(Number(n)) ? Number(n).toFixed(digits) : '—';
  const htmlEscape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const activeRoom = () => rooms.find(room => room.id === activeRoomId) || rooms[0];
  const activeResult = () => results.find(item => item.roomId === activeRoomId);
  const maxCursor = () => Math.max(0, (results[0]?.points.length || 1) - 1);
  const currentPoint = result => result?.points[Math.min(cursor, result.points.length - 1)] || null;
  const timeLabel = hour => `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.round((hour % 1) * 60)).padStart(2, '0')}`;

  function datasetCard(item, index) {
    return `<article class="dataset-card" data-groups="${item.group}" style="animation-delay:${index * 35}ms">
      <div class="dataset-card-top"><div><span class="dataset-source">${htmlEscape(item.source)}</span><h3 class="dataset-name">${htmlEscape(item.name)}</h3></div><span class="dataset-status ${item.statusClass}">${htmlEscape(item.status)}</span></div>
      <div class="dataset-stats">${item.stats.map(stat => `<span class="dataset-stat">${htmlEscape(stat)}</span>`).join('')}</div>
      <p class="dataset-description"><b>Why it matters:</b> ${htmlEscape(item.description)}</p>
      <p class="dataset-description"><b>Limit:</b> ${htmlEscape(item.limitation)}</p>
      <div class="dataset-card-bottom"><a class="dataset-role" href="${item.href}" target="_blank" rel="noreferrer">${htmlEscape(item.contribution)} ↗</a><span class="dataset-tier">${htmlEscape(item.tier)}</span></div>
    </article>`;
  }

  function renderDatasets(filter = 'all') {
    const grid = $('#datasetGrid');
    grid.innerHTML = DATASETS.map(datasetCard).join('');
    $$('.dataset-card', grid).forEach(card => {
      const groups = card.dataset.groups.split(',');
      card.hidden = filter !== 'all' && !groups.includes(filter);
    });
  }

  function miniField(label, unit, prop, value, min, max, step) {
    return `<label class="mini-field"><span>${label}<em>${unit}</em></span><input type="number" data-prop="${prop}" value="${value}" min="${min}" max="${max}" step="${step}" aria-label="${label}, ${unit}"></label>`;
  }

  function renderRoomCards() {
    const root = $('#roomConfigList');
    root.innerHTML = rooms.map((room, index) => {
      const preset = room.preset || 'custom';
      const color = COLORS[index % COLORS.length];
      return `<article class="room-config-card" data-room-id="${room.id}" style="--room-color:${color}">
        <div class="room-config-head"><input class="room-name-field" data-prop="name" type="text" maxlength="28" value="${htmlEscape(room.name)}" aria-label="Room name">
          <select class="room-preset" data-preset aria-label="${htmlEscape(room.name)} material preset">
            <option value="reference" ${preset === 'reference' ? 'selected' : ''}>NIST reference</option>
            <option value="lightweight" ${preset === 'lightweight' ? 'selected' : ''}>Lower mass</option>
            <option value="highMass" ${preset === 'highMass' ? 'selected' : ''}>Higher mass</option>
            <option value="custom" ${preset === 'custom' ? 'selected' : ''}>Custom</option>
          </select>
        </div>
        <h4>Room geometry</h4><div class="room-fields">${miniField('Length','m','length',room.length,2,12,0.1)}${miniField('Width','m','width',room.width,2,12,0.1)}${miniField('Height','m','height',room.height,2,5,0.1)}</div>
        <h4>Envelope · editable material scenario</h4><div class="room-fields">${miniField('Wall thickness','m','wallThickness',room.wallThickness,0.05,0.6,0.01)}${miniField('Density','kg/m³','density',room.density,300,3000,10)}${miniField('Conductivity','W/m·K','conductivity',room.conductivity,0.1,3.5,0.05)}${miniField('Specific heat','J/kg·K','specificHeat',room.specificHeat,300,1600,10)}${miniField('Start air temp','°C','initialTemp',room.initialTemp,10,45,0.1)}</div>
        <h4>Ventilation and gains</h4><div class="room-fields">${miniField('Opening','%','openingPct',room.openingPct,0,100,1)}${miniField('Free area at 100%','m²','openingArea',room.openingArea,0.01,0.8,0.01)}${miniField('Internal gains','W','internalGains',room.internalGains,0,2000,10)}${miniField('Solar aperture','m²','solarAperture',room.solarAperture,0,8,0.1)}</div>
        <div class="room-config-foot"><span>Shared weather · independent response</span><strong>Room ${String.fromCharCode(65 + index)}</strong>${rooms.length > 1 ? `<button class="remove-room" data-remove="${room.id}">Remove</button>` : ''}</div>
      </article>`;
    }).join('');
    renderActiveRoomSelect();
  }

  function renderActiveRoomSelect() {
    const select = $('#activeRoom');
    if (!select) return;
    if (!rooms.some(room => room.id === activeRoomId)) activeRoomId = rooms[0]?.id;
    select.innerHTML = rooms.map(room => `<option value="${room.id}" ${room.id === activeRoomId ? 'selected' : ''}>${htmlEscape(room.name)}</option>`).join('');
  }

  function readWeather() {
    weather = {
      meanTemp: numInput('weatherMean', 31), dailySwing: numInput('weatherSwing', 4),
      windSpeed: numInput('weatherWind', 2.5), solarPeak: numInput('weatherSolar', 450)
    };
    durationHours = Number($('#duration').value) || 24;
  }

  function numInput(id, fallback) {
    const input = document.getElementById(id);
    return input && Number.isFinite(Number(input.value)) ? Number(input.value) : fallback;
  }

  function calculate() {
    readWeather();
    return MDPSimulation.simulateScenario(rooms.map(room => ({ ...room })), { ...weather }, durationHours);
  }

  function clearPlayback() {
    if (playback) window.clearInterval(playback);
    playback = null;
    $('#pauseSimulation').disabled = true;
  }

  function setRunStatus(message) {
    $('#runStatus').textContent = message;
  }

  function markDirty() {
    resultsAreCurrent = false;
    $('#saveScenario').disabled = true;
    setRunStatus('Inputs changed · rerun to update the simulation.');
    $('#metric-temp-note').textContent = 'Previous run · inputs changed';
  }

  function startRun() {
    clearPlayback();
    results = calculate();
    cursor = 0;
    resultsAreCurrent = true;
    $('#saveScenario').disabled = true;
    setRunStatus('Simulation running · deterministic shared-weather scenario.');
    $('#pauseSimulation').disabled = false;
    renderAll();
    playback = window.setInterval(() => {
      cursor = Math.min(maxCursor(), cursor + Math.max(2, Math.ceil(maxCursor() / 72)));
      renderAll();
      if (cursor >= maxCursor()) finishRun();
    }, 70);
  }

  function finishRun() {
    clearPlayback();
    cursor = maxCursor();
    $('#saveScenario').disabled = false;
    setRunStatus('Simulation complete · identical inputs produce identical curves.');
    renderAll();
  }

  function pauseRun() {
    if (!playback) return;
    clearPlayback();
    setRunStatus(`Paused at ${timeLabel(currentPoint(activeResult())?.hour || 0)} · select Run to calculate again.`);
  }

  function resetRun() {
    clearPlayback();
    results = calculate();
    cursor = 0;
    resultsAreCurrent = true;
    $('#saveScenario').disabled = true;
    setRunStatus('Reset to initial conditions · press Run to play the scenario.');
    renderAll();
  }

  function createSvg(parent) {
    const svg = parent;
    svg.setAttribute('viewBox', '0 0 720 260');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.replaceChildren();
    return svg;
  }

  function svgNode(tag, attrs = {}, text = '') {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attrs).forEach(([key, value]) => element.setAttribute(key, String(value)));
    if (text) element.textContent = text;
    return element;
  }

  function drawChart(svg, series, options = {}) {
    createSvg(svg);
    const width = 720, height = 260;
    const margin = { left: 48, right: 15, top: 16, bottom: 31 };
    const plotWidth = width - margin.left - margin.right;
    const plotHeight = height - margin.top - margin.bottom;
    const pointsBySeries = series.map(item => item.points || []);
    const all = pointsBySeries.flat();
    if (!all.length || !all.some(point => Number.isFinite(point[options.key || 'airTemp']))) {
      svg.append(svgNode('text', { x: width / 2, y: height / 2, class: 'chart-empty' }, 'Run the simulation to see room response'));
      return;
    }
    const key = options.key || 'airTemp';
    const values = all.map(point => point[key]).filter(Number.isFinite);
    let low = options.fixedMin ?? Math.min(...values);
    let high = options.fixedMax ?? Math.max(...values);
    if (high - low < 0.8) { low -= 0.4; high += 0.4; }
    const pad = options.noPad ? 0 : (high - low) * 0.13;
    low -= pad; high += pad;
    const maxHour = options.duration || Math.max(1, ...all.map(point => point.hour || 0));
    const y = value => margin.top + (high - value) / (high - low) * plotHeight;
    const x = hour => margin.left + Math.max(0, Math.min(1, hour / maxHour)) * plotWidth;
    for (let i = 0; i <= 4; i += 1) {
      const value = low + (high - low) * i / 4;
      const yy = y(value);
      svg.append(svgNode('line', { x1: margin.left, y1: yy, x2: width - margin.right, y2: yy, class: 'grid-line' }));
      svg.append(svgNode('text', { x: margin.left - 8, y: yy + 3, class: 'axis-label y-label' }, options.key === 'ach' ? fmt(value, 1) : fmt(value, 1)));
    }
    [0, maxHour / 2, maxHour].forEach(hour => {
      const xx = x(hour);
      svg.append(svgNode('line', { x1: xx, y1: margin.top, x2: xx, y2: height - margin.bottom, class: 'grid-line' }));
      svg.append(svgNode('text', { x: xx, y: height - 8, class: 'axis-label', 'text-anchor': hour === 0 ? 'start' : hour === maxHour ? 'end' : 'middle' }, `${fmt(hour, 0)} h`));
    });
    series.forEach((item, seriesIndex) => {
      const visible = item.points || [];
      const path = visible.map((point, index) => `${index ? 'L' : 'M'}${x(point.hour).toFixed(2)},${y(point[key]).toFixed(2)}`).join(' ');
      if (!path) return;
      const line = svgNode('path', { d: path, class: `chart-line${item.thin ? ' thin' : ''}`, stroke: item.color || COLORS[seriesIndex % COLORS.length] });
      if (item.dash) line.setAttribute('stroke-dasharray', '5 5');
      svg.append(line);
    });
  }

  function visiblePoints(result) {
    return result ? result.points.slice(0, Math.max(1, cursor + 1)) : [];
  }

  function renderLegend(element, items) {
    element.innerHTML = items.map((item, index) => `<span><i style="background:${item.color || COLORS[index % COLORS.length]}"></i>${htmlEscape(item.label)}</span>`).join('');
  }

  function renderCharts() {
    const out = results[0]?.points || [];
    const shownOut = out.slice(0, Math.max(1, cursor + 1));
    const selected = activeResult();
    const selectedPoints = visiblePoints(selected);
    const outdoorSeries = { label: 'Outdoor', points: shownOut.map(point => ({ ...point, airTemp: point.outdoorTemp })), color: '#a8b7bb', dash: true };
    drawChart($('#overviewChart'), [
      { label: 'Room air', points: selectedPoints, color: COLORS[Math.max(0, results.findIndex(r => r.roomId === selected?.roomId)) % COLORS.length] },
      outdoorSeries
    ], { key: 'airTemp', duration: durationHours });
    $('#overview-chart-note').textContent = results.length ? 'Simulated output · shared weather' : 'Run the model to update this curve';

    const monitorSeries = [
      { label: 'Room air', points: selectedPoints, color: COLORS[Math.max(0, results.findIndex(r => r.roomId === selected?.roomId)) % COLORS.length] },
      { label: 'Wall mass', points: selectedPoints.map(point => ({ ...point, airTemp: point.massTemp })), color: '#b79a68' },
      outdoorSeries
    ];
    drawChart($('#monitorChart'), monitorSeries, { key: 'airTemp', duration: durationHours });

    const roomSeries = results.map((result, index) => ({ label: result.roomName, points: visiblePoints(result), color: COLORS[index % COLORS.length] }));
    drawChart($('#temperatureChart'), [...roomSeries, outdoorSeries], { key: 'airTemp', duration: durationHours });
    renderLegend($('#temperatureLegend'), [...roomSeries, { label: 'Outdoor', color: '#a8b7bb' }]);
    const achSeries = results.map((result, index) => ({ label: result.roomName, points: visiblePoints(result), color: COLORS[index % COLORS.length] }));
    drawChart($('#achChart'), achSeries, { key: 'ach', duration: durationHours, fixedMin: 0, noPad: true });
    renderLegend($('#achLegend'), achSeries);
  }

  function renderDiagram(room, point) {
    const opening = fmt(room.openingPct, 0);
    const temp = fmt(point?.airTemp ?? room.initialTemp, 1);
    const wall = fmt(point?.massTemp ?? room.initialTemp, 1);
    const openingHeight = 17 + clamp(Number(room.openingPct), 0, 100) * 0.28;
    const arrows = room.openingPct > 0 ? '<path d="M358 113h66" class="diagram-flow"/><path d="m419 107 9 6-9 6" class="diagram-arrow"/><path d="M427 143h-69" class="diagram-flow"/><path d="m366 137-9 6 9 6" class="diagram-arrow"/>' : '';
    $('#roomDiagram').innerHTML = `<svg viewBox="0 0 560 252" role="img" aria-label="Conceptual simulated room with air and wall thermal nodes">
      <text x="24" y="24" class="diagram-label">CONCEPTUAL MODEL · ${htmlEscape(room.name.toUpperCase())}</text>
      <rect x="100" y="57" width="285" height="151" rx="4" class="diagram-room"/>
      <rect x="92" y="54" width="12" height="158" rx="2" class="diagram-wall"/><rect x="100" y="204" width="293" height="10" rx="2" class="diagram-wall"/>
      <rect x="377" y="112" width="14" height="${openingHeight}" rx="2" class="diagram-vent"/>
      ${arrows}
      <circle cx="228" cy="126" r="26" class="diagram-node"/><text x="228" y="123" text-anchor="middle" class="diagram-value">${temp}°</text><text x="228" y="138" text-anchor="middle" class="diagram-label">AIR</text>
      <rect x="116" y="85" width="70" height="36" rx="8" class="diagram-node"/><text x="151" y="101" text-anchor="middle" class="diagram-value">${wall}°</text><text x="151" y="113" text-anchor="middle" class="diagram-label">WALL MASS</text>
      <text x="409" y="99" class="diagram-label">OPENING</text><text x="409" y="111" class="diagram-value">${opening}%</text>
      <text x="25" y="236" class="diagram-label">Air node</text><circle cx="16" cy="233" r="4" class="diagram-node"/><text x="130" y="236" class="diagram-label">Envelope mass node</text><rect x="118" y="228" width="7" height="10" rx="2" class="diagram-node"/>
      <text x="399" y="236" class="diagram-label">No room-temperature field</text>
    </svg>`;
  }

  function renderMonitor() {
    const room = activeRoom();
    const result = activeResult();
    const point = currentPoint(result);
    if (!room || !result) return;
    const weatherPoint = MDPSimulation.weatherAt(point?.hour || 0, weather);
    $('#monitor-room-title').textContent = room.name;
    $('#monitor-temp').textContent = `${fmt(point?.airTemp ?? room.initialTemp)}°C`;
    $('#monitor-rh').textContent = `${fmt(numInput('weatherRH', 55), 0)}%`;
    $('#monitor-outdoor').textContent = `${fmt(point?.outdoorTemp ?? weatherPoint.outdoorTemp)}°C`;
    $('#monitor-wind').textContent = `${fmt(weather.windSpeed)} m/s · shared assumed weather`;
    $('#monitor-opening').textContent = `${fmt(room.openingPct, 0)}% · simulated input`;
    $('#monitor-flow').textContent = `${fmt(point?.airflowM3s * 1000, 1)} L/s · estimated`;
    $('#monitor-wall').textContent = `${fmt(point?.massTemp ?? room.initialTemp)}°C · simulated`;
    $('#metric-temp').textContent = fmt(point?.airTemp ?? room.initialTemp);
    $('#metric-rh').textContent = fmt(numInput('weatherRH', 55), 0);
    $('#metric-outdoor').textContent = fmt(point?.outdoorTemp ?? weatherPoint.outdoorTemp);
    $('#metric-ach').textContent = fmt(point?.ach ?? 0, 2);
    $('#metric-temp-note').textContent = resultsAreCurrent ? `Simulated ${timeLabel(point?.hour || 0)} · ${room.name}` : 'Previous run · inputs changed';
    $('#metric-weather-note').textContent = resultsAreCurrent ? `${fmt(weather.windSpeed)} m/s wind · shared scenario` : 'Previous run · weather edited';
    $('#metric-vent-note').textContent = `${fmt(room.openingPct, 0)}% opening · estimated flow`;
    $('#monitor-progress').textContent = `${timeLabel(point?.hour || 0)} / ${durationHours} h`;
    renderDiagram(room, point);
    const progress = maxCursor() ? cursor / maxCursor() * 100 : 0;
    $('#simProgress').style.width = `${progress}%`;
    $('#simClock').textContent = timeLabel(point?.hour || 0);
    $('#simDurationLabel').textContent = `${durationHours} h`;
  }

  function renderScenarios() {
    const root = $('#scenarioCompare');
    const currentComplete = resultsAreCurrent && cursor >= maxCursor() && results.length;
    const groups = [...savedScenarios];
    if (currentComplete) {
      groups.push({ name: 'Current run', rooms: results.map(result => ({ name: result.roomName, temp: result.points.at(-1).airTemp, color: COLORS[results.indexOf(result) % COLORS.length] })) });
    }
    if (!groups.length) {
      root.innerHTML = '<p class="empty-state">Complete a run, then save it to compare end temperatures.</p>';
      return;
    }
    const minTemp = Math.min(...groups.flatMap(group => group.rooms.map(room => room.temp)));
    const maxTemp = Math.max(...groups.flatMap(group => group.rooms.map(room => room.temp)));
    const span = Math.max(1, maxTemp - minTemp);
    root.innerHTML = groups.map(group => `<div class="scenario-block"><div class="scenario-title">${htmlEscape(group.name)}</div>${group.rooms.map((room, index) => {
      const width = clamp(20 + (room.temp - minTemp) / span * 80, 10, 100);
      const color = room.color || COLORS[index % COLORS.length];
      return `<div class="compare-row"><span class="compare-room">${htmlEscape(room.name)}</span><div class="compare-bar"><i style="width:${width}%;background:${color}"></i></div><span class="compare-value">${fmt(room.temp)}°C</span></div>`;
    }).join('')}</div>`).join('');
  }

  function renderAll() {
    renderMonitor();
    renderCharts();
    renderScenarios();
  }

  function roomInputChanged(event) {
    const card = event.target.closest('.room-config-card');
    if (!card) return;
    const room = rooms.find(item => item.id === card.dataset.roomId);
    if (!room) return;
    const prop = event.target.dataset.prop;
    if (prop === 'name') {
      room.name = event.target.value.trim() || `Room ${rooms.indexOf(room) + 1}`;
      renderActiveRoomSelect();
    } else if (prop) {
      const value = Number(event.target.value);
      const min = Number(event.target.min), max = Number(event.target.max);
      if (!Number.isFinite(value) || value < min || value > max) return;
      room[prop] = value;
      if (['density', 'conductivity', 'specificHeat'].includes(prop)) room.preset = 'custom';
      const preset = card.querySelector('[data-preset]');
      if (preset) preset.value = room.preset || 'custom';
    }
    markDirty();
    renderMonitor();
  }

  function applyPreset(event) {
    if (!event.target.matches('[data-preset]')) return;
    const card = event.target.closest('.room-config-card');
    const room = rooms.find(item => item.id === card.dataset.roomId);
    if (!room) return;
    room.preset = event.target.value;
    const values = PRESETS[room.preset];
    if (values && room.preset !== 'custom') {
      room.density = values.density;
      room.conductivity = values.conductivity;
      room.specificHeat = values.specificHeat;
      card.querySelector('[data-prop="density"]').value = room.density;
      card.querySelector('[data-prop="conductivity"]').value = room.conductivity;
      card.querySelector('[data-prop="specificHeat"]').value = room.specificHeat;
    }
    markDirty();
  }

  function addRoom() {
    if (rooms.length >= 6) return;
    const roomNum = nextRoomNumber++;
    const newRoom = makeRoom(`room-${roomNum}`, `Room ${String.fromCharCode(64 + roomNum)} · custom`, {
      length: 4, width: 3, height: 2.7, wallThickness: 0.2, density: 2200, conductivity: 1.75, specificHeat: 1000,
      initialTemp: 28, openingPct: 35, openingArea: 0.12, internalGains: 130, solarAperture: 1.1, preset: 'reference'
    });
    rooms.push(newRoom);
    activeRoomId = newRoom.id;
    renderRoomCards();
    markDirty();
    results = calculate();
    cursor = 0;
    renderMonitor();
  }

  function removeRoom(id) {
    if (rooms.length <= 1) return;
    rooms = rooms.filter(room => room.id !== id);
    if (!rooms.some(room => room.id === activeRoomId)) activeRoomId = rooms[0].id;
    renderRoomCards();
    markDirty();
    results = calculate();
    cursor = 0;
    renderAll();
  }

  function saveScenario() {
    if (!resultsAreCurrent || cursor < maxCursor() || !results.length) return;
    const label = $('#scenarioName').value.trim() || `Scenario ${savedScenarios.length + 1}`;
    savedScenarios.push({
      name: label,
      rooms: results.map((result, index) => ({ name: result.roomName, temp: result.points.at(-1).airTemp, color: COLORS[index % COLORS.length] }))
    });
    $('#scenarioName').value = `Scenario ${savedScenarios.length + 1}`;
    renderScenarios();
  }

  function calculateSensitivity() {
    const room = activeRoom();
    if (!room) return;
    readWeather();
    const variants = [
      { label: 'Conductivity +20%', change: target => { target.conductivity *= 1.2; } },
      { label: 'Wall thickness +20%', change: target => { target.wallThickness *= 1.2; } },
      { label: 'Opening area +20%', change: target => { target.openingArea *= 1.2; } },
      { label: 'Conductivity −20%', change: target => { target.conductivity *= 0.8; } },
      { label: 'Wall thickness −20%', change: target => { target.wallThickness *= 0.8; } },
      { label: 'Opening area −20%', change: target => { target.openingArea *= 0.8; } }
    ];
    const base = resultsAreCurrent && results.length ? results : calculate();
    const baseResult = base.find(item => item.roomId === room.id);
    const baseTemp = baseResult?.points.at(-1).airTemp ?? room.initialTemp;
    const values = variants.map(variant => {
      const changed = rooms.map(item => {
        const copy = { ...item };
        if (copy.id === room.id) variant.change(copy);
        return copy;
      });
      const result = MDPSimulation.simulateScenario(changed, weather, durationHours).find(item => item.roomId === room.id);
      const temp = result.points.at(-1).airTemp;
      return { label: variant.label, temp, difference: temp - baseTemp };
    });
    const maxDiff = Math.max(0.2, ...values.map(item => Math.abs(item.difference)));
    $('#sensitivityResults').innerHTML = values.map(item => `<div class="sensitivity-row"><span>${htmlEscape(item.label)}</span><div class="sensitivity-track"><i style="width:${Math.max(5, Math.abs(item.difference) / maxDiff * 100)}%;background:${item.difference > 0 ? '#c78b70' : '#77a397'}"></i></div><b>${item.difference > 0 ? '+' : ''}${fmt(item.difference)}°C</b></div>`).join('');
  }

  function bindEvents() {
    $('#roomConfigList').addEventListener('change', roomInputChanged);
    $('#roomConfigList').addEventListener('input', event => {
      if (event.target.dataset.prop === 'name') roomInputChanged(event);
    });
    $('#roomConfigList').addEventListener('change', applyPreset);
    $('#roomConfigList').addEventListener('click', event => {
      const remove = event.target.closest('[data-remove]');
      if (remove) removeRoom(remove.dataset.remove);
    });
    $('#activeRoom').addEventListener('change', event => {
      activeRoomId = event.target.value;
      renderAll();
    });
    $('#addRoom').addEventListener('click', addRoom);
    ['weatherMean', 'weatherSwing', 'weatherWind', 'weatherSolar', 'weatherRH', 'duration'].forEach(id => {
      document.getElementById(id).addEventListener('change', () => {
        readWeather();
        markDirty();
        renderMonitor();
      });
    });
    $('#runSimulation').addEventListener('click', startRun);
    $('#pauseSimulation').addEventListener('click', pauseRun);
    $('#resetSimulation').addEventListener('click', resetRun);
    $('#saveScenario').addEventListener('click', saveScenario);
    $('#clearComparisons').addEventListener('click', () => { savedScenarios = []; renderScenarios(); });
    $('#runSensitivity').addEventListener('click', calculateSensitivity);
    $$('.filter-tab').forEach(button => button.addEventListener('click', () => {
      $$('.filter-tab').forEach(tab => tab.classList.toggle('active', tab === button));
      renderDatasets(button.dataset.filter);
    }));
    const sections = $$('main > section[id]');
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) $$('[data-nav]').forEach(link => link.classList.toggle('active', link.getAttribute('href') === `#${entry.target.id}`));
        });
      }, { rootMargin: '-20% 0px -65% 0px' });
      sections.forEach(section => observer.observe(section));
    }
  }

  function init() {
    renderDatasets();
    renderRoomCards();
    bindEvents();
    results = calculate();
    cursor = maxCursor();
    resultsAreCurrent = true;
    setRunStatus('Example preview loaded · inputs are illustrative; no live feed.');
    $('#saveScenario').disabled = false;
    renderAll();
    window.MDPDashboardAPI = Object.freeze({
      getScenarioSnapshot() {
        return {
          source: 'deterministic_simulation_inputs',
          results_current: resultsAreCurrent,
          rooms: rooms.map(room => ({ ...room })),
          weather: {
            meanTemp: numInput('weatherMean', 31), dailySwing: numInput('weatherSwing', 4),
            windSpeed: numInput('weatherWind', 2.5), solarPeak: numInput('weatherSolar', 450)
          },
          durationHours: Number($('#duration').value) || 24
        };
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init, { once: true });
})();
