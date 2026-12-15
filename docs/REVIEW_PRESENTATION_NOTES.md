# Faculty review speaking notes · 5–7 minutes

## Suggested sequence

### 1. Problem · 40 seconds

“This project studies how a concrete-based room responds to weather and natural ventilation. Temperature is influenced by thermal storage, solar and internal gains, and the outdoor conditions at the opening. A temperature record by itself cannot tell us whether opening a vent caused a benefit.”

### 2. Research · 60 seconds

“We looked for two kinds of evidence: building thermal response, and ventilation action-response. The acquired IOB test-house study includes one-minute window and door states, CO₂, temperature, humidity, air speed and weather. Annex 81 provides 17 files across six building studies for dynamic response analysis. UCI is a manageable 10-minute temperature and weather baseline. The Zenodo façade experiments add controlled component measurements.”

### 3. Dataset selection · 45 seconds

“The datasets describe different buildings and control setups, so we keep them separate and evaluate within each source before studying transfer. IOB has 900,318 missing cells and typical-use schedules. The façade data are steady-state mock-up runs and have an unresolved opening-size encoding. The office and Twin Houses downloads were unavailable. None of these supplies causal ventilation-benefit labels for our room.”

### 4. Proposed system and dashboard · 55 seconds

“The dashboard keeps the existing research catalogue and thermal simulation, and now includes the requested digital apartment. The apartment is a simulation separate from the planned one-room ESP32 prototype. This workspace has no firmware or configured endpoint, so it never claims that simulated device states are physical readings.”

### 5. Digital apartment demonstration · 60 seconds

“The floor plan shows the living room, kitchen, hall and bedroom. I can toggle a light, fan, television, refrigerator or extractor from the plan or the controls. Estimated watts are summed from the ON states. Session energy is accumulated from that load and elapsed time, and resetting the session clears the energy counter. These are nominal load assumptions, not meter readings, and the controls do not operate hardware.”

### 6. Sensor and AI connection · 55 seconds

“The supplied reference wiring is ESP32 DevKit C V4, MQ-2 AOUT on GPIO34, and MPU6050 SDA GPIO21 / SCL GPIO22. The optional read-only adapter expects the existing `gas_level` and `motion` fields, but its endpoint is blank until the actual backend is verified. There is no trained AI model in this workspace. The dashboard provides a registration point for a future predictor, while the current thermal simulator remains an engineering baseline.”

### 7. Simulation · 90 seconds

“The simulation compares three independently configured rooms under the same outside temperature, wind and solar profile. Each room has an air node and an effective wall-mass node. Heat moves through the envelope and between air and wall over time. Opening airflow is estimated from effective area, wind and buoyancy pressure, rather than treating opening percentage as airflow. The NIST concrete preset is a literature assumption, not a measurement of our wall.”

“In the default 24-hour illustration, the lower-mass room reaches a higher simulated daytime peak than the reference-concrete room. A larger opening gives stronger outdoor coupling and a lower final temperature in this particular weather scenario. Changing outside conditions can reverse whether ventilation removes or adds heat.”

### 8. Limitations and next steps · 45 seconds

“This is an engineering baseline, not a calibrated digital twin or controller. It does not calculate humidity or CO₂. Next we need the actual sensor and pin inventory, local weather, vent area and airflow, wall construction, and repeated counterbalanced opening trials. Those measurements will let us calibrate and validate the model before decision support.”

## Likely faculty questions

**Why use these public datasets if they do not provide the final answer?**  
They provide context for thermal dynamics, observed operation and component behaviour. They help identify useful variables and plausible methods. Project-specific causal response still requires local controlled measurements.

**Why use a two-node thermal model?**  
It is a transparent first model that represents room air and delayed envelope storage while exposing its assumptions. It is simpler to calibrate and explain than a high-order model before local measurements exist.

**How is airflow estimated from opening percentage?**  
Opening percentage scales a user-set effective free area. The model then estimates flow with an orifice relationship driven by assumed wind and buoyancy pressure coefficients, plus background infiltration. It is a scenario estimate; a flow or tracer measurement is required for calibration.

**Where did the concrete properties come from?**  
The reference preset uses NIST's normal-weight concrete values at 20°C: 2,200 kg/m³, 1.75 W/(m·K) and 1,000 J/(kg·K). The actual prototype wall may differ and must be measured or confirmed from construction records.

**Why not train an AI model now?**  
There are no project-specific, validated intervention labels. Training now could learn observational correlations and misrepresent them as ventilation benefit. The first priority is controlled data collection and physical-model validation.

**Is the dashboard reading the ESP32?**  
No endpoint is configured, so no physical data is currently shown. The brief supplies the pin reference; the project workspace contains no firmware or backend endpoint. The MQ-2 and motion fields will appear only after a real backend response. Apartment appliances and thermal charts remain simulated; room temperature and CO₂ are not in the supplied backend field contract.

**How is the apartment's power and energy calculated?**

Power is the sum of the illustrative watt ratings for appliances currently ON. Session kWh integrates that load over elapsed time. Both values are simulation outputs, not meter measurements.

**What would validate the simulation?**  
Measure synchronized indoor/outdoor conditions, vent position and effective area, airflow or tracer-based ACH, wall response, solar, wind, occupancy and internal gains. Calibrate on one set of episodes and compare predictions on held-out days and weather conditions.
