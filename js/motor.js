/* ==========================================================================
 * motor.js — Motor del juego de simulación "Batalla Naval"
 * --------------------------------------------------------------------------
 * Subsistemas:
 *   AMBIENTE : gravedad, densidad, horizonte, viento + ráfagas, oleaje, clutter
 *   ATAQUE   : amenazas balísticas (gravedad + arrastre, RK4) y rasantes,
 *              lanzadas en oleadas de N_a amenazas separadas Δt_a
 *   DEFENSA  : buque, radar (alcance, horizonte, barrido, capacidad),
 *              seguimiento α–β, control de fuego (latencia, umbral TTI,
 *              prioridad por TTI) e interceptores con reglas de juego
 *
 * Máquina de estados de cada amenaza:
 *   ND (No detectada) → RAS (Rastreada) → EVA (Evaluada: inocua | letal)
 *   → ENG (Enganchada) → NEU (Neutralizada) | IMP (Impacto)
 *   ENG → EVA tras un fallo (re-enganche); RAS/EVA → ND al perder el track.
 * ========================================================================== */
(function (G) {
  'use strict';
  const CH = (G.CH = G.CH || {});
  const F = CH.fisica;
  const D2R = Math.PI / 180;

  const NOMBRE_ESTADO = {
    ESP: 'En espera',
    ND: 'No detectada',
    RAS: 'Rastreada',
    EVA: 'Evaluada',
    ENG: 'Enganchada',
    FAL: 'Fallo / Re-enganche',
    NEU: 'Neutralizada',
    IMP: 'Impacto',
  };

  /**
   * Tabla formal de transiciones de la máquina de estados finita (FSM) por amenaza.
   * Cada regla especifica: estadoActual, evento, condicion, accion, nuevoEstado.
   */
  const TRANSICIONES = [
    { id: 'T1', estadoActual: 'ESP', evento: 'LANZAMIENTO', condicion: 't >= t_L', accion: 'Inicializar cinemática y activar vuelo', nuevoEstado: 'ND' },
    { id: 'T2', estadoActual: 'ND', evento: 'DETECCION_INICIAL', condicion: 'haz pasa ∧ en cobertura ∧ Bernoulli(P_d) ∧ tracks < C_trk', accion: 'Abrir track α–β y registrar punto de detección', nuevoEstado: 'RAS' },
    { id: 'T3', estadoActual: 'RAS', evento: 'CONFIRMACION_TRACK', condicion: 'hits >= n_conf', accion: 'Predecir trayectoria, calcular TTI y clasificar (letal/inocua)', nuevoEstado: 'EVA' },
    { id: 'T4', estadoActual: 'ND', evento: 'RECONFIRMACION_TRACK', condicion: 'hits >= n_conf', accion: 'Re-evaluar trayectoria y clasificación', nuevoEstado: 'EVA' },
    { id: 'T5', estadoActual: 'EVA', evento: 'ASIGNACION_INTERCEPTOR', condicion: 'letal ∧ TTI >= TTI_min ∧ d_PIP <= R_PIP ∧ inventario > 0 ∧ canales < C_can ∧ lanzador libre', accion: 'Reservar interceptor y programar disparo tras τ_fc', nuevoEstado: 'ENG' },
    { id: 'T6', estadoActual: 'ENG', evento: 'INTERCEPCION_EXITOSA', condicion: 'd_min <= r_cap ∧ Bernoulli(p_ex)', accion: 'Finalizar amenaza y registrar neutralización', nuevoEstado: 'NEU' },
    { id: 'T7', estadoActual: 'ENG', evento: 'FALLO_INTERCEPTOR', condicion: '(captura_fallida ∨ pasada ∨ autodestruccion) ∧ track activo', accion: 'Registrar fallo y habilitar re-enganche inmediato', nuevoEstado: 'FAL' },
    { id: 'T8', estadoActual: 'ENG', evento: 'FALLO_SIN_TRACK', condicion: '(captura_fallida ∨ pasada ∨ autodestruccion) ∧ sin track', accion: 'Registrar fallo y reiniciar búsqueda radar', nuevoEstado: 'ND' },
    { id: 'T9', estadoActual: 'FAL', evento: 'REENGANCHE', condicion: 'letal ∧ TTI >= TTI_min ∧ d_PIP <= R_PIP ∧ inventario > 0 ∧ canales < C_can ∧ lanzador libre', accion: 'Asignar nuevo interceptor (re-enganche)', nuevoEstado: 'ENG' },
    { id: 'T10', estadoActual: 'FAL', evento: 'RECLASIFICACION_INOCUA', condicion: 'clasif == inocua tras nueva medición', accion: 'Desactivar espera de re-enganche', nuevoEstado: 'EVA' },
    { id: 'T11', estadoActual: 'RAS', evento: 'PERDIDA_TRACK', condicion: 'fallos >= n_perd', accion: 'Cerrar track', nuevoEstado: 'ND' },
    { id: 'T12', estadoActual: 'EVA', evento: 'PERDIDA_TRACK', condicion: 'fallos >= n_perd', accion: 'Cerrar track y limpiar predicción', nuevoEstado: 'ND' },
    { id: 'T13', estadoActual: 'FAL', evento: 'PERDIDA_TRACK', condicion: 'fallos >= n_perd', accion: 'Cerrar track y limpiar predicción', nuevoEstado: 'ND' },
    { id: 'T14', estadoActual: 'ND', evento: 'IMPACTO', condicion: 'z <= 0 (balística) ∨ d <= R_c (rasante)', accion: 'Finalizar amenaza y evaluar letalidad', nuevoEstado: 'IMP' },
    { id: 'T15', estadoActual: 'RAS', evento: 'IMPACTO', condicion: 'z <= 0 (balística) ∨ d <= R_c (rasante)', accion: 'Finalizar amenaza y evaluar letalidad', nuevoEstado: 'IMP' },
    { id: 'T16', estadoActual: 'EVA', evento: 'IMPACTO', condicion: 'z <= 0 (balística) ∨ d <= R_c (rasante)', accion: 'Finalizar amenaza y evaluar letalidad', nuevoEstado: 'IMP' },
    { id: 'T17', estadoActual: 'ENG', evento: 'IMPACTO', condicion: 'z <= 0 (balística) ∨ d <= R_c (rasante)', accion: 'Finalizar amenaza y cancelar interceptor', nuevoEstado: 'IMP' },
    { id: 'T18', estadoActual: 'FAL', evento: 'IMPACTO', condicion: 'z <= 0 (balística) ∨ d <= R_c (rasante)', accion: 'Finalizar amenaza y evaluar letalidad', nuevoEstado: 'IMP' },
  ];

  /** Vector unitario horizontal [este, norte] de un rumbo en grados. */
  function dirRumbo(b) {
    return [Math.sin(b * D2R), Math.cos(b * D2R)];
  }
  /** Rumbo (0–360°, desde el norte en sentido horario) del vector (dx, dy). */
  function rumboDe(dx, dy) {
    const b = Math.atan2(dx, dy) / D2R;
    return b < 0 ? b + 360 : b;
  }
  function frac(x) {
    return x - Math.floor(x);
  }

  // ------------------------------------------------------------------------
  // Tabla de tiro: alcance y tiempo de vuelo en función de la velocidad
  // inicial, para el ángulo de lanzamiento dado (con arrastre, sin viento).
  // La usa el atacante para apuntar. Se calcula una vez por juego de
  // parámetros y se guarda en caché.
  // ------------------------------------------------------------------------
  const cacheTablas = new Map();
  function tablaTiro(P) {
    const clave = [P.g, P.rho0, P.H_rho, P.m_bal, P.d_bal, P.Cd_bal, P.elev_bal].join('|');
    if (cacheTablas.has(clave)) return cacheTablas.get(clave);
    const kd = F.kArrastre(P.Cd_bal, P.d_bal, P.m_bal);
    const ctx = { P, kd, wx: 0, wy: 0, viento: false };
    const e = P.elev_bal * D2R;
    const filas = [];
    const s = new Float64Array(6);
    const h = 0.05;
    for (let v0 = 50; v0 <= 3000; v0 += 10) {
      s[0] = 0; s[1] = 0; s[2] = 0;
      s[3] = 0; s[4] = v0 * Math.cos(e); s[5] = v0 * Math.sin(e);
      let t = 0;
      while (t < 900) {
        const y0 = s[1];
        const z0 = s[2];
        F.rk4(s, h, F.derivBalistica, ctx);
        t += h;
        if (s[2] <= 0) {
          const f = z0 / (z0 - s[2]);
          filas.push({ v0, R: y0 + f * (s[1] - y0), tof: t - h + f * h });
          break;
        }
      }
    }
    cacheTablas.set(clave, filas);
    return filas;
  }
  function interpolarTabla(tab, R) {
    if (R <= tab[0].R) return { v0: tab[0].v0, tof: tab[0].tof };
    for (let i = 1; i < tab.length; i++) {
      if (tab[i].R >= R) {
        const a = tab[i - 1];
        const b = tab[i];
        const f = (R - a.R) / (b.R - a.R);
        return { v0: a.v0 + f * (b.v0 - a.v0), tof: a.tof + f * (b.tof - a.tof) };
      }
    }
    const u = tab[tab.length - 1];
    return { v0: u.v0, tof: u.tof };
  }

  // ========================================================================
  class Simulacion {
    /**
     * @param {object} params  parámetros (se completan con los valores por defecto)
     * @param {object} opciones { registrar: bool } guarda eventos y rastros para la interfaz
     */
    constructor(params, opciones) {
      this.P = Object.assign(CH.config.porDefecto(), params || {});
      const P = this.P;
      this.det = P.modo === 'deterministico';
      this.rng = new CH.RNG(P.semilla);
      this.integrar = P.integrador === 'euler' ? F.euler : F.rk4;
      this.registrar = !!(opciones && opciones.registrar);
      this.eventos = [];
      this.t = 0;
      this.k = 0;
      this.kfc = Math.max(1, Math.round(P.T_fc / P.dt));
      this.fin = false;
      this.resultado = null;
      this.kdBal = F.kArrastre(P.Cd_bal, P.d_bal, P.m_bal);
      this.kdRas = F.kArrastre(P.Cd_ras, P.d_ras, P.m_ras);
      this.tabla = tablaTiro(P);
      this.est = {
        impactosLetales: 0, impactosInocuos: 0, neutralizadas: 0,
        interceptoresLanzados: 0, capturasFallidas: 0, pasadas: 0, autodestruccion: 0,
        reenganches: 0, rechazosCapacidad: 0, descartesTTI: 0, perdidasTrack: 0,
        falsasAlarmas: 0, erroresClasificacion: 0, letalesNoEnganchadas: 0,
      };
      this._iniciarAmbiente();
      this._iniciarBuque();
      this._iniciarAmenazas();
      this._iniciarDefensa();
    }

    // ---------------------------------------------------------------- AMBIENTE
    _iniciarAmbiente() {
      const P = this.P;
      const r = this.rng;
      const det = this.det;
      // Oleaje: altura significativa ~ Lognormal(mediana, σ_ln); fase ~ U(0, 2π)
      this.Hs = det ? P.Hs_mediana : Math.min(8, Math.max(0.05, r.lognormal(P.Hs_mediana, P.Hs_sigma_ln)));
      this.faseOla = det ? 0 : r.uniforme(0, 2 * Math.PI);
      // Viento medio a 10 m: rapidez ~ Weibull(k, c); rumbo ~ U(0, 360°)
      this.vientoVel = det ? P.viento_det : r.weibull(P.viento_k, P.viento_c);
      this.vientoDir = det ? P.viento_dir_det : r.uniforme(0, 360);
      const u = dirRumbo(this.vientoDir);
      this.vientoMedio = [this.vientoVel * u[0], this.vientoVel * u[1]];
      this.rafaga = [0, 0];
      this.viento = this.vientoMedio.slice();
      // Clutter: falsas alarmas ~ Poisson(λ0(1 + H_s)) por barrido;
      // pérdida de P_d en altura baja c = min(c_max, k_c·H_s)
      this.lambdaFA = det ? 0 : P.lambda_fa0 * (1 + this.Hs);
      this.cClutter = det ? 0 : Math.min(P.c_clutter_max, P.k_clutter * this.Hs);
      // Error angular efectivo crece con el oleaje (balanceo de la plataforma)
      this.sigmaAng = P.sigma_ang * (1 + P.k_ola_ang * this.Hs) * D2R;
    }

    _actualizarViento(dt) {
      if (this.det) return;
      const P = this.P;
      // Ráfagas: proceso de Ornstein–Uhlenbeck discretizado exactamente
      const e = Math.exp(-dt / P.tau_rafaga);
      const s = P.sigma_rafaga * Math.sqrt(1 - e * e);
      this.rafaga[0] = this.rafaga[0] * e + s * this.rng.normal(0, 1);
      this.rafaga[1] = this.rafaga[1] * e + s * this.rng.normal(0, 1);
      this.viento[0] = this.vientoMedio[0] + this.rafaga[0];
      this.viento[1] = this.vientoMedio[1] + this.rafaga[1];
    }

    // ---------------------------------------------------------------- BUQUE
    _iniciarBuque() {
      this.dirBuque = dirRumbo(this.P.rumbo_buque);
      this.velBuque = [this.P.v_buque * this.dirBuque[0], this.P.v_buque * this.dirBuque[1]];
    }
    posBuque(t) {
      return [this.velBuque[0] * t, this.velBuque[1] * t];
    }
    /** Arfada del buque por el oleaje (onda regular de amplitud H_s/2). */
    arfada(t) {
      return 0.5 * this.Hs * Math.sin((2 * Math.PI * t) / this.P.T_ola + this.faseOla);
    }
    alturaRadar(t) {
      return this.P.h_mastil + this.arfada(t);
    }

    // ---------------------------------------------------------------- ATAQUE
    _iniciarAmenazas() {
      const P = this.P;
      const r = this.rng;
      const det = this.det;
      const N = Math.max(0, Math.round(P.N_a));
      const nr = Math.round(P.f_rasante * N);
      this.amenazas = [];
      let ib = 0;
      let ir = 0;
      for (let i = 0; i < N; i++) {
        // Composición repartida de forma uniforme dentro de la oleada
        const esRas = Math.floor(((i + 1) * nr) / N) > Math.floor((i * nr) / N);
        const idx = esRas ? ir++ : ib++;
        const tL = Math.max(0, P.t_inicio + i * P.dt_a + (det ? 0 : r.uniforme(-0.25, 0.25) * P.dt_a));
        // Geometría: en determinístico, secuencia de baja discrepancia (razón áurea)
        const u1 = det ? frac(0.5 + idx * 0.6180339887) : r.uniforme01();
        const u2 = det ? frac(0.25 + idx * 0.4142135624) : r.uniforme01();
        const rumbo = P.sector_centro + (u1 - 0.5) * P.sector_ancho;
        const a = {
          id: i + 1,
          tipo: esRas ? 'rasante' : 'balistica',
          tL,
          rumboL: (rumbo + 360) % 360,
          estado: 'ESP',
          lanzada: false,
          vuelo: false,
          s: new Float64Array(6),
          p0: [0, 0, 0],
          rcs: esRas ? P.rcs_ras : P.rcs_bal,
          track: null,
          pred: null,
          clasif: null,
          interceptor: null,
          enganches: 0,
          fallos: 0,
          pDeteccion: null,
          pInterceptacion: null,
          fallosPuntos: [],
          impacto: null,
          impactoLetal: false,
          tFin: null,
          avisoTTI: false,
          historial: [],
          rastro: [],
        };
        if (esRas) {
          a.RL = P.R_ras_min + u2 * (P.R_ras_max - P.R_ras_min);
        } else {
          a.RL = P.R_bal_min + u2 * (P.R_bal_max - P.R_bal_min);
          // Error de puntería del atacante
          if (det) {
            const perp = dirRumbo(a.rumboL + 90);
            const d = idx % 4 === 3 ? P.desvio_det : 0; // 1 de cada 4 cae fuera de la zona
            a.desvio = [perp[0] * d, perp[1] * d];
          } else {
            a.desvio = [r.normal(0, P.sigma_punteria), r.normal(0, P.sigma_punteria)];
          }
          a.dv0 = det ? 0 : r.normal(0, P.sigma_v0);
          a.delev = det ? 0 : r.normal(0, P.sigma_elev);
        }
        this.amenazas.push(a);
      }
    }

    _lanzarAmenaza(a, t) {
      const P = this.P;
      const pb = this.posBuque(t);
      const u = dirRumbo(a.rumboL);
      const L = [pb[0] + a.RL * u[0], pb[1] + a.RL * u[1]];
      if (a.tipo === 'balistica') {
        // Puntería: punto futuro del buque + desvío; se itera con la tabla de tiro
        let tof = 60;
        let sol = null;
        let obj = null;
        for (let it = 0; it < 4; it++) {
          const pf = this.posBuque(t + tof);
          obj = [pf[0] + a.desvio[0], pf[1] + a.desvio[1]];
          sol = interpolarTabla(this.tabla, Math.hypot(obj[0] - L[0], obj[1] - L[1]));
          tof = sol.tof;
        }
        // Corrección de tiro por el viento MEDIO (conocido por el atacante;
        // las ráfagas no se conocen): se simula el disparo y se desplaza la
        // mira en sentido contrario al error, dos veces.
        const e = P.elev_bal * D2R;
        let mira = obj.slice();
        let v0n = sol.v0;
        for (let it = 0; it < 2; it++) {
          const imp = this._impactoNominal(L, mira, e);
          mira = [mira[0] - (imp.p[0] - obj[0]), mira[1] - (imp.p[1] - obj[1])];
        }
        v0n = interpolarTabla(this.tabla, Math.hypot(mira[0] - L[0], mira[1] - L[1])).v0;
        const ua = dirRumbo(rumboDe(mira[0] - L[0], mira[1] - L[1]));
        const v0 = v0n * (1 + a.dv0);
        const el = (P.elev_bal + a.delev) * D2R;
        a.objetivo = obj;
        a.s.set([L[0], L[1], 0, v0 * Math.cos(el) * ua[0], v0 * Math.cos(el) * ua[1], v0 * Math.sin(el)]);
      } else {
        const ua = dirRumbo(rumboDe(pb[0] - L[0], pb[1] - L[1]));
        const f = F.factorCizalla(P.h_ras, P);
        a.s.set([L[0], L[1], P.h_ras, P.v_ras * ua[0] + this.viento[0] * f, P.v_ras * ua[1] + this.viento[1] * f, 0]);
      }
      a.lanzada = true;
      a.vuelo = true;
      this._transicionar(a, 'LANZAMIENTO', 'ND', t, `Lanzamiento (${a.tipo === 'balistica' ? 'balística' : 'rasante'}) a ${(a.RL / 1000).toFixed(1)} km`);
    }

    /** Impacto de un disparo nominal (viento medio, sin ráfagas) hacia una mira. */
    _impactoNominal(L, mira, e) {
      const P = this.P;
      const sol = interpolarTabla(this.tabla, Math.hypot(mira[0] - L[0], mira[1] - L[1]));
      const ua = dirRumbo(rumboDe(mira[0] - L[0], mira[1] - L[1]));
      const s = new Float64Array([L[0], L[1], 0, sol.v0 * Math.cos(e) * ua[0], sol.v0 * Math.cos(e) * ua[1], sol.v0 * Math.sin(e)]);
      const ctx = { P, kd: this.kdBal, wx: this.vientoMedio[0], wy: this.vientoMedio[1], viento: true };
      const h = 0.05;
      for (let t = 0; t < 900; t += h) {
        const x0 = s[0], y0 = s[1], z0 = s[2];
        F.rk4(s, h, F.derivBalistica, ctx);
        if (s[2] <= 0) {
          const f = z0 / (z0 - s[2]);
          return { p: [x0 + f * (s[0] - x0), y0 + f * (s[1] - y0)] };
        }
      }
      return { p: [s[0], s[1]] };
    }

    /**
     * Movimiento dinámico de una amenaza rasante (Ecuaciones en fisica.derivRasante):
     * calcula el rumbo de colisión con el buque (ecuación cuadrática en τ), limita
     * la tasa de giro a ±giro_ras e integra dr/dt = v, dv/dt = a con masa, área,
     * coeficiente de arrastre, densidad, gravedad, sustentación y empuje.
     */
    _moverRasante(a, t, dt) {
      const P = this.P;
      const s = a.s;
      const pb = this.posBuque(t);
      const f = F.factorCizalla(s[2], P);
      const vax = s[3] - this.viento[0] * f;
      const vay = s[4] - this.viento[1] * f;
      const actual = rumboDe(vax, vay);
      // Rumbo de colisión: |r + v_b·τ| = v_r·τ  →  ecuación cuadrática en τ
      const rx = pb[0] - s[0];
      const ry = pb[1] - s[1];
      const vb = this.velBuque;
      const A = vb[0] * vb[0] + vb[1] * vb[1] - P.v_ras * P.v_ras;
      const B = 2 * (rx * vb[0] + ry * vb[1]);
      const C = rx * rx + ry * ry;
      let tau = 0;
      if (Math.abs(A) < 1e-9) tau = B < 0 ? -C / B : 0;
      else {
        const disc = B * B - 4 * A * C;
        if (disc >= 0) {
          const r1 = (-B - Math.sqrt(disc)) / (2 * A);
          const r2 = (-B + Math.sqrt(disc)) / (2 * A);
          tau = Math.max(r1, r2) > 0 ? (Math.min(r1, r2) > 0 ? Math.min(r1, r2) : Math.max(r1, r2)) : 0;
        }
      }
      const deseado = rumboDe(rx + vb[0] * tau, ry + vb[1] * tau);
      let err = deseado - actual;
      if (err > 180) err -= 360;
      if (err < -180) err += 360;
      const maxGiro = P.giro_ras * dt;
      const dPsi = Math.max(-maxGiro, Math.min(maxGiro, err));
      const omega = (dPsi * D2R) / dt;
      const u = dirRumbo(actual);
      const ctxRas = {
        P,
        kd: this.kdRas,
        wx: this.viento[0],
        wy: this.viento[1],
        ux: u[0],
        uy: u[1],
        omega,
      };
      this.integrar(s, dt, F.derivRasante, ctxRas);
    }

    // ---------------------------------------------------------------- DEFENSA
    _iniciarDefensa() {
      this.inventario = this.P.N_int;
      this.lanzadores = new Array(Math.max(1, Math.round(this.P.n_lanz))).fill(0);
      this.interceptores = [];
      this.pendientes = [];
      this.tracksFalsos = [];
      this.barridoActual = -1;
      this.sigInterceptor = 1;
      this.anguloHaz = 0;
    }

    capacidadUsada() {
      let n = this.tracksFalsos.length;
      for (const a of this.amenazas) if (a.track) n++;
      return n;
    }

    canalesOcupados() {
      return this.interceptores.length + this.pendientes.length;
    }

    // --- Radar ---------------------------------------------------------------
    _radar(t, dt) {
      const P = this.P;
      const r = this.rng;
      const T = P.T_barrido;
      const b0 = frac(t / T) * 360;
      const barrido = (360 * dt) / T;
      this.anguloHaz = b0;
      const nb = Math.floor(t / T);
      if (nb !== this.barridoActual) {
        this.barridoActual = nb;
        this.tracksFalsos = this.tracksFalsos.filter((f) => f.tFin > t);
        if (!this.det) {
          const n = r.poisson(this.lambdaFA);
          this.est.falsasAlarmas += n;
          for (let i = 0; i < n; i++) {
            if (this.capacidadUsada() < P.C_track) {
              this.tracksFalsos.push({ tFin: t + P.t_falsa, rumbo: r.uniforme(0, 360), R: r.uniforme(2000, 0.5 * P.R_inst) });
            }
          }
        }
      }
      const pb = this.posBuque(t);
      const hr = this.alturaRadar(t);
      for (const a of this.amenazas) {
        if (!a.vuelo) continue;
        const dx = a.s[0] - pb[0];
        const dy = a.s[1] - pb[1];
        const rum = rumboDe(dx, dy);
        let dif = rum - b0;
        if (dif < 0) dif += 360;
        if (dif >= barrido) continue; // el haz no pasa por la amenaza en este paso
        const Rh = Math.hypot(dx, dy);
        const dz = a.s[2] - hr;
        const R = Math.hypot(Rh, dz);
        const Rmax = Math.min(P.R_inst, P.R_ref * Math.pow(a.rcs, 0.25));
        const dHor = F.horizonte(hr, a.s[2], P);
        a.enCobertura = R <= Rmax && Rh <= dHor;
        let detectada = false;
        if (a.enCobertura) {
          const pd = P.Pd0 * (1 - this.cClutter * Math.exp(-Math.max(a.s[2], 0) / P.h_clutter));
          detectada = this.det ? true : r.bernoulli(pd);
        }
        if (detectada) this._medicion(a, t, pb, hr, R, rum, dz);
        else this._sinDeteccion(a, t);
      }
    }

    _medicion(a, t, pb, hr, R, rum, dz) {
      const P = this.P;
      const r = this.rng;
      let Rm = R;
      let az = rum * D2R;
      let el = Math.asin(Math.max(-1, Math.min(1, dz / R)));
      if (!this.det) {
        Rm += r.normal(0, P.sigma_r);
        az += r.normal(0, this.sigmaAng);
        el += r.normal(0, this.sigmaAng);
      }
      const ch = Rm * Math.cos(el);
      const z = [pb[0] + ch * Math.sin(az), pb[1] + ch * Math.cos(az), hr + Rm * Math.sin(el)];
      if (!a.track) {
        if (this.capacidadUsada() >= P.C_track) {
          this.est.rechazosCapacidad++;
          this._evento(t, `Radar saturado: amenaza ${a.id} detectada sin capacidad de track`);
          return;
        }
        a.track = { x: z, v: null, tUpd: t, hits: 1, fallos: 0, alturas: [[t, z[2]]], perfil: 'balistico' };
        if (!a.pDeteccion) a.pDeteccion = [a.s[0], a.s[1], a.s[2]];
        if (a.estado === 'ND') this._transicionar(a, 'DETECCION_INICIAL', 'RAS', t, 'Primera detección: se abre track');
        return;
      }
      const tr = a.track;
      tr.fallos = 0;
      const h = t - tr.tUpd;
      if (h <= 0) return;
      tr.alturas.push([t, z[2]]);
      if (tr.alturas.length > 5) tr.alturas.shift();
      tr.perfil = this._clasificarPerfil(tr.alturas);
      if (tr.v === null) {
        tr.v = [(z[0] - tr.x[0]) / h, (z[1] - tr.x[1]) / h, (z[2] - tr.x[2]) / h];
        tr.x = z;
      } else {
        // Filtro α–β con predicción de caída libre para el perfil balístico
        const ag = this.perfil(tr) === 'balistico' ? -P.g : 0;
        const xp = [tr.x[0] + tr.v[0] * h, tr.x[1] + tr.v[1] * h, tr.x[2] + tr.v[2] * h + 0.5 * ag * h * h];
        const vp = [tr.v[0], tr.v[1], tr.v[2] + ag * h];
        for (let i = 0; i < 3; i++) {
          const res = z[i] - xp[i];
          tr.x[i] = xp[i] + P.alfa_f * res;
          tr.v[i] = vp[i] + (P.beta_f * res) / h;
        }
      }
      if (tr.perfil === 'rasante') {
        // Vuelo nivelado: la altura se estima con el promedio de las medidas
        tr.x[2] = tr.alturas.reduce((s, q) => s + q[1], 0) / tr.alturas.length;
        tr.v[2] = 0;
      }
      tr.tUpd = t;
      tr.hits++;
      if (tr.v === null) return;
      if (a.estado === 'RAS' && tr.hits >= P.n_conf) {
        this._evaluar(a);
        this._transicionar(a, 'CONFIRMACION_TRACK', 'EVA', t, `Evaluada ${a.clasif} (TTI ${(a.pred.tImp - t).toFixed(1)} s)`);
      } else if (a.estado === 'ND' && tr.hits >= P.n_conf) {
        this._evaluar(a);
        this._transicionar(a, 'RECONFIRMACION_TRACK', 'EVA', t, `Re-evaluada ${a.clasif}`);
      } else if (a.estado === 'EVA' || a.estado === 'ENG' || a.estado === 'FAL') {
        const antes = a.clasif;
        this._evaluar(a);
        if (antes !== a.clasif) this._evento(t, `Amenaza ${a.id} reclasificada: ${antes} → ${a.clasif}`);
        if (a.estado === 'FAL' && a.clasif === 'inocua') {
          this._transicionar(a, 'RECLASIFICACION_INOCUA', 'EVA', t, 'Reclasificada como inocua tras fallo');
        }
      }
    }

    _sinDeteccion(a, t) {
      if (!a.track) return;
      a.track.fallos++;
      if (a.track.fallos >= this.P.n_perdida) {
        a.track = null;
        this.est.perdidasTrack++;
        if (a.estado === 'RAS' || a.estado === 'EVA' || a.estado === 'FAL') {
          a.pred = null;
          a.clasif = null;
          this._transicionar(a, 'PERDIDA_TRACK', 'ND', t, 'Pérdida de track');
        } else {
          this._evento(t, `Amenaza ${a.id}: track perdido durante el enganche`);
        }
      }
    }

    /**
     * Perfil de vuelo a partir de las últimas alturas medidas: rasante si la
     * altura media es menor que h_ras* y la pendiente (mínimos cuadrados)
     * es menor que 50 m/s en valor absoluto.
     */
    _clasificarPerfil(alturas) {
      const n = alturas.length;
      if (n < 2) return 'balistico';
      let st = 0, sz = 0;
      for (const q of alturas) { st += q[0]; sz += q[1]; }
      const mt = st / n;
      const mz = sz / n;
      let num = 0, den = 0;
      for (const q of alturas) { num += (q[0] - mt) * (q[1] - mz); den += (q[0] - mt) * (q[0] - mt); }
      const pendiente = den > 0 ? num / den : 0;
      return mz < this.P.h_umbral_ras && Math.abs(pendiente) < 50 ? 'rasante' : 'balistico';
    }

    /** Perfil estimado del track. */
    perfil(tr) {
      return tr.perfil || 'balistico';
    }

    /** Predicción de trayectoria y punto de impacto desde el track (evaluación). */
    _evaluar(a) {
      const P = this.P;
      const tr = a.track;
      const perfil = this.perfil(tr);
      const pts = [];
      let tImp;
      let pImp;
      if (perfil === 'rasante') {
        // Movimiento rectilíneo uniforme: punto de máximo acercamiento al buque
        const pb = this.posBuque(tr.tUpd);
        const rx = tr.x[0] - pb[0];
        const ry = tr.x[1] - pb[1];
        const vx = tr.v[0] - this.velBuque[0];
        const vy = tr.v[1] - this.velBuque[1];
        const vv = vx * vx + vy * vy;
        let tc = vv > 1e-9 ? Math.max(0, -(rx * vx + ry * vy) / vv) : 0;
        tc = Math.min(tc, 600);
        for (let tau = 0; tau < tc; tau += P.dt_pred) {
          pts.push([tr.tUpd + tau, tr.x[0] + tr.v[0] * tau, tr.x[1] + tr.v[1] * tau, tr.x[2]]);
        }
        pImp = [tr.x[0] + tr.v[0] * tc, tr.x[1] + tr.v[1] * tc, tr.x[2]];
        tImp = tr.tUpd + tc;
        pts.push([tImp, pImp[0], pImp[1], pImp[2]]);
      } else {
        // Proyectil con gravedad y arrastre (coeficiente nominal conocido, sin viento)
        const s = new Float64Array([tr.x[0], tr.x[1], tr.x[2], tr.v[0], tr.v[1], tr.v[2]]);
        const ctx = { P, kd: this.kdBal, wx: 0, wy: 0, viento: false };
        const h = P.dt_pred;
        let tau = 0;
        pts.push([tr.tUpd, s[0], s[1], s[2]]);
        while (tau < 600) {
          const x0 = s[0];
          const y0 = s[1];
          const z0 = s[2];
          F.rk4(s, h, F.derivBalistica, ctx);
          tau += h;
          if (s[2] <= 0) {
            const f = z0 / (z0 - s[2]);
            pImp = [x0 + f * (s[0] - x0), y0 + f * (s[1] - y0), 0];
            tImp = tr.tUpd + tau - h + f * h;
            pts.push([tImp, pImp[0], pImp[1], 0]);
            break;
          }
          pts.push([tr.tUpd + tau, s[0], s[1], s[2]]);
        }
        if (!pImp) {
          const u = pts[pts.length - 1];
          pImp = [u[1], u[2], u[3]];
          tImp = u[0];
        }
      }
      const pb = this.posBuque(tImp);
      const miss = Math.hypot(pImp[0] - pb[0], pImp[1] - pb[1]);
      a.pred = { perfil, pts, tImp, pImp, miss };
      a.clasif = miss <= P.R_eval ? 'letal' : 'inocua';
    }

    /**
     * Punto de intercepción predicho (PIP): primer punto de la trayectoria
     * predicha alcanzable por un interceptor lanzado tras la latencia.
     */
    _pip(a, t) {
      const P = this.P;
      if (!a.pred) return null;
      const tl = t + P.tau_fc;
      const pb = this.posBuque(tl);
      const L = [pb[0], pb[1], P.h_lanz];
      // Punto de encuentro: primer punto de la trayectoria al que el interceptor
      // llega a tiempo (tl + d/v_i ≤ t_k). Si ese punto está fuera del alcance
      // R_PIP, todavía no hay solución y el control de fuego espera.
      for (const q of a.pred.pts) {
        if (q[0] < tl + 0.5) continue;
        const d = Math.hypot(q[1] - L[0], q[2] - L[1], q[3] - L[2]);
        if (tl + d / P.v_int <= q[0]) {
          return d <= P.R_pip_max ? { t: q[0], p: [q[1], q[2], q[3]], d } : null;
        }
      }
      return null;
    }

    // --- Control de fuego ----------------------------------------------------
    _controlFuego(t) {
      const P = this.P;
      const cand = [];
      for (const a of this.amenazas) {
        if (!a.vuelo || (a.estado !== 'EVA' && a.estado !== 'FAL') || a.clasif !== 'letal' || !a.pred) continue;
        const tti = a.pred.tImp - t;
        if (tti < P.TTI_min) {
          if (!a.avisoTTI) {
            a.avisoTTI = true;
            this.est.descartesTTI++;
            this._evento(t, `Amenaza ${a.id}: TTI ${tti.toFixed(1)} s < umbral, sin enganche`);
          }
          continue;
        }
        const pip = this._pip(a, t);
        if (pip) cand.push({ a, tti, pip });
      }
      cand.sort((x, y) => x.tti - y.tti); // prioridad: la más urgente primero
      for (const c of cand) {
        if (this.inventario <= 0) break;
        if (this.canalesOcupados() >= P.C_canal) break;
        const il = this.lanzadores.findIndex((tl) => tl <= t);
        if (il < 0) break;
        this.inventario--;
        this.lanzadores[il] = t + P.tau_fc + P.t_recarga;
        this.pendientes.push({ a: c.a, tL: t + P.tau_fc, lanzador: il, pip: c.pip.p.slice() });
        c.a.enganches++;
        const esReenganche = c.a.estado === 'FAL' || c.a.enganches > 1;
        if (c.a.enganches > 1) this.est.reenganches++;
        this._transicionar(
          c.a,
          esReenganche ? 'REENGANCHE' : 'ASIGNACION_INTERCEPTOR',
          'ENG',
          t,
          `${esReenganche ? 'Re-enganche: i' : 'I'}nterceptor asignado desde lanzador ${il + 1} (TTI ${c.tti.toFixed(1)} s)`
        );
      }
    }

    _procesarPendientes(t) {
      const P = this.P;
      for (let i = this.pendientes.length - 1; i >= 0; i--) {
        const q = this.pendientes[i];
        if (q.tL > t) continue;
        this.pendientes.splice(i, 1);
        const a = q.a;
        if (!a.vuelo) {
          this.inventario++; // la amenaza terminó antes del disparo: no se gasta
          continue;
        }
        const pb = this.posBuque(t);
        const p = [pb[0], pb[1], P.h_lanz];
        const pip = this._pip(a, t - P.tau_fc);
        const obj = pip ? pip.p : this._estimacion(a, t).p;
        const d = Math.hypot(obj[0] - p[0], obj[1] - p[1], obj[2] - p[2]) || 1;
        const v = [(P.v_int * (obj[0] - p[0])) / d, (P.v_int * (obj[1] - p[1])) / d, (P.v_int * (obj[2] - p[2])) / d];
        const it = { id: this.sigInterceptor++, a, p, v, p0: p.slice(), tL: t, dAnt: Infinity, pip: obj.slice(), rastro: [] };
        this.interceptores.push(it);
        a.interceptor = it;
        this.est.interceptoresLanzados++;
        this._evento(t, `Interceptor ${it.id} lanzado contra amenaza ${a.id}`);
      }
    }

    /** Estimación de la posición y velocidad de la amenaza que usa el interceptor. */
    _estimacion(a, t) {
      const P = this.P;
      const it = a.interceptor;
      if (it) {
        const dReal = Math.hypot(a.s[0] - it.p[0], a.s[1] - it.p[1], a.s[2] - it.p[2]);
        if (dReal <= P.R_buscador) {
          // Seguimiento propio en la fase final
          const r = this.rng;
          const sg = this.det ? 0 : P.sigma_buscador;
          return {
            p: [a.s[0] + (sg ? r.normal(0, sg) : 0), a.s[1] + (sg ? r.normal(0, sg) : 0), a.s[2] + (sg ? r.normal(0, sg) : 0)],
            v: [a.s[3], a.s[4], a.s[5]],
          };
        }
      }
      if (a.track && a.track.v) {
        const tr = a.track;
        const h = t - tr.tUpd;
        if (this.perfil(tr) === 'rasante') {
          // Perfil rasante: vuelo nivelado, se ignora el ruido vertical
          return { p: [tr.x[0] + tr.v[0] * h, tr.x[1] + tr.v[1] * h, Math.max(1, tr.x[2])], v: [tr.v[0], tr.v[1], 0] };
        }
        const ag = -P.g;
        return {
          p: [tr.x[0] + tr.v[0] * h, tr.x[1] + tr.v[1] * h, tr.x[2] + tr.v[2] * h + 0.5 * ag * h * h],
          v: [tr.v[0], tr.v[1], tr.v[2] + ag * h],
        };
      }
      if (a.pred) {
        // Sin track: se usa la última trayectoria predicha
        const pts = a.pred.pts;
        let q = pts[pts.length - 1];
        for (const x of pts) if (x[0] >= t) { q = x; break; }
        return { p: [q[1], q[2], q[3]], v: [0, 0, 0] };
      }
      return { p: [a.s[0], a.s[1], a.s[2]], v: [a.s[3], a.s[4], a.s[5]] };
    }

    /**
     * Regla de juego del interceptor: rapidez constante, rumbo hacia el punto
     * anticipado (estimación + velocidad·t_go) con un giro máximo por segundo.
     */
    _moverInterceptor(it, t, dt) {
      const P = this.P;
      const e = this._estimacion(it.a, t);
      const dx = e.p[0] - it.p[0];
      const dy = e.p[1] - it.p[1];
      const dz = e.p[2] - it.p[2];
      const tgo = Math.hypot(dx, dy, dz) / P.v_int;
      const ax = dx + e.v[0] * tgo;
      const ay = dy + e.v[1] * tgo;
      const az = dz + e.v[2] * tgo;
      it.pip = [it.p[0] + ax, it.p[1] + ay, Math.max(1, it.p[2] + az)];
      const na = Math.hypot(ax, ay, az) || 1;
      const nv = Math.hypot(it.v[0], it.v[1], it.v[2]) || 1;
      const u = [it.v[0] / nv, it.v[1] / nv, it.v[2] / nv];
      const w = [ax / na, ay / na, az / na];
      const cosang = Math.max(-1, Math.min(1, u[0] * w[0] + u[1] * w[1] + u[2] * w[2]));
      const ang = Math.acos(cosang);
      const maxAng = P.giro_int * D2R * dt;
      let nd;
      if (ang <= maxAng || ang < 1e-9) {
        nd = w;
      } else {
        // Rotación limitada dentro del plano (u, w)
        const f = Math.sin(maxAng) / Math.sin(ang);
        const g0 = Math.sin(ang - maxAng) / Math.sin(ang);
        nd = [g0 * u[0] + f * w[0], g0 * u[1] + f * w[1], g0 * u[2] + f * w[2]];
        const n = Math.hypot(nd[0], nd[1], nd[2]) || 1;
        nd = [nd[0] / n, nd[1] / n, nd[2] / n];
      }
      it.p0 = it.p.slice();
      it.v = [P.v_int * nd[0], P.v_int * nd[1], P.v_int * nd[2]];
      // Regla de juego: el interceptor no puede volar por debajo de 1 m sobre el agua
      it.p = [it.p[0] + it.v[0] * dt, it.p[1] + it.v[1] * dt, Math.max(1, it.p[2] + it.v[2] * dt)];
    }

    /** Distancia mínima entre interceptor y amenaza durante el paso (movimiento lineal). */
    static distanciaMinima(pi0, pi1, pa0, pa1) {
      const r0 = [pa0[0] - pi0[0], pa0[1] - pi0[1], pa0[2] - pi0[2]];
      const r1 = [pa1[0] - pi1[0], pa1[1] - pi1[1], pa1[2] - pi1[2]];
      const dr = [r1[0] - r0[0], r1[1] - r0[1], r1[2] - r0[2]];
      const dd = dr[0] * dr[0] + dr[1] * dr[1] + dr[2] * dr[2];
      let s = dd > 1e-12 ? -(r0[0] * dr[0] + r0[1] * dr[1] + r0[2] * dr[2]) / dd : 0;
      s = Math.max(0, Math.min(1, s));
      return Math.hypot(r0[0] + s * dr[0], r0[1] + s * dr[1], r0[2] + s * dr[2]);
    }

    _resolverInterceptor(it, t) {
      const P = this.P;
      const a = it.a;
      const dmin = Simulacion.distanciaMinima(it.p0, it.p, a.p0, [a.s[0], a.s[1], a.s[2]]);
      const dAct = Math.hypot(a.s[0] - it.p[0], a.s[1] - it.p[1], a.s[2] - it.p[2]);
      let resultado = null;
      if (dmin <= P.r_captura) {
        const exito = this.det ? P.p_exito >= 0.5 : this.rng.bernoulli(P.p_exito);
        resultado = exito ? 'exito' : 'captura_fallida';
      } else if (dAct > it.dAnt && it.dAnt < 3 * P.v_int * P.dt + P.r_captura * 5) {
        resultado = 'pasada';
      } else if (t - it.tL > P.t_vida) {
        resultado = 'autodestruccion';
      }
      it.dAnt = dAct;
      if (!resultado) return false;
      a.interceptor = null;
      if (resultado === 'exito') {
        a.vuelo = false;
        a.tFin = t;
        a.pInterceptacion = [a.s[0], a.s[1], a.s[2]];
        this.est.neutralizadas++;
        this._transicionar(a, 'INTERCEPCION_EXITOSA', 'NEU', t, `Neutralizada por interceptor ${it.id} (d = ${dmin.toFixed(1)} m)`);
      } else {
        a.fallos++;
        if (this.registrar) a.fallosPuntos.push({ p: it.p.slice(), motivo: resultado, t });
        if (resultado === 'captura_fallida') this.est.capturasFallidas++;
        else if (resultado === 'pasada') this.est.pasadas++;
        else this.est.autodestruccion++;
        const motivo = { captura_fallida: 'captura sin éxito', pasada: 'pasada sin captura', autodestruccion: 'autodestrucción' }[resultado];
        if (a.track) {
          a.avisoTTI = false;
          this._transicionar(a, 'FALLO_INTERCEPTOR', 'FAL', t, `Fallo del interceptor ${it.id} (${motivo}): re-enganche posible`);
        } else {
          a.pred = null;
          a.clasif = null;
          this._transicionar(a, 'FALLO_SIN_TRACK', 'ND', t, `Fallo del interceptor ${it.id} (${motivo}) sin track`);
        }
      }
      return true;
    }

    _impacto(a, t, p) {
      const P = this.P;
      const pb = this.posBuque(t);
      const d = Math.hypot(p[0] - pb[0], p[1] - pb[1]);
      a.vuelo = false;
      a.tFin = t;
      a.impacto = p;
      a.impactoLetal = a.tipo === 'rasante' ? d <= P.R_casco * 1.0001 : d <= P.R_letal;
      if (a.impactoLetal) {
        this.est.impactosLetales++;
        if (a.clasif === 'inocua') this.est.erroresClasificacion++;
        if (a.enganches === 0) this.est.letalesNoEnganchadas++;
      } else {
        this.est.impactosInocuos++;
      }
      // El interceptor asignado ya no tiene blanco
      this.interceptores = this.interceptores.filter((it) => it.a !== a);
      a.interceptor = null;
      this._transicionar(a, 'IMPACTO', 'IMP', t, `${a.impactoLetal ? 'Impacto LETAL sobre el buque' : 'Impacto inocuo en el mar'} a ${d.toFixed(0)} m`);
    }

    // ---------------------------------------------------------------- PASO
    paso() {
      if (this.fin) return;
      const P = this.P;
      const dt = P.dt;
      const t = this.t;

      // 1. Lanzamiento de las amenazas programadas
      for (const a of this.amenazas) if (!a.lanzada && t >= a.tL) this._lanzarAmenaza(a, t);
      // 2. Ambiente
      this._actualizarViento(dt);
      // 3. Radar: barrido, detección, seguimiento y evaluación
      this._radar(t, dt);
      // 4. Control de fuego (cada T_fc) y disparos cuya latencia ya se cumplió
      if (this.k % this.kfc === 0) this._controlFuego(t);
      this._procesarPendientes(t);
      // 5. Movimiento de amenazas (paso a paso)
      const ctx = { P, kd: this.kdBal, wx: this.viento[0], wy: this.viento[1], viento: true };
      for (const a of this.amenazas) {
        if (!a.vuelo) continue;
        a.p0 = [a.s[0], a.s[1], a.s[2]];
        if (a.tipo === 'balistica') {
          this.integrar(a.s, dt, F.derivBalistica, ctx);
        } else {
          this._moverRasante(a, t, dt);
        }
      }
      // 6. Movimiento de interceptores y resolución de capturas
      for (let i = this.interceptores.length - 1; i >= 0; i--) {
        const it = this.interceptores[i];
        this._moverInterceptor(it, t, dt);
        if (this._resolverInterceptor(it, t + dt)) this.interceptores.splice(i, 1);
      }
      // 7. Condiciones de terminación de cada amenaza
      const t1 = t + dt;
      for (const a of this.amenazas) {
        if (!a.vuelo) continue;
        if (a.tipo === 'balistica') {
          if (a.s[2] <= 0) {
            const z0 = a.p0[2];
            const f = z0 / (z0 - a.s[2] || 1);
            this._impacto(a, t1, [a.p0[0] + f * (a.s[0] - a.p0[0]), a.p0[1] + f * (a.s[1] - a.p0[1]), 0]);
          }
        } else {
          const pb = this.posBuque(t1);
          if (Math.hypot(a.s[0] - pb[0], a.s[1] - pb[1]) <= P.R_casco) this._impacto(a, t1, [a.s[0], a.s[1], a.s[2]]);
        }
      }
      // 8. Rastros para la interfaz
      if (this.registrar && this.k % 10 === 0) {
        for (const a of this.amenazas) if (a.vuelo) a.rastro.push([a.s[0], a.s[1], a.s[2]]);
        for (const it of this.interceptores) it.rastro.push(it.p.slice());
      }

      this.t = t1;
      this.k++;
      const todas = this.amenazas.every((a) => a.lanzada && !a.vuelo);
      if ((todas && this.interceptores.length === 0 && this.pendientes.length === 0) || this.t >= P.t_max) {
        this._finalizar();
      }
    }

    _finalizar() {
      this.fin = true;
      const P = this.P;
      // Las amenazas aún en vuelo al llegar a t_max se cuentan como no resueltas
      const noResueltas = this.amenazas.filter((a) => a.vuelo).length;
      this.resultado = Object.assign({}, this.est, {
        sobrevive: this.est.impactosLetales < P.impactos_hundimiento,
        N_a: this.amenazas.length,
        noResueltas,
        interceptoresRestantes: this.inventario,
        tFin: this.t,
        Hs: this.Hs,
        viento: this.vientoVel,
      });
      this._evento(this.t, this.resultado.sobrevive ? 'Fin: el buque SOBREVIVE' : `Fin: el buque queda fuera de combate (${this.est.impactosLetales} impactos letales)`);
    }

    /** Ejecuta la simulación hasta el final y devuelve el resultado. */
    correr() {
      while (!this.fin) this.paso();
      return this.resultado;
    }

    // ---------------------------------------------------------------- utilidades
    _transicionar(a, evento, nuevo, t, motivo) {
      const anterior = a.estado;
      const regla = TRANSICIONES.find((r) => r.estadoActual === anterior && r.evento === evento && r.nuevoEstado === nuevo);
      a.estado = nuevo;
      if (this.registrar) {
        a.historial.push({ t, de: anterior, a: nuevo, evento, regla: regla ? regla.id : '—', motivo });
        this._evento(t, `Amenaza ${a.id}: ${NOMBRE_ESTADO[anterior]} → ${NOMBRE_ESTADO[nuevo]} [${evento}]. ${motivo}`);
      }
    }
    _cambio(a, nuevo, t, motivo) {
      this._transicionar(a, 'CAMBIO', nuevo, t, motivo);
    }
    _evento(t, texto) {
      if (this.registrar) this.eventos.push({ t, texto });
    }
  }

  CH.Simulacion = Simulacion;
  CH.NOMBRE_ESTADO = NOMBRE_ESTADO;
  CH.TRANSICIONES = TRANSICIONES;
  CH.util = { dirRumbo, rumboDe, tablaTiro, interpolarTabla };
})(typeof globalThis !== 'undefined' ? globalThis : this);
