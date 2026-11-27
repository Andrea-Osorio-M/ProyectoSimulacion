/* ==========================================================================
 * experimentos.js — Genera todos los resultados del documento de referencia
 * Uso:  node tools/experimentos.js [validacion|deterministico|mc|curva|sensibilidad|todo]
 * Usa exactamente el mismo motor (js/*.js) que el aplicativo.
 * Salidas en resultados/ (JSON y CSV).
 * ========================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const CH = require('./cargar.js');
const F = CH.fisica;

const OUT = path.join(__dirname, '..', 'resultados');
fs.mkdirSync(OUT, { recursive: true });
const SEMILLA_MC = 1000;

function guardar(nombre, obj) {
  fs.writeFileSync(path.join(OUT, nombre), JSON.stringify(obj, null, 2));
  console.log('  →', nombre);
}
function guardarCSV(nombre, filas) {
  const cab = Object.keys(filas[0]);
  const txt = [cab.join(',')].concat(filas.map((f) => cab.map((c) => f[c]).join(','))).join('\n');
  fs.writeFileSync(path.join(OUT, nombre), txt);
  console.log('  →', nombre);
}

// ---------------------------------------------------------------- VALIDACIÓN
function validacion() {
  console.log('Validación determinística del integrador');
  const P = CH.config.porDefecto();
  const pasos = [0.2, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001];

  // (a) Tiro parabólico en el vacío: x = v0 cosθ t, z = v0 sinθ t − g t²/2
  const v0 = 300;
  const th = (45 * Math.PI) / 180;
  const T = (2 * v0 * Math.sin(th)) / P.g;
  const Rana = (v0 * v0 * Math.sin(2 * th)) / P.g;
  const zmaxAna = (v0 * v0 * Math.sin(th) ** 2) / (2 * P.g);
  const ctxVacio = { P, kd: 0, wx: 0, wy: 0, viento: false };
  const tablaA = [];
  for (const metodo of ['rk4', 'euler']) {
    for (const h of pasos) {
      const s = new Float64Array([0, 0, 0, 0, v0 * Math.cos(th), v0 * Math.sin(th)]);
      const integ = metodo === 'rk4' ? F.rk4 : F.euler;
      let t = 0;
      let errMax = 0;
      let zmax = 0;
      let alcance = NaN;
      while (true) {
        const y0 = s[1];
        const z0 = s[2];
        integ(s, h, F.derivBalistica, ctxVacio);
        t += h;
        zmax = Math.max(zmax, s[2]);
        if (s[2] <= 0) {
          const f = z0 / (z0 - s[2]);
          alcance = y0 + f * (s[1] - y0);
          break;
        }
        const ya = v0 * Math.cos(th) * t;
        const za = v0 * Math.sin(th) * t - 0.5 * P.g * t * t;
        errMax = Math.max(errMax, Math.hypot(s[1] - ya, s[2] - za));
      }
      tablaA.push({ caso: 'vacio', metodo, dt: h, error_pos_max_m: errMax, error_alcance_m: Math.abs(alcance - Rana), error_altura_max_m: Math.abs(zmax - zmaxAna) });
    }
  }

  // (b) Caída vertical con arrastre cuadrático y densidad constante:
  //     v(t) = −v_t tanh(g t / v_t),  z(t) = z0 − (v_t²/g) ln cosh(g t / v_t)
  const Pc = Object.assign({}, P, { H_rho: 1e15 });
  const kd = F.kArrastre(P.Cd_bal, P.d_bal, P.m_bal);
  const vt = Math.sqrt(P.g / (kd * P.rho0));
  const z0 = 10000;
  const tf = 30;
  const zAna = z0 - ((vt * vt) / P.g) * Math.log(Math.cosh((P.g * tf) / vt));
  const vAna = -vt * Math.tanh((P.g * tf) / vt);
  const ctxArr = { P: Pc, kd, wx: 0, wy: 0, viento: false };
  const tablaB = [];
  const pasosB = [2, 1, 0.5, 0.25, 0.2, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001];
  for (const metodo of ['rk4', 'euler']) {
    for (const h of pasosB) {
      const s = new Float64Array([0, 0, z0, 0, 0, 0]);
      const integ = metodo === 'rk4' ? F.rk4 : F.euler;
      const n = Math.round(tf / h);
      for (let i = 0; i < n; i++) integ(s, h, F.derivBalistica, ctxArr);
      tablaB.push({ caso: 'arrastre', metodo, dt: h, error_z_m: Math.abs(s[2] - zAna), error_v_ms: Math.abs(s[5] - vAna) });
    }
  }
  // Orden de convergencia observado: pendiente de log(error) vs log(dt)
  function orden(tab, campo, metodo) {
    const f = tab.filter((r) => r.metodo === metodo && r[campo] > 1e-11);
    const xs = f.map((r) => Math.log(r.dt));
    const ys = f.map((r) => Math.log(r[campo]));
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const my = ys.reduce((a, b) => a + b, 0) / ys.length;
    let num = 0, den = 0;
    for (let i = 0; i < xs.length; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
    return num / den;
  }
  const resumen = {
    vacio: { v0, theta_deg: 45, T_vuelo_s: T, alcance_analitico_m: Rana, altura_max_analitica_m: zmaxAna },
    arrastre: { kd, v_terminal_ms: vt, z0, tf, z_analitica_m: zAna, v_analitica_ms: vAna,
      orden_rk4: orden(tablaB.filter((r) => r.dt >= 0.2), 'error_z_m', 'rk4'), orden_euler: orden(tablaB, 'error_z_m', 'euler') },
    orden_euler_vacio: orden(tablaA, 'error_pos_max_m', 'euler'),
  };

  // (c) Sensibilidad del resultado completo al paso Δt (Monte Carlo, N_a = 10)
  const tablaC = [];
  for (const h of [0.05, 0.02, 0.01]) {
    const t0 = Date.now();
    const s = CH.mc.resumir(CH.mc.correrLote({ N_a: 10, dt: h }, 300, SEMILLA_MC));
    tablaC.push({ dt: h, supervivencia: s.supervivencia, ic_lo: s.ic_lo, ic_hi: s.ic_hi, neutralizadas_media: s.neutralizadas_media, ms_por_corrida: (Date.now() - t0) / 300 });
    console.log('   dt', h, s.supervivencia, ((Date.now() - t0) / 300).toFixed(1), 'ms/corrida');
  }
  guardarCSV('validacion_vacio.csv', tablaA);
  guardarCSV('validacion_arrastre.csv', tablaB);
  guardarCSV('validacion_dt_simulacion.csv', tablaC);
  guardar('validacion_resumen.json', resumen);
  console.log(resumen);
}

// ---------------------------------------------------------------- DETERMINÍSTICO
function deterministico() {
  console.log('Corridas determinísticas');
  const filas = [];
  const trazas = {};
  for (const Na of [5, 10, 20]) {
    const sim = new CH.Simulacion({ modo: 'deterministico', N_a: Na }, { registrar: true });
    const r = sim.correr();
    filas.push(Object.assign({ N_a: Na }, r));
    trazas[Na] = {
      eventos: sim.eventos.map((e) => ({ t: +e.t.toFixed(2), texto: e.texto })),
      amenazas: sim.amenazas.map((a) => ({ id: a.id, tipo: a.tipo, estadoFinal: a.estado, clasif: a.clasif, enganches: a.enganches, impactoLetal: a.impactoLetal, historial: a.historial.map((h) => ({ t: +h.t.toFixed(2), de: h.de, a: h.a, motivo: h.motivo })) })),
    };
  }
  guardarCSV('deterministico.csv', filas);
  guardar('deterministico_trazas.json', trazas);
  console.table(filas.map((f) => ({ N_a: f.N_a, sobrevive: f.sobrevive, letales: f.impactosLetales, inocuos: f.impactosInocuos, neutralizadas: f.neutralizadas, interceptores: f.interceptoresLanzados })));
}

// ---------------------------------------------------------------- MONTE CARLO
function montecarlo() {
  const N = 1000;
  console.log(`Monte Carlo: N = ${N} corridas por nivel`);
  const resumenes = [];
  const todas = [];
  for (const Na of [5, 10, 20]) {
    const t0 = Date.now();
    const res = CH.mc.correrLote({ N_a: Na }, N, SEMILLA_MC);
    const s = CH.mc.resumir(res);
    // Convergencia del estimador con N creciente
    let k = 0;
    s.convergencia = res.map((r, i) => {
      if (r.sobrevive) k++;
      const w = CH.mc.wilson(k, i + 1);
      return [i + 1, w.p, w.lo, w.hi];
    }).filter((_, i) => (i + 1) % 10 === 0);
    // Distribución de impactos letales
    const hist = {};
    for (const r of res) hist[r.impactosLetales] = (hist[r.impactosLetales] || 0) + 1;
    s.histogramaLetales = hist;
    resumenes.push(Object.assign({ N_a: Na }, s));
    res.forEach((r, i) => todas.push({ N_a: Na, corrida: i, semilla: SEMILLA_MC + i, sobrevive: r.sobrevive ? 1 : 0, letales: r.impactosLetales, inocuos: r.impactosInocuos, neutralizadas: r.neutralizadas, interceptores: r.interceptoresLanzados, reenganches: r.reenganches, rechazos: r.rechazosCapacidad, descartesTTI: r.descartesTTI, Hs: r.Hs.toFixed(3), viento: r.viento.toFixed(2) }));
    console.log(`   N_a=${Na}: S=${(s.supervivencia * 100).toFixed(1)} % IC95 [${(s.ic_lo * 100).toFixed(1)}, ${(s.ic_hi * 100).toFixed(1)}]  (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  }
  guardar('montecarlo_resumen.json', resumenes);
  guardarCSV('montecarlo_corridas.csv', todas);
}

// ---------------------------------------------------------------- CURVA S(N_a)
function curva() {
  const N = 300;
  console.log('Curva de supervivencia vs N_a');
  const filas = [];
  for (const Na of [2, 5, 8, 10, 12, 15, 18, 20, 22, 25, 30]) {
    const s = CH.mc.resumir(CH.mc.correrLote({ N_a: Na }, N, SEMILLA_MC));
    const d = new CH.Simulacion({ N_a: Na, modo: 'deterministico' }).correr();
    filas.push({ N_a: Na, supervivencia: s.supervivencia, ic_lo: s.ic_lo, ic_hi: s.ic_hi, letales_media: s.impactosLetales_media, det_sobrevive: d.sobrevive ? 1 : 0, det_letales: d.impactosLetales });
    console.log('  ', Na, s.supervivencia.toFixed(3), 'det', d.sobrevive);
  }
  guardarCSV('curva_supervivencia.csv', filas);
}

// ---------------------------------------------------------------- SENSIBILIDAD
function sensibilidad() {
  const N = 300;
  console.log('Análisis de sensibilidad');
  const estudios = [
    { param: 'tau_fc', valores: [0, 1, 2, 3, 4, 6], niveles: [10, 20] },
    { param: 'p_exito', valores: [0.5, 0.6, 0.7, 0.8, 0.9], niveles: [10, 20] },
    { param: 'C_track', valores: [12, 16, 20, 24, 30], niveles: [20] },
    { param: 'N_int', valores: [10, 15, 20, 25, 30], niveles: [20] },
    { param: 'lambda_fa0', valores: [0, 0.2, 0.4, 0.8, 1.2, 2.0], niveles: [10, 20] },
    { param: 'r_captura', valores: [5, 10, 20, 35, 50], niveles: [10, 20] },
  ];
  const filas = [];
  for (const e of estudios) {
    for (const Na of e.niveles) {
      for (const v of e.valores) {
        const s = CH.mc.resumir(CH.mc.correrLote({ N_a: Na, [e.param]: v }, N, SEMILLA_MC));
        filas.push({ parametro: e.param, valor: v, N_a: Na, supervivencia: s.supervivencia, ic_lo: s.ic_lo, ic_hi: s.ic_hi, letales_media: s.impactosLetales_media, interceptores_media: s.interceptores_media });
        console.log('  ', e.param, v, 'N_a', Na, s.supervivencia.toFixed(3));
      }
    }
  }
  guardarCSV('sensibilidad.csv', filas);
}

// ---------------------------------------------------------------- COMPARACIÓN BOYA NDBC 42058
function boya() {
  const N = 300;
  console.log('Comparación escenario base vs ajuste histórico Boya NDBC 42058');
  const boyaPath = path.join(OUT, 'boya_42058_resumen.json');
  const b = JSON.parse(fs.readFileSync(boyaPath, 'utf8'));
  const paramsBoya = {
    viento_k: b.viento.weibull_mle_10m.k,
    viento_c: b.viento.weibull_mle_10m.c_ms,
    viento_det: b.viento.media_10m_ms,
    viento_dir_det: b.viento.direccion_media_hacia_deg,
    Hs_mediana: b.oleaje.lognormal_mle.mediana_m,
    Hs_sigma_ln: b.oleaje.lognormal_mle.sigma_ln,
    T_ola: b.oleaje.dpd_mediana_s,
  };
  const filas = [];
  for (const Na of [5, 10, 20]) {
    const base = CH.mc.resumir(CH.mc.correrLote({ N_a: Na }, N, SEMILLA_MC));
    const hist = CH.mc.resumir(CH.mc.correrLote(Object.assign({ N_a: Na }, paramsBoya), N, SEMILLA_MC));
    for (const [esc, s] of [['modelo_base', base], ['boya_42058', hist]]) {
      filas.push({
        escenario: esc,
        N_a: Na,
        n: s.n,
        supervivencia: s.supervivencia,
        ic_lo: s.ic_lo,
        ic_hi: s.ic_hi,
        tasa_neutralizacion: s.tasaNeutralizacion,
        letales_media: s.impactosLetales_media,
      });
    }
    console.log(`  N_a=${Na}: base=${(base.supervivencia * 100).toFixed(1)}% vs boya=${(hist.supervivencia * 100).toFixed(1)}%`);
  }
  guardarCSV('comparacion_boya.csv', filas);
}

const que = process.argv[2] || 'todo';
const t0 = Date.now();
if (que === 'validacion' || que === 'todo') validacion();
if (que === 'deterministico' || que === 'todo') deterministico();
if (que === 'mc' || que === 'todo') montecarlo();
if (que === 'curva' || que === 'todo') curva();
if (que === 'sensibilidad' || que === 'todo') sensibilidad();
if (que === 'boya' || que === 'todo') boya();
console.log(`Listo en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
