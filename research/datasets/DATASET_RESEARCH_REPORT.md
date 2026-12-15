# Dataset research report — MDP Sensor House

**Research date:** 6 December 2026 (Asia/Kolkata)  
**Scope:** research-ready public dataset foundation for a concrete-based room and intelligent natural ventilation system. No model training, dashboard or hardware changes were performed.

## Problem framing

The desired system needs two distinct kinds of evidence. First, it needs room/building dynamics: indoor and outdoor boundary conditions, stored heat and delayed envelope response. Second, it needs action-response evidence: what happened when a vent was opened under known weather, occupancy and room conditions. Those are not interchangeable. A long temperature series can predict temperature without identifying whether a ventilation action caused an improvement.

The physical prototype is one instrumented room with ESP32 sensing and a ventilation mechanism. The digital simulator represents multiple independent rooms under shared weather. Public multi-zone and test-house datasets can help identify plausible dynamics and validate components; they cannot replace the project's local room measurements or justify copying one building's parameters to another.

## Discovery method and sources

Searches covered the requested primary repositories (UCI, Kaggle, ASHRAE, LBNL/IEA, NREL/DOE, BPIE, OpenEI, Zenodo, Harvard Dataverse and Figshare) plus Mendeley Data, NIST, university repositories and associated data papers. The source references document the official pages reviewed. Candidates were checked for actual record existence, repository access route, reported schema/resolution, publication link and licence. Unreported facts remain explicitly unverified. The ten-criterion weighted score is documented in `DATASET_COMPARISON.md`.

## Main findings

1. **Best behavior-plus-climate source:** the two-year daylit-office dataset has indoor temperature/RH, outdoor temperature, roof wind and 20 window state streams. The environment is logged every minute and window states on change. It is useful for observed occupant operation and room-climate prediction, not a causal ventilation-benefit label.
2. **Best direct ventilation research source acquired:** the IOB naturally ventilated test-house campaign has a locally inspected one-minute CSV with 145,425 rows ×73 fields, including weather, CO2 injection, window/door states, CO2, temperature, RH, air speed and mechanical ventilation flow. Its linked paper targets air-change-rate estimation. The publisher describes typical-use schedules; treat this as response and operation evidence, not a randomized ventilation-benefit target.
3. **Best thermal-response validation:** Annex 58 Twin Houses and Annex 81 PRBS records support dynamic response identification and building-model validation. They are not natural-window experiments, and each experiment's ventilation/control setup matters.
4. **Useful controlled component tests:** Zenodo 6187723 was acquired as a complete package (CSV, Excel copy and two guides). It contains 49 steady-state double-skin façade runs with cavity air velocity/temperature, surface temperatures, heat flux and environmental factor fields. It informs component-level airflow/envelope modelling, not a room-scale vent-benefit target. The separate Zenodo 5808012 dynamic CSV request timed out (504).
5. **Accessible small baseline:** UCI Appliances Energy Prediction has 19,735 10-minute rows, 28 variables, multi-zone temperature/RH and merged airport weather, with no missing values reported by UCI. It spans about 4.5 months and contains no vent-state signal.

## Acquisitions and inspection

Four datasets are acquired and verified locally. UCI Appliances Energy Prediction is an 11,979,507-byte official ZIP with CRC and SHA-256 verified; its CSV has 19,735 rows, 29 columns including timestamp, 10-minute cadence, no missing or exact duplicate rows, and naive timestamps. IOB test-house V2 is a 35,698,248-byte official Mendeley ZIP; its CSV has 145,425 rows ×73 columns at one-minute cadence, 900,318 missing cells and no exact duplicate rows. The field dictionary maps its channels to publisher Table 4. Annex 81 V3 is a 9,583,716-byte official Mendeley ZIP with a nested archive of 17 CSVs, inspected individually. Zenodo 6187723 is a four-file, approximately 2.2 MB package; its CSV contains 49 experiments, 95 columns, no timestamp, 98 blank cells and no exact duplicate rows. Its three header rows and explanatory footer notes are handled explicitly. The Zenodo per-channel mapping is in `metadata/zenodo_6187723_sensor_dictionary.csv`. See `DATASET_ACQUISITION_LOG.md`, `manifest.json`, and `reports/dataset_quality_report.md` for per-file hashes and inspection results.

Three attempted downloads remain unavailable: the daylit-office public route returned 503 and its direct file route 502, Strathclyde returned 403, and the Zenodo 5808012 dynamic CSV returned 504. IOB and Annex 81 became available through alternate official Mendeley public routes after their initial API requests returned 401. The Zenodo 6187723 guides map channels but do not reconcile factor values `Opening size = 5/15/30` in the CSV with `7/21/42 dm²` in record metadata; the field remains unresolved and should not be used quantitatively until clarified.

## Suitability and compatibility

The datasets should remain separate. UCI is a Belgian low-energy house, the window-opening data are an Austrian daylit office, Annex 58/81 are distinct test buildings and control protocols, the IOB source is a French test house, and the Zenodo measurements are façade mock-ups. Resolution ranges from event-based states to minute and 10-minute values; the acquired Zenodo façade data are controlled steady-state runs without timestamps. Some weather streams are station measurements or interpolated. Timezone, units, sensor placement, building type, HVAC/ventilation mode and intervention design differ. Do not join records across datasets by timestamp or merge them merely because fields share a name.

For Task A, train/evaluate within a source first and test cross-building transfer separately. For Task B, model observed occupant opening patterns separately from causal beneficial-action labels. For Task C, use Annex 58/81 dynamic excitation, plus façade test data for components. For Task D, use measured construction details and credible physical-property references; keep measured concrete properties separate from literature values and assumptions.

## Research gaps and next steps

Current public datasets do not establish a fully project-matched, causal “opening is beneficial” label. Collect repeated controlled, counterbalanced open/closed trials with vent position, actual airflow/air-change rate, synchronized indoor/outdoor temperature/RH, wind, solar, occupancy/internal gains, HVAC/door status, and a predefined comfort/IAQ outcome. Measure material layer thickness and thermal properties, wall surface temperatures and heat flux to estimate thermal lag. Do not use a temperature-only decision rule as ground truth.

See `DATASET_GAPS.md` for the experiment design and pending-access list. Re-run the scripts from the project root after a source changes; never overwrite raw archives. No final AI model was trained.

## Thermal simulation parameter sources

None of the acquired files supplies the project's concrete mix, wall thickness or full layer construction. For a literature-only scenario, the cited NIST compilation reports normal-weight concrete at 20°C as density 2,200 kg/m³, thermal conductivity 1.75 W/(m·K) and specific heat 1,000 J/(kg·K). Use these values only as a labelled starting scenario; actual values depend on mix, aggregate, moisture, curing and temperature. For calibration, measure density, specific heat and thermal diffusivity on representative material and derive `k = α ρ c`; measure wall thickness and layer order onsite. NIST SRD 81 provides building-material conductivity records, ERDC CRD-C 44-63 documents the derived-conductivity method, and EnergyPlus documentation lists the material inputs required for transient simulation. These are engineering references, not acquired project measurements.
