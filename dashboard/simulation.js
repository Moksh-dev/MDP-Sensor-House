/*
 * Deterministic, two-node thermal response baseline.
 * Air and one effective envelope-mass node are advanced with explicit Euler
 * integration. Shared weather is periodic and identical for every room.
 */
(function exposeSimulation(global) {
  'use strict';

  const CONSTANTS = Object.freeze({
    rhoAir: 1.20,              // kg/m³, fixed reference air density
    cpAir: 1005,               // J/(kg·K)
    gravity: 9.81,             // m/s²
    dischargeCoefficient: 0.62,// assumed effective opening coefficient
    windPressureCoefficient: 0.20, // assumed pressure-coefficient difference
    interiorFilmCoefficient: 3.0, // W/(m²·K)
    exteriorFilmCoefficient: 15.0,// W/(m²·K)
    backgroundAch: 0.15,       // h⁻¹ assumed background infiltration
    solarToAirFraction: 0.25,
    solarToMassFraction: 0.75,
    gainToAirFraction: 0.60,
    gainToMassFraction: 0.40,
    effectiveMassFraction: 0.50,
    stepSeconds: 60,
    outputEverySeconds: 300
  });

  function outdoorTemperature(hour, weather) {
    const phase = (hour % 24 - 15) * 2 * Math.PI / 24;
    return number(weather.meanTemp, 31) + number(weather.dailySwing, 4) * Math.cos(phase);
  }

  function solarIrradiance(hour, weather) {
    const dailyHour = ((hour % 24) + 24) % 24;
    if (dailyHour < 6 || dailyHour > 18) return 0;
    return number(weather.solarPeak, 450) * Math.sin(Math.PI * (dailyHour - 6) / 12);
  }

  function number(value, fallback) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  function roomGeometry(room) {
    const length = Math.max(1, number(room.length, 4));
    const width = Math.max(1, number(room.width, 3));
    const height = Math.max(2, number(room.height, 2.7));
    const volume = length * width * height;
    // External wall area plus roof, with no assumed ground/floor exchange.
    const envelopeArea = 2 * (length + width) * height + length * width;
    return { length, width, height, volume, envelopeArea };
  }

  function ventilation(room, weather, outdoorC, indoorC) {
    const geometry = roomGeometry(room);
    const openingFraction = Math.max(0, Math.min(1, number(room.openingPct, 0) / 100));
    const effectiveArea = Math.max(0, number(room.openingArea, 0.12)) * openingFraction;
    const windSpeed = Math.max(0, number(weather.windSpeed, 0));
    const meanKelvin = Math.max(180, (outdoorC + indoorC) / 2 + 273.15);
    const windPressure = 0.5 * CONSTANTS.rhoAir * windSpeed ** 2 * CONSTANTS.windPressureCoefficient;
    const stackPressure = CONSTANTS.rhoAir * CONSTANTS.gravity * geometry.height * Math.abs(outdoorC - indoorC) / meanKelvin;
    const pressureDifference = windPressure + stackPressure;
    const openingFlow = CONSTANTS.dischargeCoefficient * effectiveArea * Math.sqrt(2 * pressureDifference / CONSTANTS.rhoAir);
    const backgroundFlow = CONSTANTS.backgroundAch * geometry.volume / 3600;
    const flowM3s = openingFlow + backgroundFlow;
    return {
      flowM3s,
      ach: flowM3s * 3600 / geometry.volume,
      openingFlow,
      pressureDifference,
      openingFraction
    };
  }

  function simulateRoom(room, weather, durationHours) {
    const geometry = roomGeometry(room);
    const density = Math.max(100, number(room.density, 2200));
    const specificHeat = Math.max(100, number(room.specificHeat, 1000));
    const conductivity = Math.max(0.05, number(room.conductivity, 1.75));
    const thickness = Math.max(0.04, number(room.wallThickness, 0.2));
    const airCapacity = CONSTANTS.rhoAir * CONSTANTS.cpAir * geometry.volume;
    const massCapacity = density * specificHeat * geometry.envelopeArea * thickness * CONSTANTS.effectiveMassFraction;
    const internalConductance = 1 / (
      1 / (CONSTANTS.interiorFilmCoefficient * geometry.envelopeArea) + thickness / (2 * conductivity * geometry.envelopeArea)
    );
    const externalConductance = 1 / (
      thickness / (2 * conductivity * geometry.envelopeArea) + 1 / (CONSTANTS.exteriorFilmCoefficient * geometry.envelopeArea)
    );
    const initialTemp = number(room.initialTemp, 28);
    let airTemp = initialTemp;
    let massTemp = initialTemp;
    const durationSeconds = Math.max(1, Math.round(number(durationHours, 24) * 3600));
    const steps = Math.ceil(durationSeconds / CONSTANTS.stepSeconds);
    const outputEvery = Math.max(1, Math.round(CONSTANTS.outputEverySeconds / CONSTANTS.stepSeconds));
    const points = [];

    function record(seconds) {
      const hour = seconds / 3600;
      const outdoorC = outdoorTemperature(hour, weather);
      const solar = solarIrradiance(hour, weather);
      const airflow = ventilation(room, weather, outdoorC, airTemp);
      points.push({
        seconds,
        hour,
        airTemp,
        massTemp,
        outdoorTemp: outdoorC,
        solar,
        airflowM3s: airflow.flowM3s,
        openingFlowM3s: airflow.openingFlow,
        ach: airflow.ach,
        deltaPressurePa: airflow.pressureDifference,
        ventPct: airflow.openingFraction * 100
      });
    }

    record(0);
    for (let step = 1; step <= steps; step += 1) {
      const seconds = Math.min(step * CONSTANTS.stepSeconds, durationSeconds);
      const hour = (seconds - CONSTANTS.stepSeconds) / 3600;
      const outdoorC = outdoorTemperature(hour, weather);
      const solarWm2 = solarIrradiance(hour, weather);
      const airflow = ventilation(room, weather, outdoorC, airTemp);
      const solarGainW = solarWm2 * Math.max(0, number(room.solarAperture, 1.2)) * 0.50;
      const internalGainW = number(room.internalGains, 120);
      const ventilationHeatW = CONSTANTS.rhoAir * CONSTANTS.cpAir * airflow.flowM3s * (outdoorC - airTemp);
      const airHeatW = internalConductance * (massTemp - airTemp)
        + ventilationHeatW
        + internalGainW * CONSTANTS.gainToAirFraction
        + solarGainW * CONSTANTS.solarToAirFraction;
      const massHeatW = internalConductance * (airTemp - massTemp)
        + externalConductance * (outdoorC - massTemp)
        + internalGainW * CONSTANTS.gainToMassFraction
        + solarGainW * CONSTANTS.solarToMassFraction;
      const dt = seconds - (step - 1) * CONSTANTS.stepSeconds;
      const nextAir = airTemp + airHeatW / airCapacity * dt;
      const nextMass = massTemp + massHeatW / massCapacity * dt;
      airTemp = Number.isFinite(nextAir) ? nextAir : airTemp;
      massTemp = Number.isFinite(nextMass) ? nextMass : massTemp;
      if (step % outputEvery === 0 || step === steps) record(seconds);
    }

    return {
      roomId: room.id,
      roomName: room.name,
      geometry,
      parameters: {
        density, specificHeat, conductivity, thickness,
        airCapacity, massCapacity, internalConductance, externalConductance
      },
      points
    };
  }

  function simulateScenario(rooms, weather, durationHours) {
    const safeRooms = Array.isArray(rooms) ? rooms : [];
    return safeRooms.map(room => simulateRoom(room, weather || {}, durationHours));
  }

  function weatherAt(hour, weather) {
    return {
      outdoorTemp: outdoorTemperature(hour, weather || {}),
      solar: solarIrradiance(hour, weather || {}),
      windSpeed: number(weather && weather.windSpeed, 2.5)
    };
  }

  global.MDPSimulation = Object.freeze({ CONSTANTS, simulateRoom, simulateScenario, ventilation, roomGeometry, weatherAt });
})(window);
