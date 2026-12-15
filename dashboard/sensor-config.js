/*
 * Optional read-only sensor endpoint configuration.
 * Leave empty to keep all physical telemetry clearly unavailable.
 * The endpoint must return JSON containing gas_level and/or motion.
 */
window.MDP_SENSOR_CONFIG = window.MDP_SENSOR_CONFIG || {
  endpoint: ''
};
