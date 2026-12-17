(function startDashboard() {
  'use strict';

  const COLORS = ['#557789', '#ae5d39', '#606d43', '#8c5a66', '#936e26', '#356f68'];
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


  function miniField(label, unit, prop, value, min, max, step) {
    return `<label class="mini-field"><span>${label}<em>${unit}</em></span><input type="number" required data-prop="${prop}" value="${value}" min="${min}" max="${max}" step="${step}" aria-label="${label}, ${unit}"></label>`;
  }

  function renderRoomCards() {
    const root = $('#roomConfigList');
    root.innerHTML = [activeRoom()].map(room => { const index = rooms.indexOf(room);
      const preset = room.preset || 'custom';
      const color = COLORS[index % COLORS.length];
      return `<article class="room-config-card" data-room-id="${room.id}" style="--room-color:${color}">
        <div class="room-config-head"><input class="room-name-field" data-prop="name" type="text" maxlength="50" value="${htmlEscape(room.name)}" aria-label="Room name">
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
        <div class="room-config-foot"><span>Shared weather · independent response</span><label>Display in <select id="placement"></select></label>${rooms.length > 1 ? `<button type="button" class="remove-room link" data-remove="${room.id}">Remove</button>` : ''}</div>
      </article>`;
    }).join('');
    renderActiveRoomSelect();
    const where = $('#placement');
    where.add(new Option('Lab only',''));
    for (const [key,name] of Object.entries(spaces)) if (key !== 'hall') where.add(new Option(name,key));
    where.value = zoneOf(activeRoomId);
    $('#addRoom').disabled = rooms.length >= 6;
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

  // Presentation guard only. Even if all solar and internal gains heated
  // the air with no losses, the temperature could not exceed this bound.
  function diverged(result, room) {
    const hottest = Math.max(room.initialTemp, weather.meanTemp + weather.dailySwing);
    const energy = (room.internalGains + weather.solarPeak * room.solarAperture * .5) * durationHours * 3600;
    const ceiling = hottest + energy / result.parameters.airCapacity;
    return result.points.some(pt => [pt.airTemp, pt.massTemp].some(t =>
      !Number.isFinite(t) || t <= -273.15 || t > ceiling + 1e-6));
  }

  function calculate() {
    readWeather();
    return MDPSimulation.simulateScenario(rooms.map(room => ({ ...room })), { ...weather }, durationHours);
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
    recalculate();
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
    recalculate();
  }

  function addRoom() {
    if (rooms.length >= 6) return;
    const roomNum = nextRoomNumber++;
    const newRoom = makeRoom(`room-${roomNum}`, `Room ${roomNum} · custom`, {
      length: 4, width: 3, height: 2.7, wallThickness: 0.2, density: 2200, conductivity: 1.75, specificHeat: 1000,
      initialTemp: 28, openingPct: 35, openingArea: 0.12, internalGains: 130, solarAperture: 1.1, preset: 'reference'
    });
    rooms.push(newRoom);
    const vacant = Object.keys(bindings).find(key => !bindings[key]);
    if (vacant) bindings[vacant] = newRoom.id;
    activeRoomId = newRoom.id;
    zone = zoneOf(activeRoomId);
    renderRoomCards();
    recalculate();
  }

  function removeRoom(id) {
    if (rooms.length <= 1) return;
    if (zoneOf(id)) bindings[zoneOf(id)] = null;
    rooms = rooms.filter(room => room.id !== id);
    if (!rooms.some(room => room.id === activeRoomId)) activeRoomId = rooms[0].id;
    zone = zoneOf(activeRoomId);
    renderRoomCards();
    recalculate();
  }


  function saveScenario() {
    if (!completed || !results.length || results.some(r=>r.invalid)) return;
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

    const variants = [
      { label: 'Conductivity +20%', change: target => { target.conductivity *= 1.2; } },
      { label: 'Wall thickness +20%', change: target => { target.wallThickness *= 1.2; } },
      { label: 'Opening area +20%', change: target => { target.openingArea *= 1.2; } },
      { label: 'Conductivity −20%', change: target => { target.conductivity *= 0.8; } },
      { label: 'Wall thickness −20%', change: target => { target.wallThickness *= 0.8; } },
      { label: 'Opening area −20%', change: target => { target.openingArea *= 0.8; } }
    ];
    const base = results;
    const baseResult = base.find(item => item.roomId === room.id);
    const baseTemp = baseResult?.points.at(-1).airTemp ?? room.initialTemp;
    const values = variants.map(variant => {
      const changed = rooms.map(item => {
        const copy = { ...item };
        if (copy.id === room.id) variant.change(copy);
        return copy;
      });
      const result = MDPSimulation.simulateScenario(changed, weather, durationHours).find(item => item.roomId === room.id);
      if (diverged(result,changed.find(r=>r.id===room.id))) return {label:variant.label,difference:null};
      const temp = result.points.at(-1).airTemp;
      return { label: variant.label, temp, difference: temp - baseTemp };
    });
    const maxDiff = Math.max(0.2, ...values.map(item => Math.abs(item.difference)));
    $('#sensitivityResults').innerHTML = values.map(item => item.difference===null ? `<div class="sensitivity-row"><span>${item.label}</span>Unstable</div>` : `<div class="sensitivity-row"><span>${htmlEscape(item.label)}</span><div class="sensitivity-track"><i style="width:${Math.abs(item.difference) / maxDiff * 100}%;background:${item.difference > 0 ? '#b66d4c' : '#607e91'}"></i></div><b>${item.difference > 0 ? '+' : ''}${fmt(item.difference,3)}°C</b></div>`).join('');
  }


  // Spatial bindings are presentation metadata. Scenario IDs, not names or
  // indices, keep a room attached to its simulation through edits/removals.
  const {spaces} = MDPArchitecture;
  const bindings = {living:'room-b', kitchen:'room-c', bedroom:'room-a'};
  const zoneOf = id => Object.keys(bindings).find(key => bindings[key] === id) || '';
  let zone = 'living';
  let layer = 'architecture';
  let completed = true;
  let inspecting = false;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const charts = {};
  const nodes = {};
  const write = (id, value) => {
    const el = document.getElementById(id);
    if (el.textContent !== String(value)) el.textContent = value;
  };

  function renderDatasets() {
    $('#datasetGrid').innerHTML = DATASETS.map(item => `<details class="dataset-card" data-group="${item.group}">
      <summary><span><small>${item.source}</small>${item.name}</span>
      <span>${item.stats.join(' · ')}</span><span class="${item.statusClass}">${item.status}</span></summary>
      <p>${item.description}</p><p>${item.limitation}</p>
      <p>${item.tier} · <a href="${item.href}" target="_blank" rel="noreferrer">${item.contribution} ↗</a></p>
      </details>`).join('');
    $$('.filter-tab').forEach(tab => tab.onclick = () => {
      $$('.filter-tab').forEach(item => item.setAttribute('aria-pressed',item===tab));
      $$('.dataset-card').forEach(item => item.hidden = tab.dataset.filter!=='all' && tab.dataset.filter!==item.dataset.group);
    });
  }

  function plot() {
    const selected = activeResult();
    const series = (label, result, field, color, dash=false) => ({
      label, data:result.points.map(p=>p[field]), color, dash
    });
    const air = series('Indoor',selected,'airTemp','#ad5d38');
    const mass = series('Envelope',selected,'massTemp','#667146');
    const outdoor = series('Outdoor',selected,'outdoorTemp','#52758d',true);
    charts.overview.set(selected.invalid ? [] : [air,outdoor],cursor);
    charts.monitor.set(selected.invalid ? [] : [air,mass,outdoor],cursor);
    const set = field => results.flatMap((r,i)=>r.invalid ? [] : [series(r.roomName,r,field,COLORS[i])]);
    charts.temperature.set([...set('airTemp'),outdoor],cursor);
    charts.ach.set(set('ach'),cursor);
  }

  function renderScenarios() {
    const groups = [...savedScenarios];
    const canSave = completed && !results.some(r=>r.invalid);
    if (canSave) groups.push({name:'Current run',rooms:results.map(r=>({name:r.roomName,temp:r.points.at(-1).airTemp}))});
    $('#saveScenario').disabled = !canSave;
    $('#clearComparisons').disabled = !savedScenarios.length;
    $('#scenarioCompare').innerHTML = groups.map(g =>
      `<h4>${htmlEscape(g.name)}</h4>${g.rooms.map((room,i)=>
        `<div class="compare-row"><i style="background:${room.color||COLORS[i]}"></i>${htmlEscape(room.name)}<b>${fmt(room.temp,2)} °C</b></div>`).join('')}`
    ).join('') || (results.some(r=>r.invalid) ? '<p>Resolve unstable rooms before saving.</p>' : '<p>Finish playback or move to the end of the period to save this run.</p>');
  }

  function appliances() {
    const snapshot = window.MDPApartmentTwin?.getSnapshot();
    if (!snapshot) return;
    const devices = snapshot.appliances.filter(a=>a.room === spaces[zone]);
    $('.devices').hidden = !devices.length;
    $$('#appliance-controls button').forEach(el => el.hidden = el.dataset.location !== spaces[zone]);
    write('roomLoad',devices.reduce((n,a)=>n+(a.on?a.watts:0),0)+' W');
  }

  const legend = {
    architecture:'<span><i class="dot"></i>Simulated probe</span><span><i class="dash"></i>Illustrative airflow</span><span><i></i>Offline sensor</span>',
    temperature:'<span>Room air · 24 °C<i class="scale"></i>36 °C</span>Simulated, uniform per room',
    airflow:'<span><i class="dash"></i>Opening flow · L/s</span>Illustrative paths · no direction or CFD',
    sensors:'<span><i class="dot"></i>Simulated air</span><span><i></i>Offline sensor</span><a href="#systems">ESP32 readings ↗</a>'
  };

  function setLayer(name) {
    layer = name;
    $('#stage').dataset.layer = layer;
    $$('button[data-layer]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.layer===layer));
    $('#layerLegend').innerHTML = legend[layer];
    const sensor = MDPSensorAdapter.getSnapshot();
    if (sensor.motion!=null) $('#layerLegend i:not(.dot,.dash,.scale)')?.parentElement.remove();
    renderFrame();
  }

  function pulse(el) {
    if (!motion.matches) el.querySelector('.echo').animate(
      [{transform:'scale(.7)',opacity:1},{transform:'scale(1.9)',opacity:0}],{duration:660});
  }

  function renderProbe() {
    const hall = zone==='hall';
    const info = $('#probeInfo');
    info.hidden = !hall && !inspecting && layer!=='sensors' && !!bindings[zone];
    if (!zone) { info.hidden=true;return }
    if (!hall && bindings[zone] && activeResult().invalid) { info.hidden=true;return }
    if (info.hidden) return;
    const sensor = MDPSensorAdapter.getSnapshot();
    const point = currentPoint(activeResult());
    const title = hall ? 'MPU6050 · Hall' : (spaces[zone]||'Lab')+' · air node';
    const copy = hall ? ('Motion · '+(sensor.motion==null?'Unavailable':$('#sensor-panel-motion').textContent)+
      '. The hall marker is schematic. The backend does not supply a physical location.') :
      !bindings[zone] ? 'No thermal scenario assigned. Choose a room in the simulation lab to set its display location.' :
      'Simulated at '+timeLabel(point.hour)+' · '+fmt(point.airTemp)+' °C. This point represents the whole room. The ESP32 supplies no temperature.';
    const message = title+' '+copy;
    if (info.textContent!==message) {
      const b = document.createElement('b');
      b.textContent=title;
      info.replaceChildren(b,' '+copy);
    }
  }

  function tint(value) {
    const t=clamp((value-24)/6,0,2);
    const a=t<1?[135,170,186]:[239,224,191], b=t<1?[239,224,191]:[197,117,78];
    return 'rgb('+a.map((c,i)=>Math.round(c+(b[i]-c)*(t<1?t:t-1))).join(',')+')';
  }
  function renderScene() {
    for (const [name,node] of Object.entries(nodes)) {
      const selected = name===zone;
      const result = results.find(r=>r.roomId===bindings[name]);
      const point = result?.invalid ? null : currentPoint(result);
      const hall = name==='hall';
      const hasMotion = hall && MDPSensorAdapter.getSnapshot().motion!=null;
      let label = hall ? (hasMotion?'Motion data':'Sensor offline') : result?.invalid ? 'Unstable' : 'Unassigned';
      if (node.flow) {
        const rate = (point?.openingFlowM3s||0)*1000;
        const intensity = clamp(Math.sqrt(rate/100),0,1);
        node.flow.style.setProperty('--strength',rate>0 ? .45+.5*intensity : 0);
        node.flow.style.setProperty('--speed', (4.5-intensity*3).toFixed(2)+'s');
        node.flow.classList.toggle('closed',rate===0);
        node.sash.style.transform='scaleY('+(1-(currentPoint(result)?.ventPct||0)/100)+')';
        node.heat.style.fill=point?tint(point.airTemp):'transparent';
      }
      if (point) {
        label=layer==='airflow' ? fmt(point.openingFlowM3s*1000)+' L/s' :
          layer==='sensors'?'Air · '+fmt(point.airTemp)+' °C':fmt(point.airTemp)+' °C';
      }
      if(node.value.textContent!==label) node.value.textContent=label;
      node.button.setAttribute('aria-pressed',selected);
      node.probe.setAttribute('aria-label',spaces[name]+(hall?', motion sensor, ':', simulation probe, ')+label);
      node.probe.classList.toggle('offline',hall?!hasMotion:!point);
      for (const el of [node.floor,node.probe,node.leader]) el.classList.toggle('selected',selected);
    }
  }
  let tween=0;
  function animateTemperature(to) {
    cancelAnimationFrame(tween);
    const from=parseFloat($('#metric-temp').textContent);
    if (motion.matches || playback || !Number.isFinite(from) || Math.abs(from-to)<.1) {
      write('metric-temp',fmt(to));
      return;
    }
    const start=performance.now();
    const step=now=>{
      const progress=clamp((now-start)/240,0,1);
      write('metric-temp',fmt(from+(to-from)*(1-(1-progress)**3)));
      if(progress<1)tween=requestAnimationFrame(step);
    };
    tween=requestAnimationFrame(step);
  }
  function renderFrame() {
    const pt=currentPoint(activeResult());
    const time=timeLabel(pt.hour);
    write('simClock',time);
    $('#time').value=cursor;
    $('#time').setAttribute('aria-valuetext',time+' of '+durationHours+' hours');
    $('#time').style.setProperty('--pct',cursor/maxCursor()*100+'%');
    write('monitor-progress',time+' / '+durationHours+' h');
    write('metric-outdoor',fmt(pt.outdoorTemp));
    write('wind',fmt(weather.windSpeed)+' m/s');
    $('#daylight').setAttribute('href',pt.solar>.01?'#sun':'#moon');
    $('.sunlight').style.opacity=clamp(pt.solar/1100,0,.48);
    if (activeResult().invalid) {
      cancelAnimationFrame(tween);
      for (const id of ['metric-temp','monitor-wall','monitor-flow','metric-ach','monitor-temp','mass','total','boundary']) write(id,'—');
      write('monitor-opening',fmt(pt.ventPct,0)+'% · unavailable');
    } else {
      animateTemperature(pt.airTemp);
      write('monitor-wall',fmt(pt.massTemp));
      write('monitor-flow',fmt(pt.airflowM3s*1000)+' L/s');
      write('metric-ach',fmt(pt.ach,2)+' h⁻¹');
      write('monitor-temp',fmt(pt.airTemp)+' °C');
      write('mass',fmt(pt.massTemp)+' °C');
      write('monitor-opening',fmt(pt.ventPct,0)+'% · '+fmt(pt.openingFlowM3s*1000)+' L/s');
      write('total',fmt(pt.airflowM3s*1000)+' L/s · '+fmt(pt.ach,2)+' h⁻¹');
      write('boundary',fmt(pt.deltaPressurePa,2)+' Pa · '+fmt(pt.solar,0)+' W/m²');
    }
    write('ventValue',fmt(pt.ventPct,0)+'%');
    $('#vent').value=pt.ventPct;
    $('#vent').style.setProperty('--pct',pt.ventPct+'%');
    write('monitor-outdoor',fmt(pt.outdoorTemp)+' °C');
    write('monitor-rh',$('#weatherRH').value+'%');
    renderScene();
    renderProbe();
    MDPCharts.move(cursor);
  }
  function refresh() {
    $('#zone').value=zone;
    write('binding',zone==='hall'?'Physical telemetry · '+$('#sensor-backend-status').textContent:
      !zone || bindings[zone] ? activeRoom().name : 'No thermal scenario');
    $('#thermal').hidden=!!zone && !bindings[zone];
    $('#ventProblem').hidden=!activeResult().invalid;
    $('#runSensitivity').disabled=activeResult().invalid;
    write('monitor-room-title',activeRoom().name);
    write('sensitivityRoom',activeRoom().name+' · change in final air temperature when one parameter varies.');
    $('#sensitivityResults').replaceChildren();
    appliances();
    plot();
    renderFrame();
    renderScenarios();
  }
  function choose(key,probe=false) {
    zone=key;
    inspecting=probe;
    if (bindings[key]) {
      activeRoomId=bindings[key];
      renderRoomCards();
    }
    if (probe && !nodes[key].probe.classList.contains('offline') && key!=='hall') pulse(nodes[key].probe);
    if (probe) expand(false);
    refresh();
    if (!motion.matches) $('#inspectBody').animate([{opacity:.45,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:250});
  }

  function stop() {
    clearInterval(playback);
    playback=null;
    $('#runSimulation').hidden=false;
    $('#pauseSimulation').hidden=true;
    write('playLab','Run simulation');
    write('runStatus','Paused at '+$('#simClock').textContent);
  }
  function recalculate() {
    stop();
    results=calculate();
    results.forEach((r,i)=>r.invalid=diverged(r,rooms[i]));
    const failed=results.filter(r=>r.invalid).map(r=>r.roomName);
    $('#runWarning').hidden=!failed.length;
    write('runWarning',failed.length ? 'Unstable simulation for '+failed.join(', ')+'. Outputs withheld. Try a smaller vent area or lower wind speed.' : '');
    cursor=Math.min(maxCursor(),cursor);
    completed=cursor===maxCursor();
    $('#time').max=maxCursor();
    $('#ticks').innerHTML=Array.from({length:7},(_,i)=>`<span style="left:${i/6*100}%">${timeLabel(durationHours*i/6)}</span>`).join('');
    refresh();
  }
  function seek(index) {
    stop();
    cursor=clamp(index,0,maxCursor());
    if(cursor===maxCursor()) completed=true;
    renderFrame();
    renderScenarios();
  }
  function start() {
    if (!$('#inputs').reportValidity()) return;
    if (cursor>=maxCursor()) cursor=0;
    completed=false;
    $('#runSimulation').hidden=true;
    $('#pauseSimulation').hidden=false;
    write('playLab','Pause');
    write('runStatus','Playing simulation');
    renderScenarios();
    playback=setInterval(()=>{
      cursor=Math.min(maxCursor(),cursor+(durationHours===48?2:1));
      renderFrame();
      if (cursor%12===0) for (const name of Object.keys(bindings)) if(!nodes[name].probe.classList.contains('offline'))pulse(nodes[name].probe);
      if(cursor===maxCursor()) {
        stop();
        completed=true;
        write('runStatus','Simulation complete');
        renderScenarios();
      }
    },60);
  }

  function expand(on) {
    $('.workspace').classList.toggle('expanded',on);
    $('#expand').setAttribute('aria-pressed',on);
    $('#expand').setAttribute('aria-label',on?'Restore room inspector':'Expand drawing');
    $('#expand').title=$('#expand').getAttribute('aria-label');
  }

  function bindDrawing() {
    const stage=$('#stage'), drawing=$('.drawing');
    let scale=1, dx=0, dy=0, drag=null, moved=false;
    function zoom(next) {
      scale=clamp(next,1,2.5);
      const xLimit=drawing.offsetWidth*(scale-1)/2, yLimit=drawing.offsetHeight*(scale-1)/2;
      dx=clamp(dx,-xLimit,xLimit);
      dy=clamp(dy,-yLimit,yLimit);
      stage.classList.toggle('magnified',scale>1);
      drawing.style.setProperty('--zoom',scale);
      drawing.style.setProperty('--dx',dx+'px');
      drawing.style.setProperty('--dy',dy+'px');
      write('zoomReset',Math.round(scale*100)+'%');
      $('#minus').disabled=scale<=1;
      $('#plus').disabled=scale>=2.5;
    }
    $('#plus').onclick=()=>zoom(scale+.25);
    $('#minus').onclick=()=>zoom(scale-.25);
    $('#zoomReset').onclick=()=>zoom(1);
    $('#expand').onclick=()=>{expand(!$('.workspace').classList.contains('expanded'));zoom(1)};
    document.addEventListener('keydown',event=>{if(event.key==='Escape'){expand(false);zoom(1)}});
    new ResizeObserver(()=>zoom(scale)).observe(stage);
    stage.onpointerdown=e=>{
      moved=false;
      if (scale>1) drag={x:e.clientX,y:e.clientY,dx,dy};
    };
    stage.onpointermove=e=>{
      if(!drag || Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return;
      moved=true;
      stage.setPointerCapture(e.pointerId);
      stage.classList.add('dragging');
      dx=drag.dx+e.clientX-drag.x;dy=drag.dy+e.clientY-drag.y;
      zoom(scale);
    };
    stage.onpointerup=stage.onpointercancel=()=>{drag=null;stage.classList.remove('dragging')};
    stage.addEventListener('click',e=>{
      if (moved && e.detail) {e.stopPropagation();return}
      const probe=e.target.closest('[data-probe]');
      const target=e.target.closest('[data-room],[data-space]');
      if (probe) choose(probe.dataset.probe,true);
      else if (target) choose(target.dataset.room||target.dataset.space);
    },true);
    stage.addEventListener('keydown',e=>{
      if(e.target.dataset.probe && (e.key==='Enter'||e.key===' ')) {
        e.preventDefault();choose(e.target.dataset.probe,true);
      }
    });
    $$('button[data-layer]').forEach(btn=>btn.onclick=()=>setLayer(btn.dataset.layer));
    $('#zone').onchange=e=>choose(e.target.value);
    window.addEventListener('mdp:apartment-update',appliances);
    window.addEventListener('mdp:sensor-update',e=>{
      if(e.detail.motion!=null) pulse(nodes.hall.probe);
    });
    new MutationObserver(()=>{
      if(zone==='hall')write('binding','Physical telemetry · '+$('#sensor-backend-status').textContent);
      setLayer(layer);
    }).observe($('#sensor-backend-status'),{childList:true});
  }

  function bindInputs() {
    const form=$('#inputs');
    form.onsubmit=event=>event.preventDefault();
    form.querySelectorAll('input').forEach(input=>input.required=true);
    form.onchange=event=>{
      const input=event.target;
      if(input.type==='number' && !input.validity.valid){
        input.value=input.defaultValue;
        return;
      }
      input.defaultValue=input.value;
      if(input.matches('[data-preset]'))return applyPreset(event);
      if(input.matches('[data-prop]'))return roomInputChanged(event);
      if(input.id==='placement') {
        const old=zoneOf(activeRoomId);
        const next=input.value;
        if(old)bindings[old]=bindings[next]||null;
        if(next)bindings[next]=activeRoomId;
        zone=next;
        refresh();return;
      }
      if(input.id==='labDuration') $('#duration').value=input.value;
      recalculate();
    };
    $('#roomConfigList').onclick=e=>{if(e.target.dataset.remove)removeRoom(e.target.dataset.remove)};
    $('#addRoom').onclick=addRoom;
    $('#activeRoom').onchange=e=>{
      activeRoomId=e.target.value;
      zone=zoneOf(activeRoomId);
      inspecting=false;
      renderRoomCards();refresh();
    };
    $('#duration').onchange=e=>{$('#labDuration').value=e.target.value;recalculate()};
    $('#time').oninput=e=>seek(Number(e.target.value));
    $('#vent').oninput=e=>{
      const field=$('[data-prop="openingPct"]');
      field.value=field.defaultValue=e.target.value;
      activeRoom().openingPct=Number(e.target.value);
      recalculate();
    };
    $('#runSimulation').onclick=()=>{start();$('#pauseSimulation').focus({preventScroll:true})};
    $('#pauseSimulation').onclick=()=>{stop();$('#runSimulation').focus({preventScroll:true})};
    $('#playLab').onclick=()=>playback?stop():start();
    $('#resetSimulation').onclick=$('#resetLab').onclick=()=>{completed=false;seek(0)};
    $('#saveScenario').onclick=saveScenario;
    $('#clearComparisons').onclick=()=>{savedScenarios=[];renderScenarios()};
    $('#runSensitivity').onclick=calculateSensitivity;
  }

  function init() {
    MDPArchitecture.mount();
    for (const [name,title] of Object.entries(spaces)) {
      $('#zone').add(new Option(title,name));
      const floor=$('.space[data-space="'+name+'"]');
      nodes[name]={
        floor, heat:$('.heat',floor), flow:$('[data-flow="'+name+'"]'),
        sash:$('[data-vent="'+name+'"] .sash'),leader:$('[data-leader="'+name+'"]'),
        probe:$('[data-probe="'+name+'"]'),button:$('[data-room="'+name+'"]'),
        value:$('[data-room="'+name+'"] b')
      };
    }
    const lab=new Option('Lab only','');
    lab.hidden=true;
    $('#zone').add(lab);
    for(const id of ['overview','monitor','temperature','ach'])charts[id]=MDPCharts.setup(id,seek);
    renderDatasets();
    renderRoomCards();
    bindDrawing();
    bindInputs();
    cursor=14*12;
    recalculate();
    completed=true; // The initial example is a full run, viewed at 14:00.
    renderScenarios();
    setLayer('architecture');

    const nav=$$('nav a');
    const observer=new IntersectionObserver(entries=>{
      const entry=entries.find(e=>e.isIntersecting);
      if(!entry)return;
      nav.forEach(link=>link.hash==='#'+entry.target.id?link.setAttribute('aria-current','location'):link.removeAttribute('aria-current'));
    },{rootMargin:'-18% 0px -65% 0px'});
    nav.forEach(link=>observer.observe($(link.hash)));
    window.MDPDashboardAPI=Object.freeze({
      getScenarioSnapshot:()=>({
        source:'deterministic_simulation_inputs',results_current:true,
        rooms:rooms.map(room=>({...room})),weather:{...weather},durationHours
      })
    });
  }
  // The drawing must exist when the apartment controller attaches its listeners.
  document.addEventListener('DOMContentLoaded',init,{once:true});
  window.addEventListener('load',appliances,{once:true});
})();
