/* ==========================================================================
 * fisica.js — Ambiente físico e integradores numéricos
 * --------------------------------------------------------------------------
 *  ρ(z)      = ρ0 · exp(−z / H)                    atmósfera exponencial
 *  W(z)      = W10 · (max(z,10)/10)^α              ley potencial del viento
 *  d_hor     = √(2kR_T h_r) + √(2kR_T h_t)         horizonte radar
 *  a         = −g ẑ − (C_D A / 2m) ρ(z) |v−W| (v−W) proyectil con arrastre
 * Integradores: Runge–Kutta clásico de orden 4 y Euler explícito.
 * ========================================================================== */
(function (G) {
  'use strict';
  const CH = (G.CH = G.CH || {});

  const F = {};

  /** Densidad del aire a la altura z [kg/m³]. */
  F.densidad = function (z, P) {
    return P.rho0 * Math.exp(-Math.max(z, 0) / P.H_rho);
  };

  /** Factor de la ley potencial del viento (referencia a 10 m, tope 10 km). */
  F.factorCizalla = function (z, P) {
    const h = Math.min(Math.max(z, 10), 10000);
    return Math.pow(h / 10, P.alfa_cizalla);
  };

  /** Distancia al horizonte radar entre una antena a h_r y un blanco a h_t [m]. */
  F.horizonte = function (hr, ht, P) {
    const ke = 2 * P.k_ref * P.R_e;
    return Math.sqrt(ke * Math.max(hr, 0)) + Math.sqrt(ke * Math.max(ht, 0));
  };

  /** Coeficiente de arrastre por unidad de masa: k = C_D·A / (2m) [1/m · m³/kg]. */
  F.kArrastre = function (Cd, d, m) {
    return (Cd * Math.PI * d * d * 0.25) / (2 * m);
  };

  /**
   * Derivada del estado s = [x, y, z, vx, vy, vz] de un proyectil pasivo.
   * c = { P, kd, wx, wy, viento } — viento de referencia (10 m) constante en el paso.
   */
  F.derivBalistica = function (s, out, c) {
    const P = c.P;
    let rx = s[3];
    let ry = s[4];
    if (c.viento) {
      const f = F.factorCizalla(s[2], P);
      rx -= c.wx * f;
      ry -= c.wy * f;
    }
    const rz = s[5];
    const vr = Math.sqrt(rx * rx + ry * ry + rz * rz);
    const q = c.kd * F.densidad(s[2], P) * vr;
    out[0] = s[3];
    out[1] = s[4];
    out[2] = s[5];
    out[3] = -q * rx;
    out[4] = -q * ry;
    out[5] = -P.g - q * rz;
  };

  /**
   * Derivada del estado s = [x, y, z, vx, vy, vz] de una amenaza rasante.
   * Integra dr/dt = v y dv/dt = a con gravedad, arrastre cuadrático
   * F_d = 1/2 * rho(z) * C_d * A * v_rel^2, empuje propulsivo regulador de
   * velocidad respecto al aire (v_ras), aceleración centrípeta de guiado (omega)
   * y sustentación de crucero para mantener la altitud h_ras.
   * c = { P, kd, wx, wy, ux, uy, omega }
   */
  F.derivRasante = function (s, out, c) {
    const P = c.P;
    const f = F.factorCizalla(s[2], P);
    const rx = s[3] - c.wx * f;
    const ry = s[4] - c.wy * f;
    const rz = s[5];
    const vr = Math.sqrt(rx * rx + ry * ry + rz * rz);
    const q = c.kd * F.densidad(s[2], P) * vr;
    // Arrastre aerodinámico específico: a_d = -(C_d * A / (2m)) * rho(z) * |v_rel| * v_rel
    const adx = -q * rx;
    const ady = -q * ry;
    const adz = -q * rz;
    const vAirH = Math.hypot(rx, ry);
    const ux = vAirH > 1e-6 ? rx / vAirH : c.ux;
    const uy = vAirH > 1e-6 ? ry / vAirH : c.uy;
    // Empuje propulsivo específico a lo largo del vector velocidad respecto al aire
    const emp = q * vr + (P.v_ras - vAirH) / 0.5;
    // Aceleración lateral de guiado (giro horario en plano horizontal norte-este)
    const aLatX = vAirH * c.omega * uy;
    const aLatY = -vAirH * c.omega * ux;
    // Sustentación específica: equilibra el peso (-g) y regula la altura h_ras
    const sust = P.g + 4.0 * (P.h_ras - s[2]) - 4.0 * s[5];
    out[0] = s[3];
    out[1] = s[4];
    out[2] = s[5];
    out[3] = adx + emp * ux + aLatX;
    out[4] = ady + emp * uy + aLatY;
    out[5] = -P.g + adz + sust;
  };

  const k1 = new Float64Array(6);
  const k2 = new Float64Array(6);
  const k3 = new Float64Array(6);
  const k4 = new Float64Array(6);
  const tmp = new Float64Array(6);

  /** Un paso de Runge–Kutta 4 sobre el estado s (se modifica en sitio). */
  F.rk4 = function (s, h, f, c) {
    const n = s.length;
    f(s, k1, c);
    for (let i = 0; i < n; i++) tmp[i] = s[i] + 0.5 * h * k1[i];
    f(tmp, k2, c);
    for (let i = 0; i < n; i++) tmp[i] = s[i] + 0.5 * h * k2[i];
    f(tmp, k3, c);
    for (let i = 0; i < n; i++) tmp[i] = s[i] + h * k3[i];
    f(tmp, k4, c);
    for (let i = 0; i < n; i++) s[i] += (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
  };

  /** Un paso de Euler explícito sobre el estado s (se modifica en sitio). */
  F.euler = function (s, h, f, c) {
    const n = s.length;
    f(s, k1, c);
    for (let i = 0; i < n; i++) s[i] += h * k1[i];
  };

  CH.fisica = F;
})(typeof globalThis !== 'undefined' ? globalThis : this);
