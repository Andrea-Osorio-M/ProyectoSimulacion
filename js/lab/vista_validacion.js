/* ==========================================================================
 * lab/vista_validacion.js — Vista «Validación»
 * --------------------------------------------------------------------------
 * Laboratorio de métodos numéricos sobre los dos casos analíticos ya
 * documentados (tiro en vacío y caída vertical con arrastre cuadrático).
 *  · Tablas y convergencia: valores OFICIALES de resultados/validacion_*.
 *  · Curvas en el tiempo: se integran ahora con CH.fisica.rk4 / CH.fisica.euler
 *    y CH.fisica.derivBalistica, es decir, con el mismo código del motor y las
 *    mismas condiciones de tools/experimentos.js. No hay un integrador propio.
 * No se modifica el integrador ni el paso científico de la simulación.
 * ========================================================================== */
(function (G) {
  'use strict';
  const CH = (G.CH = G.CH || {});
  const lab = (CH.lab = CH.lab || {});
  const { h, num, cient } = lab;
  const COL = () => ({ rk4: lab.g.C.azul, euler: lab.g.C.naranja, ana: lab.g.C.tinta });

  const V = () => CH.datosLab.resultados.validacion;

  // ---------------------------------------------------------------- integración con el motor
  /** Caída vertical con arrastre: mismas condiciones que tools/experimentos.js (H = 10¹⁵ m, z₀ = 10 km, t_f = 30 s). */
  function trayectoriaArrastre(metodo, dt) {
    const F = CH.fisica;
    const P = Object.assign(CH.config.porDefecto(), { H_rho: 1e15 });
    const res = V().resumen.arrastre;
    const kd = F.kArrastre(P.Cd_bal, P.d_bal, P.m_bal);
    const vt = Math.sqrt(P.g / (kd * P.rho0));
    const ctx = { P, kd, wx: 0, wy: 0, viento: false };
    const integ = metodo === 'rk4' ? F.rk4 : F.euler;
    const s = new Float64Array([0, 0, res.z0, 0, 0, 0]);
    const n = Math.round(res.tf / dt);
    const zA = (t) => res.z0 - ((vt * vt) / P.g) * Math.log(Math.cosh((P.g * t) / vt));
    const vA = (t) => -vt * Math.tanh((P.g * t) / vt);
    const pts = [[0, s[2], s[5], 0, 0]];
    const t0 = performance.now();
    for (let i = 1; i <= n; i++) {
      integ(s, dt, F.derivBalistica, ctx);
      const t = i * dt;
      pts.push([t, s[2], s[5], Math.abs(s[2] - zA(t)), Math.abs(s[5] - vA(t))]);
    }
    return { pts, zA, vA, kd, vt, ms: performance.now() - t0, pasos: n, P };
  }
  /** Tiro en vacío: v₀ = 300 m/s, θ = 45°, sin arrastre ni viento (caso a de experimentos.js). */
  function trayectoriaVacio(metodo, dt) {
    const F = CH.fisica;
    const P = CH.config.porDefecto();
    const r = V().resumen.vacio;
    const th = (r.theta_deg * Math.PI) / 180, v0 = r.v0;
    const ctx = { P, kd: 0, wx: 0, wy: 0, viento: false };
    const integ = metodo === 'rk4' ? F.rk4 : F.euler;
    const s = new Float64Array([0, 0, 0, 0, v0 * Math.cos(th), v0 * Math.sin(th)]);
    const pts = [[0, 0, 0]];
    let t = 0;
    while (t < 200) {
      integ(s, dt, F.derivBalistica, ctx);
      t += dt;
      pts.push([t, s[1], s[2]]);
      if (s[2] <= 0) break;
    }
    const ana = [];
    for (let i = 0; i <= 200; i++) { const tt = (r.T_vuelo_s * i) / 200; ana.push([v0 * Math.cos(th) * tt, v0 * Math.sin(th) * tt - 0.5 * P.g * tt * tt]); }
    return { pts, ana };
  }

  // ---------------------------------------------------------------- 1. caída con arrastre
  function vistaArrastre(cont) {
    const res = V().resumen.arrastre;
    const pasos = [...new Set(V().arrastre.map((f) => f.dt))].sort((a, b) => b - a);
    const st = { dt: 1, rk4: true, euler: true };
    cont.appendChild(lab.seccion('Caída vertical con arrastre cuadrático',
      `Caso analítico documentado (E20): z₀ = ${num(res.z0, 0)} m, t_f = ${res.tf} s, k_d = ${cient(res.kd, 4)} m²/kg, v_t = ${num(res.v_terminal_ms, 3)} m/s. ` +
      'Las curvas se calculan ahora con <code>CH.fisica.rk4</code> y <code>CH.fisica.euler</code>, el mismo código que usa el motor. ' + lab.sello('calculado', 'Calculado con el motor').outerHTML));
    const selDt = h('select', { 'aria-label': 'Paso temporal' }, pasos.map((p) => h('option', { value: p, selected: p === st.dt }, 'Δt = ' + num(p, 3) + ' s')));
    const cRk = h('input', { type: 'checkbox', checked: true }), cEu = h('input', { type: 'checkbox', checked: true });
    const resumen = h('div', { class: 'lab-coincidencia' });
    cont.appendChild(h('div', { class: 'lab-tabla-barra' }, h('label', null, 'Paso ', selDt), h('label', { class: 'lab-check' }, cRk, ' RK4'), h('label', { class: 'lab-check' }, cEu, ' Euler')));
    cont.appendChild(resumen);
    const rejilla = h('div', { class: 'lab-rejilla' });
    cont.appendChild(rejilla);
    function pintar() {
      st.dt = Number(selDt.value); st.rk4 = cRk.checked; st.euler = cEu.checked;
      const tr = { rk4: trayectoriaArrastre('rk4', st.dt), euler: trayectoriaArrastre('euler', st.dt) };
      const c = COL();
      const met = ['rk4', 'euler'].filter((m) => st[m]);
      const nombre = { rk4: 'RK4', euler: 'Euler' };
      const ana = (f) => lab.g.muestrear(f, 0, res.tf, 240);
      // Coincidencia con la tabla oficial
      resumen.innerHTML = '';
      for (const m of ['rk4', 'euler']) {
        const fin = tr[m].pts[tr[m].pts.length - 1];
        const of = V().arrastre.find((f) => f.metodo === m && f.dt === st.dt);
        const igual = of && Math.abs(of.error_z_m - fin[3]) <= 1e-12 + 1e-9 * of.error_z_m;
        resumen.appendChild(h('p', null, h('b', null, nombre[m] + ': '), `|z − z_ana|(30 s) = ${cient(fin[3], 4)} m · |v − v_ana| = ${cient(fin[4], 4)} m/s · ${tr[m].pasos} pasos en ${num(tr[m].ms, 2)} ms. `,
          of ? h('span', { class: igual ? 'ok' : 'mal' }, igual ? 'Coincide con resultados/validacion_arrastre.csv' : `Difiere del oficial (${cient(of.error_z_m, 4)} m)`) : null));
      }
      rejilla.innerHTML = '';
      rejilla.appendChild(lab.tarjeta({
        titulo: 'Posición vertical', subtitulo: 'Solución analítica superpuesta a la numérica', nombre: 'arrastre_posicion', fuente: 'Analítica (E20) y CH.fisica con Δt = ' + num(st.dt, 3) + ' s',
        interpretacion: 'Las tres curvas se superponen a simple vista. Las diferencias reales están en el orden de milímetros o menos: se ven en las gráficas de error.',
        dibujar: (cn) => lab.g.plano(cn, { x: { titulo: 'Tiempo t [s]' }, y: { titulo: 'Altura z [m]' }, capas: [
          { tipo: 'linea', nombre: 'Analítica', color: c.ana, grosor: 3, opacidad: 0.5, puntos: ana(tr.rk4.zA) },
          ...met.map((m) => ({ tipo: 'linea', nombre: nombre[m], color: c[m], guiones: m === 'euler' ? '6 4' : null, puntos: tr[m].pts.map((p) => [p[0], p[1]]) })),
        ] }),
        datos: () => tr.rk4.pts.map((p, i) => ({ t: p[0], z_analitica: tr.rk4.zA(p[0]), z_rk4: p[1], z_euler: tr.euler.pts[i] ? tr.euler.pts[i][1] : null })),
      }));
      rejilla.appendChild(lab.tarjeta({
        titulo: 'Velocidad vertical', subtitulo: 'Tiende a la velocidad terminal −v_t', nombre: 'arrastre_velocidad', fuente: 'Analítica (E20) y CH.fisica',
        interpretacion: `El arrastre frena la caída: a t = 30 s la velocidad exacta es ${num(res.v_analitica_ms, 3)} m/s, todavía lejos de −v_t.`,
        dibujar: (cn) => lab.g.plano(cn, { x: { titulo: 'Tiempo t [s]' }, y: { titulo: 'v_z [m/s]' }, capas: [
          { tipo: 'linea', nombre: 'Analítica', color: c.ana, grosor: 3, opacidad: 0.5, puntos: ana(tr.rk4.vA) },
          ...met.map((m) => ({ tipo: 'linea', nombre: nombre[m], color: c[m], guiones: m === 'euler' ? '6 4' : null, puntos: tr[m].pts.map((p) => [p[0], p[2]]) })),
        ] }),
        datos: () => tr.rk4.pts.map((p, i) => ({ t: p[0], v_analitica: tr.rk4.vA(p[0]), v_rk4: p[2], v_euler: tr.euler.pts[i] ? tr.euler.pts[i][2] : null })),
      }));
      for (const [k, tit, u] of [[3, 'Error absoluto de posición', 'm'], [4, 'Error absoluto de velocidad', 'm/s']]) {
        rejilla.appendChild(lab.tarjeta({
          titulo: tit, subtitulo: 'Escala logarítmica · |numérica − analítica|', nombre: 'arrastre_error_' + (k === 3 ? 'z' : 'v'), fuente: 'CH.fisica frente a la solución analítica',
          interpretacion: 'El error de Euler crece de forma casi lineal con el tiempo. El de RK4 es varios órdenes de magnitud menor; con pasos pequeños queda dominado por el redondeo de la aritmética de doble precisión.',
          dibujar: (cn) => lab.g.plano(cn, { x: { titulo: 'Tiempo t [s]' }, y: { titulo: `Error [${u}]`, log: true }, capas: met.map((m) => ({ tipo: 'linea', nombre: nombre[m], color: c[m], puntos: tr[m].pts.slice(1).map((p) => [p[0], p[k] > 0 ? p[k] : null]) })) }),
          datos: () => tr.rk4.pts.map((p, i) => ({ t: p[0], error_rk4: p[k], error_euler: tr.euler.pts[i] ? tr.euler.pts[i][k] : null })),
        }));
      }
    }
    selDt.addEventListener('change', pintar); cRk.addEventListener('change', pintar); cEu.addEventListener('change', pintar);
    pintar();
  }

  // ---------------------------------------------------------------- 2. tiro en vacío
  function vistaVacio(cont) {
    const r = V().resumen.vacio;
    const pasos = [...new Set(V().vacio.map((f) => f.dt))].sort((a, b) => b - a);
    cont.appendChild(lab.seccion('Tiro parabólico en vacío',
      `Caso analítico documentado (E21): v₀ = ${r.v0} m/s, θ = ${r.theta_deg}°. Alcance exacto R = ${num(r.alcance_analitico_m, 3)} m, altura máxima ${num(r.altura_max_analitica_m, 3)} m, tiempo de vuelo ${num(r.T_vuelo_s, 3)} s.`));
    const sel = h('select', { 'aria-label': 'Paso temporal' }, [2, 1, 0.5].concat(pasos).filter((v, i, a) => a.indexOf(v) === i).map((p) => h('option', { value: p, selected: p === 2 }, 'Δt = ' + num(p, 3) + ' s')));
    const zona = h('div', { class: 'lab-rejilla' });
    cont.append(h('div', { class: 'lab-tabla-barra' }, h('label', null, 'Paso ', sel)), zona);
    const pintar = () => {
      const dt = Number(sel.value);
      const a = trayectoriaVacio('rk4', dt), b = trayectoriaVacio('euler', dt);
      const c = COL();
      zona.innerHTML = '';
      zona.appendChild(lab.tarjeta({
        titulo: 'Trayectoria en el plano vertical', subtitulo: 'Analítica frente a RK4 y Euler con Δt = ' + num(dt, 3) + ' s', nombre: 'trayectoria_vacio', ancho: 'doble', fuente: 'Analítica (E21) y CH.fisica',
        interpretacion: 'RK4 cae sobre la parábola exacta aun con pasos gruesos, porque la solución es un polinomio de grado 2. Euler sobrestima la altura: evalúa la velocidad al inicio de cada paso.',
        dibujar: (cn) => lab.g.plano(cn, { x: { titulo: 'Distancia horizontal y [m]' }, y: { titulo: 'Altura z [m]', cero: true }, capas: [
          { tipo: 'linea', nombre: 'Analítica', color: c.ana, grosor: 3, opacidad: 0.45, puntos: a.ana },
          { tipo: 'linea', nombre: 'RK4', color: c.rk4, marcadores: dt >= 0.5, puntos: a.pts.map((p) => [p[1], p[2]]) },
          { tipo: 'linea', nombre: 'Euler', color: c.euler, guiones: '6 4', marcadores: dt >= 0.5, puntos: b.pts.map((p) => [p[1], p[2]]) },
        ] }),
      }));
    };
    sel.addEventListener('change', pintar);
    pintar();
    const zt = h('div');
    cont.appendChild(lab.seccion('Errores oficiales del caso en vacío', 'Valores de <code>resultados/validacion_vacio.csv</code>.', zt));
    lab.tablaInteractiva(zt, {
      nombre: 'validacion_vacio', porPagina: 16, filtros: ['metodo'],
      columnas: [{ k: 'metodo', t: 'Método' }, { k: 'dt', t: 'Δt [s]', num: true, fmt: (v) => num(v, 3) }, { k: 'error_pos_max_m', t: 'Error de posición máx. [m]', num: true, fmt: (v) => cient(v, 3) }, { k: 'error_alcance_m', t: 'Error de alcance [m]', num: true, fmt: (v) => cient(v, 3) }, { k: 'rel', t: 'Error relativo de alcance', num: true, fmt: (v) => cient(v, 3) + ' %' }, { k: 'error_altura_max_m', t: 'Error de altura máx. [m]', num: true, fmt: (v) => cient(v, 3) }],
      filas: V().vacio.map((f) => Object.assign({}, f, { metodo: f.metodo.toUpperCase(), rel: (100 * f.error_alcance_m) / r.alcance_analitico_m })),
    });
  }

  // ---------------------------------------------------------------- 3. convergencia
  function vistaConvergencia(cont) {
    const arr = V().arrastre, vac = V().vacio, res = V().resumen;
    cont.appendChild(lab.seccion('Convergencia numérica',
      `Puntos reales de <code>resultados/validacion_arrastre.csv</code> y <code>validacion_vacio.csv</code>, sin ajuste ni suavizado. Las rectas de pendiente 1 y 4 son solo guías visuales ancladas en el punto de Δt = 1 s. Orden observado oficial: RK4 = <b>${num(res.arrastre.orden_rk4, 3)}</b> (regresión con Δt ≥ 0,2 s) y Euler = <b>${num(res.arrastre.orden_euler, 3)}</b>. ` + lab.sello('oficial', 'Resultado oficial').outerHTML));
    const rejilla = h('div', { class: 'lab-rejilla' });
    cont.appendChild(rejilla);
    const guia = (filas, met, campo, p) => { const ref = filas.find((f) => f.metodo === met && f.dt === 1) || filas.find((f) => f.metodo === met); const dts = filas.filter((f) => f.metodo === met).map((f) => f.dt); return [Math.min(...dts), Math.max(...dts)].map((d) => [d, ref[campo] * Math.pow(d / ref.dt, p)]); };
    for (const [campo, tit, u] of [['error_z_m', 'Error de posición a t = 30 s', 'm'], ['error_v_ms', 'Error de velocidad a t = 30 s', 'm/s']]) {
      rejilla.appendChild(lab.tarjeta({
        titulo: tit + ' frente a Δt', subtitulo: 'Caída con arrastre · ejes log-log', nombre: 'convergencia_' + campo, fuente: 'resultados/validacion_arrastre.csv',
        interpretacion: 'Euler sigue la pendiente 1 en todo el rango. RK4 sigue la pendiente 4 hasta Δt ≈ 0,1 s; por debajo el error se estanca cerca de 10⁻⁹ m, el piso de redondeo de la doble precisión. Por eso el orden oficial de RK4 se estima solo con Δt ≥ 0,2 s.',
        dibujar: (c) => lab.g.plano(c, { x: { titulo: 'Paso Δt [s]', log: true, fmtTip: (v) => num(v, 3) }, y: { titulo: `Error [${u}]`, log: true }, capas: [
          { tipo: 'linea', nombre: 'Pendiente 1 (guía)', color: lab.g.C.gris, guiones: '3 4', grosor: 1.2, tip: false, puntos: guia(arr, 'euler', campo, 1) },
          { tipo: 'linea', nombre: 'Pendiente 4 (guía)', color: lab.g.C.gris, guiones: '8 4', grosor: 1.2, tip: false, puntos: guia(arr, 'rk4', campo, 4) },
          { tipo: 'linea', nombre: 'Euler', color: COL().euler, marcadores: true, puntos: arr.filter((f) => f.metodo === 'euler').sort((a, b) => a.dt - b.dt).map((f) => [f.dt, f[campo]]) },
          { tipo: 'linea', nombre: 'RK4', color: COL().rk4, marcadores: true, puntos: arr.filter((f) => f.metodo === 'rk4').sort((a, b) => a.dt - b.dt).map((f) => [f.dt, f[campo]]) },
          { tipo: 'refX', x: 0.02, etiqueta: 'Δt del motor', color: lab.g.C.ambar },
        ] }),
        datos: () => arr,
      }));
    }
    rejilla.appendChild(lab.tarjeta({
      titulo: 'Error de alcance en vacío frente a Δt', subtitulo: 'Tiro parabólico · ejes log-log', nombre: 'convergencia_vacio', fuente: 'resultados/validacion_vacio.csv',
      interpretacion: `Euler converge con orden ${num(res.orden_euler_vacio, 3)}. El error de alcance de RK4 no mide su orden: depende de la interpolación lineal del cruce con z = 0, no del integrador.`,
      dibujar: (c) => lab.g.plano(c, { x: { titulo: 'Paso Δt [s]', log: true, fmtTip: (v) => num(v, 3) }, y: { titulo: 'Error de alcance [m]', log: true }, capas: ['euler', 'rk4'].map((m) => ({ tipo: 'linea', nombre: m === 'rk4' ? 'RK4' : 'Euler', color: COL()[m], marcadores: true, puntos: vac.filter((f) => f.metodo === m).sort((a, b) => a.dt - b.dt).map((f) => [f.dt, f.error_alcance_m]) })) }),
      datos: () => vac,
    }));
  }

  // ---------------------------------------------------------------- 4. tabla de resultados
  function vistaTabla(cont) {
    const arr = V().arrastre, res = V().resumen.arrastre;
    const filas = [];
    for (const m of ['rk4', 'euler']) {
      const s = arr.filter((f) => f.metodo === m).sort((a, b) => b.dt - a.dt);
      s.forEach((f, i) => {
        const sig = s[i + 1];
        const p = sig && f.error_z_m > 0 && sig.error_z_m > 0 ? Math.log(f.error_z_m / sig.error_z_m) / Math.log(f.dt / sig.dt) : null;
        filas.push({ metodo: m.toUpperCase(), dt: f.dt, pasos: Math.round(res.tf / f.dt), evaluaciones: Math.round(res.tf / f.dt) * (m === 'rk4' ? 4 : 1), ez: f.error_z_m, rz: (100 * f.error_z_m) / res.z_analitica_m, ev: f.error_v_ms, rv: (100 * f.error_v_ms) / Math.abs(res.v_analitica_ms), p, teorico: m === 'rk4' ? 4 : 1 });
      });
    }
    const veredicto = (obs, teo) => (Math.abs(obs - teo) < 0.1 ? 'concuerda' : 'no concuerda');
    cont.appendChild(lab.seccion('Resultados de validación',
      `Valores de <code>resultados/validacion_arrastre.csv</code> en t = 30 s, con z_ana = ${num(res.z_analitica_m, 3)} m y v_ana = ${num(res.v_analitica_ms, 3)} m/s. El orden local entre dos pasos consecutivos es p = ln(e₁/e₂)/ln(Δt₁/Δt₂).`,
      h('div', { class: 'lab-interpretacion' },
        h('h4', null, 'Interpretación automática'),
        h('p', { html: `<b>RK4:</b> orden observado ${num(res.orden_rk4, 3)} frente al teórico 4 → <b>${veredicto(res.orden_rk4, 4)}</b> (|Δ| = ${num(Math.abs(res.orden_rk4 - 4), 3)}).` }),
        h('p', { html: `<b>Euler:</b> orden observado ${num(res.orden_euler, 3)} frente al teórico 1 → <b>${veredicto(res.orden_euler, 1)}</b> (|Δ| = ${num(Math.abs(res.orden_euler - 1), 3)}).` }),
        h('p', { html: pisoRK4(filas) }),
        h('p', { html: 'Criterio: el orden observado concuerda si difiere del teórico en menos de 0,1.' }))));
    const zt = h('div');
    cont.appendChild(zt);
    lab.tablaInteractiva(zt, {
      nombre: 'validacion_arrastre_tabla', porPagina: 24, filtros: ['metodo'],
      columnas: [
        { k: 'metodo', t: 'Método' }, { k: 'dt', t: 'Δt [s]', num: true, fmt: (v) => num(v, 3) }, { k: 'pasos', t: 'Pasos', num: true }, { k: 'evaluaciones', t: 'Evaluaciones de f', num: true },
        { k: 'ez', t: '|z − z_ana| [m]', num: true, fmt: (v) => cient(v, 3) }, { k: 'rz', t: 'Error rel. z', num: true, fmt: (v) => cient(v, 2) + ' %' },
        { k: 'ev', t: '|v − v_ana| [m/s]', num: true, fmt: (v) => cient(v, 3) }, { k: 'rv', t: 'Error rel. v', num: true, fmt: (v) => cient(v, 2) + ' %' },
        { k: 'p', t: 'Orden local', num: true, fmt: (v) => (v === null ? '—' : num(v, 2)) }, { k: 'teorico', t: 'Orden teórico', num: true },
      ],
      filas,
    });
    // Costo computacional medido ahora
    const zc = h('div');
    cont.appendChild(lab.seccion('Costo computacional', 'RK4 evalúa la derivada 4 veces por paso y Euler 1 vez. Los tiempos se miden ahora en este navegador con el código del motor y varían entre equipos. ' + lab.sello('calculado', 'Medición actual').outerHTML, zc));
    const btn = h('button', { class: 'sec', onclick: () => medir() }, 'Medir ahora');
    zc.appendChild(h('div', { class: 'acciones' }, btn));
    const zr = h('div');
    zc.appendChild(zr);
    function medir() {
      const out = [];
      for (const m of ['rk4', 'euler']) for (const dt of [0.1, 0.02, 0.005, 0.001]) {
        let ms = 0, fin = null;
        for (let k = 0; k < 5; k++) { const t = trayectoriaArrastre(m, dt); ms += t.ms; fin = t.pts[t.pts.length - 1]; }
        out.push({ metodo: m.toUpperCase(), dt, evaluaciones: Math.round(30 / dt) * (m === 'rk4' ? 4 : 1), ms: ms / 5, ez: fin[3] });
      }
      zr.innerHTML = '';
      lab.tablaInteractiva(zr, { nombre: 'costo_computacional', porPagina: 10, columnas: [{ k: 'metodo', t: 'Método' }, { k: 'dt', t: 'Δt [s]', num: true, fmt: (v) => num(v, 3) }, { k: 'evaluaciones', t: 'Evaluaciones de f', num: true }, { k: 'ms', t: 'Tiempo medio [ms] (5 repeticiones)', num: true, fmt: (v) => num(v, 3) }, { k: 'ez', t: 'Error z(30 s) [m]', num: true, fmt: (v) => cient(v, 3) }], filas: out });
      zr.appendChild(h('p', { class: 'lab-nota' }, 'Para el mismo error, RK4 necesita muchas menos evaluaciones: con Δt = 0,1 s (1200 evaluaciones) su error es menor que el de Euler con Δt = 0,001 s (30 000 evaluaciones).'));
    }
  }
  function pisoRK4(filas) {
    const rk = filas.filter((f) => f.metodo === 'RK4' && f.p !== null);
    const fuera = rk.filter((f) => Math.abs(f.p - 4) > 0.5);
    if (!fuera.length) return 'El orden local de RK4 se mantiene cerca de 4 en todo el rango.';
    const dtMax = Math.max(...fuera.map((f) => f.dt));
    return `<b>Piso de redondeo:</b> desde Δt = ${num(dtMax, 3)} s el orden local de RK4 se aleja de 4 porque el error (~${cient(fuera[0].ez, 1)} m) llega al límite de la doble precisión. No es una falla del método.`;
  }

  // ---------------------------------------------------------------- 5. paso temporal del simulador
  function vistaPaso(cont) {
    const d = V().dt_simulacion;
    cont.appendChild(lab.seccion('Sensibilidad del simulador completo al paso Δt',
      'Monte Carlo de N = 300 corridas con N_a = 10 para tres pasos temporales (Tabla 8 del documento). Comprueba que el resultado estadístico no depende de Δt dentro del rango estudiado. ' + lab.sello('oficial', 'Resultado oficial').outerHTML));
    const rejilla = h('div', { class: 'lab-rejilla' });
    cont.appendChild(rejilla);
    rejilla.appendChild(lab.tarjeta({
      titulo: 'Supervivencia frente al paso temporal', subtitulo: 'IC 95 % de Wilson', nombre: 'supervivencia_dt', fuente: 'resultados/validacion_dt_simulacion.csv', n: 'N = 300 por punto, N_a = 10',
      interpretacion: 'Los tres intervalos se solapan ampliamente: reducir Δt de 0,05 a 0,01 s no cambia la supervivencia de forma significativa. Δt = 0,02 s es un compromiso adecuado.',
      dibujar: (c) => lab.g.plano(c, { x: { tipo: 'cat', categorias: d.map((f) => 'Δt = ' + num(f.dt, 2) + ' s') }, y: { titulo: 'Supervivencia', min: 0.8, max: 1, fmt: (v) => num(100 * v, 0) + ' %', fmtTip: (v) => lab.pct(v) },
        capas: [{ tipo: 'errores', nombre: 'Ŝ con IC 95 %', color: lab.g.C.aqua, puntos: d.map((f, i) => [i, f.supervivencia, f.ic_lo, f.ic_hi]), rotulos: (p) => lab.pct(p[1]) }] }),
      datos: () => d,
    }));
    rejilla.appendChild(lab.tarjeta({
      titulo: 'Tiempo por corrida (medición histórica)', subtitulo: 'Milisegundos por corrida al generar los resultados', nombre: 'costo_dt', fuente: 'resultados/validacion_dt_simulacion.csv · ms_por_corrida',
      interpretacion: 'Es una medición histórica del equipo que generó los resultados, no de este navegador. El costo crece al reducir Δt, pero menos que 1/Δt porque parte del trabajo no depende del paso.',
      dibujar: (c) => lab.g.plano(c, { x: { tipo: 'cat', categorias: d.map((f) => 'Δt = ' + num(f.dt, 2) + ' s') }, y: { titulo: 'ms por corrida', cero: true }, capas: [{ tipo: 'barras', nombre: 'Tiempo histórico', color: lab.g.C.violeta, puntos: d.map((f, i) => [i - 0.3, i + 0.3, f.ms_por_corrida]) }] }),
    }));
  }

  // ---------------------------------------------------------------- 6. reejecutar
  function vistaReejecutar(cont) {
    cont.appendChild(h('div', { class: 'lab-aviso' }, lab.sello('calculado', 'Calculado ahora'),
      h('p', null, 'Ejecuta la validación analítica original del cuaderno con los parámetros activos de la simulación. Con la configuración base los valores deben coincidir con las tablas oficiales.')));
    const hoja = document.getElementById('t-val');
    if (hoja) { hoja.hidden = false; hoja.classList.add('lab-hoja-incrustada'); cont.appendChild(hoja); }
  }

  lab.vistas = lab.vistas || {};
  lab.vistas.validacion = {
    titulo: 'Validación',
    descripcion: 'Euler y RK4 frente a soluciones analíticas, convergencia y orden observado.',
    montar(cont) {
      lab.pestanas(cont, [
        { id: 'arrastre', titulo: 'Caída con arrastre', render: vistaArrastre },
        { id: 'vacio', titulo: 'Tiro en vacío', render: vistaVacio },
        { id: 'convergencia', titulo: 'Convergencia', render: vistaConvergencia },
        { id: 'tabla', titulo: 'Tabla y orden observado', render: vistaTabla },
        { id: 'paso', titulo: 'Paso del simulador', render: vistaPaso },
        { id: 'reejecutar', titulo: 'Reejecutar validación', render: vistaReejecutar },
      ], 'validacion');
    },
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
