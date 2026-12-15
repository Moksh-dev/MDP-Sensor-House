# Simulation methodology

## Purpose and status

The dashboard uses a deterministic two-node resistance-capacitance model. Each room has its own air node and effective envelope-mass node. All rooms use the same repeating outdoor temperature, wind and solar profile. The model supports transparent comparison of assumptions; it is an uncalibrated engineering baseline, not a digital twin or a validated comfort controller.

## Geometry and envelope

For room length (L), width (W), and height (H):

\[
V = LWH, \qquad A_e = 2(L+W)H + LW
\]

where (V) is room volume in m³ and (A_e) is the assumed external wall area plus roof in m². Floor-to-ground heat exchange and adjacent-room coupling are omitted.

The air heat capacity and participating envelope mass capacity are:

\[
C_a = \rho_a c_{p,a} V, \qquad C_w = f_m \rho_w c_{p,w} A_e d
\]

where (d) is wall thickness in metres and (f_m=0.50) is an assumed participating fraction. The default air values are \(\rho_a=1.20\) kg/m³ and \(c_{p,a}=1005\) J/(kg·K).

Air-to-mass and mass-to-outdoor conductances combine the surface film and half-wall conduction resistances:

\[
G_{aw}=\left[\frac{1}{h_i A_e}+\frac{d}{2kA_e}\right]^{-1}, \qquad
G_{wo}=\left[\frac{d}{2kA_e}+\frac{1}{h_o A_e}\right]^{-1}
\]

The baseline uses assumed surface coefficients \(h_i=3\) and \(h_o=15\) W/(m²·K). Material conductivity \(k\) is user-editable.

## Ventilation estimate

The user sets an opening percentage and the effective free area at 100%. The opening percentage scales that area; it is not treated as airflow. The assumed pressure difference combines wind and buoyancy:

\[
\Delta P_w = \tfrac12 \rho_a v^2 \Delta C_p, \qquad
\Delta P_s = \rho_a gH \frac{|T_o-T_a|}{T_K}, \qquad
Q_o = C_d A_o \sqrt{\frac{2(\Delta P_w+\Delta P_s)}{\rho_a}}
\]

Here \(v\) is wind speed in m/s, \(\Delta C_p=0.20\) is an assumed pressure-coefficient difference, \(C_d=0.62\) is an assumed discharge coefficient, \(A_o\) is effective opening area in m², and temperatures in the stack term use absolute kelvin \(T_K\). A background infiltration assumption of 0.15 h⁻¹ is added:

\[
Q_v=Q_o+0.15V/3600, \qquad ACH = 3600Q_v/V
\]

Airflow \(Q_v\) is in m³/s and estimated air changes per hour (ACH) are in h⁻¹. This single-opening wind/stack approximation omits facade pressure fields, cross-vent paths, shielding, leakage calibration and detailed buoyancy flow. It is a scenario estimate, not a measured rate.

## Transient energy balance

Ventilation heat exchange is \(\rho_a c_{p,a} Q_v(T_o-T_a)\). Internal gains are split 60% to room air and 40% to the mass node. Effective transmitted solar gain is calculated as peak irradiance × daytime solar profile × user-set aperture × 0.50 transmittance; it is split 25% to air and 75% to mass.

\[
C_a\frac{dT_a}{dt}=G_{aw}(T_w-T_a)+\rho_a c_{p,a}Q_v(T_o-T_a)+0.60Q_i+0.25Q_s
\]

\[
C_w\frac{dT_w}{dt}=G_{aw}(T_a-T_w)+G_{wo}(T_o-T_w)+0.40Q_i+0.75Q_s
\]

The equations are advanced with explicit Euler integration at 60-second steps. Results are recorded every five minutes. Initial air and wall-node temperatures are equal to the room's chosen initial temperature. Identical room inputs and weather produce identical output series.

## Shared weather and example scenarios

Outdoor temperature follows a daily cosine profile around a user-set mean, with its maximum at 15:00 and minimum at 03:00. Solar irradiance follows a sine profile between 06:00 and 18:00. Wind is constant during a run. These are illustrative profiles, not a weather forecast. Duration can be 12, 24 or 48 hours. Each room independently sets dimensions, wall thickness, density, conductivity, specific heat, initial temperature, opening state, effective area, internal gains and solar aperture.

The reference concrete preset uses NIST normal-weight concrete values at 20°C: density 2,200 kg/m³, conductivity 1.75 W/(m·K), and specific heat 1,000 J/(kg·K). These are literature reference assumptions, not measurements of the prototype's wall. The lower-mass and higher-mass presets are illustrative editable scenarios, not claims about a specific construction. [NIST reference](https://tsapps.nist.gov/publication/get_pdf.cfm?pub_id=101567)

## Outputs and sensitivity

The interface plots simulated room air temperature, the effective wall-mass temperature, shared outdoor temperature and estimated ACH. It reports temperature at the playback time, and can compare completed runs by end-of-period room temperature. The sensitivity panel changes one selected-room parameter at a time by ±20% for conductivity, wall thickness and effective opening area while holding other inputs fixed.

## Assumptions and validation requirements

The baseline assumes a well-mixed room, one effective envelope node, fixed surface coefficients, fixed air properties, a simplified single-opening pressure model, a fixed infiltration rate, simple internal-gain and solar splits, and no latent heat. It does not calculate RH, CO₂, comfort, contaminant transport, multi-zone flows, thermal bridges, material moisture effects or realistic wind direction.

For validation, record synchronized room and outdoor conditions, actual opening position and area, airflow or tracer-based ACH, wall/surface temperatures, solar and wind, occupancy and gains, and the as-built wall layers. Compare held-out weather episodes and report sensor uncertainty. Do not interpret this baseline as control advice until calibrated and tested against the prototype.
