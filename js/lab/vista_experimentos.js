/* ==========================================================================
 * lab/vista_experimentos.js — Vista «Experimentos»
 * --------------------------------------------------------------------------
 * Separa con claridad:
 *   · Resultados OFICIALES (resultados/*.csv|json del documento), de solo
 *     lectura, con su registro: semillas, N, configuración, método, archivos.
 *   · Ejecuciones INTERACTIVAS del usuario (Monte Carlo y sensibilidad del
 *     cuaderno original), registradas por sesión sin sustituir las oficiales.
 * Las estadísticas descriptivas que se muestran (cuartiles de las corridas
 * oficiales) se calculan sobre los datos publicados, sin re-simular.
 * ========================================================================== */
(function (G) {
  'use strict';
  const CH = (G.CH = G.CH || {});
  const lab = (CH.lab = CH.lab || {});
  const { h, num, pct } = lab;

  // ---------------------------------------------------------------- estadística descriptiva
  function cuantil(o, q) {
    const pos = (o.length - 1) * q, i = Math.floor(pos), f = pos - i;
    return i + 1 < o.length ? o[i] + f * (o[i + 1] - o[i]) : o[i];
  }
  function caja(xs) {
    const o = xs.slice().sort((a, b) => a - b);
    const q1 = cuantil(o, 0.25), q3 = cuantil(o, 0.75), iqr = q3 - q1;
    const dentro = o.filter((x) => x >= q1 - 1.5 * iqr && x <= q3 + 1.5 * iqr);
    return { n: o.length, media: o.reduce((a, b) => a + b, 0) / o.length, min: o[0], q1, mediana: cuantil(o, 0.5), q3, max: o[o.length - 1], bigote_inf: dentro[0], bigote_sup: dentro[dentro.length - 1], atipicos: o.length - dentro.length };
  }
  lab.estad = { cuantil, caja };

  /** Huella corta (FNV-1a de 32 bits) para identificar una configuración. No es criptográfica. */
  function huella(obj) {
    const s = JSON.stringify(obj, Object.keys(obj).sort());
    let x = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 0x01000193) >>> 0; }
    return x.toString(16).padStart(8, '0');
  }
  function diferenciasConfig(p) {
    const base = CH.config.porDefecto();
    return CH.config.PARAMETROS.filter((q) => String(p[q.k]) !== String(base[q.k])).map((q) => `${q.k} = ${p[q.k]} (base ${base[q.k]})`);
  }
  lab.huella = huella;
  lab.diferenciasConfig = diferenciasConfig;

  const D = () => CH.datosLab.resultados;
  const NIVELES = [5, 10, 20];

  // ---------------------------------------------------------------- registro de experimento
  function fichaRegistro(r) {
    return h('div', { class: 'lab-registro' },
      h('header', null, lab.sello(r.tipo, r.etiqueta), h('h4', null, r.titulo)),
      h('dl', null, r.campos.map(([k, v]) => [h('dt', null, k), h('dd', { html: v })])),
      r.archivos ? h('div', { class: 'lab-archivos' }, h('span', null, 'Archivos exportables:'), r.archivos) : null);
  }
  function botonArchivo(nombre, contenido, tipo) {
    return h('button', { class: 'mini', onclick: () => lab.descargar(nombre, contenido(), tipo) }, nombre);
  }
  function archivoOficial(ruta) {
    const a = D().archivos.find((x) => x.archivo === ruta);
    return a ? `<code>${ruta}</code> · ${num(a.bytes / 1024, 1)} KiB · SHA-256 <code title="${a.sha256}">${a.sha256.slice(0, 12)}…</code>` : `<code>${ruta}</code>`;
  }

  // ---------------------------------------------------------------- 1. estudio oficial
  function vistaOficial(cont) {
    const mc = D().montecarlo;
    const corr = D().corridas;
    const det = D().deterministico;
    cont.appendChild(fichaRegistro({
      tipo: 'oficial', etiqueta: 'Resultado oficial', titulo: 'Monte Carlo principal del documento (Sección 12)',
      campos: [
        ['Tamaño muestral', `<b>N = ${mc[0].n}</b> corridas por nivel · ${mc.length * mc[0].n} corridas en total`],
        ['Niveles de saturación', mc.map((m) => 'N_a = ' + m.N_a).join(' · ')],
        ['Semillas', `${corr['5'].semilla_min} a ${corr['5'].semilla_max}. La corrida i usa 1000 + i en todos los niveles (números aleatorios comunes).`],
        ['Configuración', `<code>config.json</code> oficial (SHA-256 <code>${CH.datosLab.config_sha256.slice(0, 12)}…</code>) · modo estocástico · RK4 · Δt = 0,02 s · t_max = 400 s`],
        ['Método estadístico', 'Proporción de supervivencia Ŝ = k/N con intervalo de Wilson al 95 % (z = 1,959964)'],
        ['Procedimiento', '<code>node tools/experimentos.js mc</code>'],
        ['Fecha de ejecución', 'No quedó registrada en los archivos de resultados. Los archivos entraron al repositorio el 27/11/2026.'],
        ['Tiempo de procesamiento', 'No quedó registrado para este experimento. Solo existe una medición histórica de ms por corrida en el estudio de Δt (vista Validación).'],
      ],
      archivos: [botonArchivo('montecarlo_resumen.json', () => JSON.stringify(mc, null, 2), 'application/json'), botonArchivo('montecarlo_corridas.csv', () => csvCorridas(), 'text/csv')],
    }));
    cont.appendChild(lab.indicadores(mc.map((m) => ({ t: `Supervivencia · N_a = ${m.N_a}`, v: pct(m.supervivencia), s: `IC 95 % [${pct(m.ic_lo)}; ${pct(m.ic_hi)}] · ${m.sobrevivientes} de ${m.n}`, clase: 'nivel-' + m.N_a }))));

    const rejilla = h('div', { class: 'lab-rejilla' });
    cont.appendChild(rejilla);
    rejilla.appendChild(lab.tarjeta({
      titulo: 'Supervivencia por nivel de saturación', subtitulo: 'Estimación con IC 95 % de Wilson y resultado determinístico', nombre: 'supervivencia_oficial',
      fuente: 'resultados/montecarlo_resumen.json y deterministico.csv', n: 'N = 1000 por nivel',
      interpretacion: 'Con 5 y 10 amenazas la defensa sostiene una supervivencia superior al 90 %. Con 20 amenazas cae al 21,3 % porque se agotan canales, tracks e interceptores. La corrida determinística sobrevive en los tres niveles: la variabilidad estocástica es la que revela el riesgo.',
      dibujar: (c) => lab.g.plano(c, {
        x: { tipo: 'cat', categorias: mc.map((m) => 'N_a = ' + m.N_a) }, y: { titulo: 'Supervivencia Ŝ', min: 0, max: 1, fmt: (v) => num(100 * v, 0) + ' %', fmtTip: (v) => pct(v) },
        capas: [
          { tipo: 'barras', nombre: 'Ŝ (Monte Carlo)', color: lab.g.C.azul, opacidad: 0.35, puntos: mc.map((m, i) => [i - 0.3, i + 0.3, m.supervivencia]), fmtY: (v) => pct(v) },
          { tipo: 'errores', nombre: 'IC 95 % de Wilson', color: lab.g.C.tinta, puntos: mc.map((m, i) => [i, m.supervivencia, m.ic_lo, m.ic_hi]), rotulos: (p) => pct(p[1]) },
          { tipo: 'puntos', nombre: 'Determinístico', color: lab.g.C.ambar, forma: 'rombo', hueco: true, puntos: mc.map((m, i) => [i + 0.36, det.find((d) => d.N_a === m.N_a).sobrevive ? 1 : 0]) },
        ],
      }),
      datos: () => mc.map((m) => ({ N_a: m.N_a, n: m.n, supervivencia: m.supervivencia, ic_lo: m.ic_lo, ic_hi: m.ic_hi, deterministico_sobrevive: det.find((d) => d.N_a === m.N_a).sobrevive })),
    }));
    rejilla.appendChild(lab.tarjeta({
      titulo: 'Convergencia estadística del estimador', subtitulo: 'Ŝ acumulada e IC de Wilson al aumentar N (cada 10 corridas)', nombre: 'convergencia_mc',
      fuente: 'resultados/montecarlo_resumen.json · campo convergencia', n: 'N = 10 a 1000',
      interpretacion: 'Las bandas se estrechan como 1/√N. Desde N = 260 la estimación acumulada de los tres niveles ya no sale del intervalo final, por eso N = 1000 basta para distinguir los niveles.',
      dibujar: (c) => lab.g.plano(c, {
        x: { titulo: 'Corridas acumuladas N', min: 0, max: 1000, decTip: 0 }, y: { titulo: 'Supervivencia Ŝ', min: 0, max: 1, fmt: (v) => num(100 * v, 0) + ' %', fmtTip: (v) => pct(v) },
        capas: mc.flatMap((m) => [
          { tipo: 'banda', color: lab.g.NIVEL[m.N_a], puntos: m.convergencia.map((p) => [p[0], p[2], p[3]]) },
          { tipo: 'linea', nombre: 'N_a = ' + m.N_a, color: lab.g.NIVEL[m.N_a], puntos: m.convergencia.map((p) => [p[0], p[1]]), info: (p) => { const q = m.convergencia.find((x) => x[0] === p[0]); return q ? `<small>[${pct(q[2])}; ${pct(q[3])}]</small>` : ''; } },
        ]),
      }),
      datos: () => mc.flatMap((m) => m.convergencia.map((p) => ({ N_a: m.N_a, N: p[0], supervivencia: p[1], ic_lo: p[2], ic_hi: p[3] }))),
    }));
    rejilla.appendChild(lab.tarjeta({
      titulo: 'Distribución de impactos letales por corrida', subtitulo: 'Frecuencia relativa por nivel', nombre: 'histograma_letales',
      fuente: 'resultados/montecarlo_resumen.json · histogramaLetales', n: 'N = 1000 por nivel',
      interpretacion: 'Con N_a = 5 y 10 casi todas las corridas terminan sin impactos letales. Con N_a = 20 la distribución se desplaza y se ensancha: es el régimen de saturación.',
      dibujar: (c) => {
        const maxK = Math.max(...mc.flatMap((m) => Object.keys(m.histogramaLetales).map(Number)));
        const cats = Array.from({ length: maxK + 1 }, (_, k) => String(k));
        lab.g.plano(c, {
          x: { tipo: 'cat', categorias: cats, titulo: 'Impactos letales en la corrida' }, y: { titulo: 'Frecuencia relativa', min: 0, fmt: (v) => num(100 * v, 0) + ' %' },
          capas: mc.map((m, j) => ({ tipo: 'barras', nombre: 'N_a = ' + m.N_a, color: lab.g.NIVEL[m.N_a], opacidad: 0.8, fmtY: (v) => pct(v), puntos: cats.map((k, i) => [i - 0.4 + j * 0.27, i - 0.4 + (j + 1) * 0.27, (m.histogramaLetales[k] || 0) / m.n]) })),
        });
      },
      datos: () => mc.flatMap((m) => Object.entries(m.histogramaLetales).map(([k, v]) => ({ N_a: m.N_a, letales: Number(k), corridas: v, frecuencia: v / m.n }))),
    }));
    rejilla.appendChild(lab.tarjeta({
      titulo: 'Interceptores lanzados por corrida', subtitulo: 'Diagrama de caja por nivel (rombo = media)', nombre: 'boxplot_interceptores',
      fuente: 'resultados/montecarlo_corridas.csv · columna interceptores', n: 'N = 1000 por nivel',
      interpretacion: 'El consumo de interceptores crece con la saturación. Con N_a = 20 al menos el 75 % de las corridas agota los 20 interceptores, así que ya no quedan para re-enganchar.',
      dibujar: (c) => lab.g.plano(c, {
        x: { tipo: 'cat', categorias: NIVELES.map((n) => 'N_a = ' + n) }, y: { titulo: 'Interceptores lanzados', cero: true, decTip: 1 },
        capas: [{ tipo: 'cajas', cajas: NIVELES.map((n, i) => ({ x: i, etiqueta: 'N_a = ' + n, color: lab.g.NIVEL[n], s: caja(corr[String(n)].interceptores) })) }, { tipo: 'refY', y: 20, etiqueta: 'Inventario N_int = 20', color: lab.g.C.rojo }],
      }),
      datos: () => NIVELES.map((n) => Object.assign({ N_a: n }, caja(corr[String(n)].interceptores))),
    }));

    const zona = h('div', { class: 'lab-seccion' });
    cont.appendChild(lab.seccion('Tabla estadística completa', 'Valores publicados en <code>montecarlo_resumen.json</code>. La semiamplitud es la mitad del ancho del intervalo de Wilson.', zona));
    lab.tablaInteractiva(zona, {
      nombre: 'montecarlo_resumen_tabla', porPagina: 10,
      columnas: [
        { k: 'N_a', t: 'N_a', num: true }, { k: 'n', t: 'N', num: true }, { k: 'sobrevivientes', t: 'Sobreviven', num: true },
        { k: 'supervivencia', t: 'Ŝ', num: true, fmt: (v) => pct(v) }, { k: 'ic', t: 'IC 95 % Wilson', num: true }, { k: 'semi', t: 'Semiamplitud', num: true, fmt: (v) => num(100 * v, 2) + ' pp' },
        { k: 'impactosLetales_media', t: 'Letales (media ± DE)', num: true, fmt: (v, f) => `${num(v, 3)} ± ${num(f.impactosLetales_de, 3)}` },
        { k: 'neutralizadas_media', t: 'Neutralizadas', num: true, fmt: (v) => num(v, 2) }, { k: 'interceptores_media', t: 'Interceptores', num: true, fmt: (v) => num(v, 2) },
        { k: 'reenganches_media', t: 'Re-enganches', num: true, fmt: (v) => num(v, 2) }, { k: 'rechazosCapacidad_media', t: 'Rech. capacidad', num: true, fmt: (v) => num(v, 3) },
        { k: 'descartesTTI_media', t: 'Descartes TTI', num: true, fmt: (v) => num(v, 3) }, { k: 'tasaNeutralizacion', t: 'Tasa neutr.', num: true, fmt: (v) => pct(v) },
      ],
      filas: mc.map((m) => Object.assign({}, m, { ic: `${pct(m.ic_lo)} – ${pct(m.ic_hi)}`, semi: (m.ic_hi - m.ic_lo) / 2 })),
    });
  }
  function csvCorridas() {
    const c = D().corridas;
    const filas = [];
    for (const n of Object.keys(c)) c[n].letales.forEach((_, i) => filas.push({ N_a: Number(n), corrida: i, semilla: c[n].semilla_min + i, letales: c[n].letales[i], neutralizadas: c[n].neutralizadas[i], interceptores: c[n].interceptores[i], reenganches: c[n].reenganches[i], Hs: c[n].hs[i], viento: c[n].viento[i] }));
    return lab.aCSV(filas);
  }

  // ---------------------------------------------------------------- 2. determinístico frente a estocástico
  function vistaComparacion(cont) {
    const mc = D().montecarlo, det = D().deterministico, curva = D().curva, corr = D().corridas;
    cont.appendChild(lab.seccion('Determinístico frente a estocástico',
      'El modo determinístico fija viento, oleaje, puntería y éxito de captura en sus valores nominales: produce <b>un único resultado binario</b>. El modo estocástico muestrea esas variables en cada corrida y produce <b>una distribución</b>. Ambos usan el mismo motor y las mismas ecuaciones.'));
    const rejilla = h('div', { class: 'lab-rejilla' });
    cont.appendChild(rejilla);
    rejilla.appendChild(lab.tarjeta({
      titulo: 'Curva de saturación S(N_a)', subtitulo: 'Estocástico con IC 95 % frente al resultado determinístico', nombre: 'curva_saturacion', ancho: 'doble',
      fuente: 'resultados/curva_supervivencia.csv', n: 'N = 300 corridas por punto (semillas 1000–1299)',
      interpretacion: 'El modo determinístico sobrevive hasta N_a = 20 y falla desde N_a = 22: es un escalón. El estocástico muestra que la supervivencia ya cae desde N_a = 12 y cruza el 50 % entre N_a = 15 y 18. La transición real es gradual.',
      dibujar: (c) => lab.g.plano(c, {
        x: { titulo: 'Amenazas por oleada N_a', decTip: 0 }, y: { titulo: 'Supervivencia', min: 0, max: 1, fmt: (v) => num(100 * v, 0) + ' %', fmtTip: (v) => pct(v) },
        capas: [
          { tipo: 'banda', color: lab.g.C.azul, puntos: curva.map((f) => [f.N_a, f.ic_lo, f.ic_hi]) },
          { tipo: 'linea', nombre: 'Estocástico Ŝ (IC 95 %)', color: lab.g.C.azul, marcadores: true, puntos: curva.map((f) => [f.N_a, f.supervivencia]) },
          { tipo: 'linea', nombre: 'Determinístico (0 o 1)', color: lab.g.C.ambar, guiones: '5 4', marcadores: true, puntos: curva.map((f) => [f.N_a, f.det_sobrevive]) },
          { tipo: 'refY', y: 0.5, etiqueta: '50 %', color: lab.g.C.gris },
        ],
      }),
      datos: () => curva,
    }));
    rejilla.appendChild(lab.tarjeta({
      titulo: 'Amenazas neutralizadas por corrida', subtitulo: 'Distribución estocástica (cajas) y valor determinístico (rombo)', nombre: 'neutralizadas_det_est',
      fuente: 'resultados/montecarlo_corridas.csv y deterministico.csv', n: 'N = 1000 por nivel',
      interpretacion: 'El determinístico (5, 9 y 17 neutralizadas) se sitúa en el extremo alto de cada distribución: los valores nominales favorecen a la defensa. El modo estocástico añade fallos de detección, puntería y captura. Con N_a = 20 la mediana estocástica es de 14 neutralizadas.',
      dibujar: (c) => lab.g.plano(c, {
        x: { tipo: 'cat', categorias: NIVELES.map((n) => 'N_a = ' + n) }, y: { titulo: 'Neutralizadas', cero: true, decTip: 1 },
        capas: [
          { tipo: 'cajas', cajas: NIVELES.map((n, i) => ({ x: i, etiqueta: 'N_a = ' + n, color: lab.g.NIVEL[n], s: caja(corr[String(n)].neutralizadas) })) },
          { tipo: 'puntos', nombre: 'Determinístico', color: lab.g.C.ambar, forma: 'rombo', radio: 6, puntos: NIVELES.map((n, i) => [i + 0.33, det.find((d) => d.N_a === n).neutralizadas]) },
        ],
      }),
    }));
    const zona = h('div', { class: 'lab-seccion' });
    cont.appendChild(lab.seccion('Tabla comparativa', 'Corrida determinística única frente a la media de las 1000 corridas estocásticas del mismo nivel.', zona));
    lab.tablaInteractiva(zona, {
      nombre: 'deterministico_vs_estocastico', porPagina: 10,
      columnas: [
        { k: 'N_a', t: 'N_a', num: true }, { k: 'det_sob', t: 'Det.: sobrevive' }, { k: 'est_sob', t: 'Est.: Ŝ [IC 95 %]' },
        { k: 'det_neu', t: 'Det.: neutralizadas', num: true }, { k: 'est_neu', t: 'Est.: neutralizadas (media)', num: true, fmt: (v) => num(v, 2) },
        { k: 'det_int', t: 'Det.: interceptores', num: true }, { k: 'est_int', t: 'Est.: interceptores (media)', num: true, fmt: (v) => num(v, 2) },
        { k: 'det_ino', t: 'Det.: inocuos', num: true }, { k: 'det_tfin', t: 'Det.: t final [s]', num: true, fmt: (v) => num(v, 1) },
      ],
      filas: NIVELES.map((n) => {
        const d = det.find((x) => x.N_a === n), m = mc.find((x) => x.N_a === n);
        return { N_a: n, det_sob: d.sobrevive ? 'Sí' : 'No', est_sob: `${pct(m.supervivencia)} [${pct(m.ic_lo)}; ${pct(m.ic_hi)}]`, det_neu: d.neutralizadas, est_neu: m.neutralizadas_media, det_int: d.interceptoresLanzados, est_int: m.interceptores_media, det_ino: d.impactosInocuos, det_tfin: d.tFin };
      }),
    });
    // Trazas determinísticas
    const trazas = D().trazas_deterministicas;
    const sel = h('select', { 'aria-label': 'Nivel de la traza determinística' }, Object.keys(trazas).map((k) => h('option', { value: k, selected: k === '10' }, 'N_a = ' + k)));
    const zonaT = h('div');
    const pintarT = () => {
      zonaT.innerHTML = '';
      lab.tablaInteractiva(zonaT, { nombre: 'traza_deterministica_Na' + sel.value, porPagina: 15, columnas: [{ k: 't', t: 't [s]', num: true, fmt: (v) => num(v, 2) }, { k: 'texto', t: 'Evento registrado por el motor' }], filas: trazas[sel.value].eventos });
    };
    sel.addEventListener('change', pintarT);
    cont.appendChild(lab.seccion('Bitácora de las corridas determinísticas oficiales', 'Eventos reales registrados por el motor en <code>resultados/deterministico_trazas.json</code>. Son reproducibles exactamente.', h('div', { class: 'lab-tabla-barra' }, sel), zonaT));
    pintarT();
  }

  // ---------------------------------------------------------------- 3. sensibilidad
  const NOMBRES_SEN = { tau_fc: 'Latencia del control de fuego τ_fc [s]', p_exito: 'Probabilidad de éxito al capturar p_ex', C_track: 'Capacidad de tracks C_trk', N_int: 'Inventario de interceptores N_int', lambda_fa0: 'Tasa base de falsas alarmas λ₀ [1/barrido]', r_captura: 'Radio de captura r_cap [m]' };
  function vistaSensibilidad(cont) {
    const sen = D().sensibilidad;
    const params = [...new Set(sen.map((f) => f.parametro))];
    cont.appendChild(fichaRegistro({
      tipo: 'oficial', etiqueta: 'Resultado oficial', titulo: 'Análisis de sensibilidad (Sección 13)',
      campos: [
        ['Parámetros estudiados', params.length + ' parámetros no públicos (procedencia D): ' + params.map((p) => '<code>' + p + '</code>').join(', ')],
        ['Tamaño muestral', 'N = 300 corridas por combinación (valor, N_a), semillas 1000–1299'],
        ['Método', 'Un parámetro a la vez sobre la configuración base; IC de Wilson al 95 %'],
        ['Procedimiento', '<code>node tools/experimentos.js sensibilidad</code>'],
      ],
      archivos: [botonArchivo('sensibilidad.csv', () => lab.aCSV(sen), 'text/csv')],
    }));
    const sel = h('select', { 'aria-label': 'Parámetro de sensibilidad' }, params.map((p) => h('option', { value: p }, NOMBRES_SEN[p] || p)));
    const zona = h('div', { class: 'lab-rejilla' });
    cont.append(h('div', { class: 'lab-tabla-barra' }, h('label', null, 'Parámetro ', sel)), zona);
    const pintar = () => {
      zona.innerHTML = '';
      const p = sel.value;
      const filas = sen.filter((f) => f.parametro === p);
      const niveles = [...new Set(filas.map((f) => f.N_a))];
      const base = CH.config.porDefecto()[p];
      zona.appendChild(lab.tarjeta({
        titulo: 'Supervivencia frente a ' + (NOMBRES_SEN[p] || p), subtitulo: 'Una curva por nivel de saturación, banda = IC 95 %', nombre: 'sensibilidad_' + p,
        fuente: 'resultados/sensibilidad.csv', n: 'N = 300 por punto', ancho: 'doble',
        interpretacion: interpretacionSen(p, filas),
        dibujar: (c) => lab.g.plano(c, {
          x: { titulo: NOMBRES_SEN[p] || p }, y: { titulo: 'Supervivencia', min: 0, max: 1, fmt: (v) => num(100 * v, 0) + ' %', fmtTip: (v) => pct(v) },
          capas: niveles.flatMap((n) => {
            const s = filas.filter((f) => f.N_a === n).sort((a, b) => a.valor - b.valor);
            return [{ tipo: 'banda', color: lab.g.NIVEL[n], puntos: s.map((f) => [f.valor, f.ic_lo, f.ic_hi]) },
              { tipo: 'linea', nombre: 'N_a = ' + n, color: lab.g.NIVEL[n], marcadores: true, puntos: s.map((f) => [f.valor, f.supervivencia]) }];
          }).concat([{ tipo: 'refX', x: base, etiqueta: 'Valor base', color: lab.g.C.gris }]),
        }),
        datos: () => filas,
      }));
    };
    sel.addEventListener('change', pintar);
    pintar();
    const resumen = [];
    for (const p of params) for (const n of [...new Set(sen.filter((f) => f.parametro === p).map((f) => f.N_a))]) {
      const s = sen.filter((f) => f.parametro === p && f.N_a === n).sort((a, b) => a.valor - b.valor);
      const a = s[0], b = s[s.length - 1];
      resumen.push({ parametro: NOMBRES_SEN[p] || p, N_a: n, rango: `${num(a.valor, 2)} → ${num(b.valor, 2)}`, s_ini: a.supervivencia, s_fin: b.supervivencia, delta: b.supervivencia - a.supervivencia, solapan: a.ic_hi >= b.ic_lo && b.ic_hi >= a.ic_lo ? 'Sí' : 'No' });
    }
    const zt = h('div');
    cont.appendChild(lab.seccion('Resumen entre los extremos evaluados', 'Cambio de la supervivencia entre el menor y el mayor valor estudiado. Si los intervalos de los extremos no se solapan, la diferencia es estadísticamente clara con N = 300.', zt));
    lab.tablaInteractiva(zt, {
      nombre: 'sensibilidad_extremos', porPagina: 12, filtros: ['N_a'],
      columnas: [{ k: 'parametro', t: 'Parámetro' }, { k: 'N_a', t: 'N_a', num: true }, { k: 'rango', t: 'Valores' }, { k: 's_ini', t: 'Ŝ inicial', num: true, fmt: (v) => pct(v) }, { k: 's_fin', t: 'Ŝ final', num: true, fmt: (v) => pct(v) }, { k: 'delta', t: 'ΔŜ', num: true, fmt: (v) => (v >= 0 ? '+' : '') + num(100 * v, 1) + ' pp' }, { k: 'solapan', t: '¿IC solapados?' }],
      filas: resumen,
    });
  }
  function interpretacionSen(p, filas) {
    const n = Math.max(...filas.map((f) => f.N_a));
    const s = filas.filter((f) => f.N_a === n).sort((a, b) => a.valor - b.valor);
    const d = s[s.length - 1].supervivencia - s[0].supervivencia;
    const dir = d > 0 ? 'aumenta' : 'disminuye';
    return `Con N_a = ${n}, al pasar de ${num(s[0].valor, 2)} a ${num(s[s.length - 1].valor, 2)} la supervivencia ${dir} ${num(Math.abs(100 * d), 1)} puntos porcentuales (de ${pct(s[0].supervivencia)} a ${pct(s[s.length - 1].supervivencia)}).`;
  }

  // ---------------------------------------------------------------- 4. comparación ambiental
  function vistaAmbiental(cont) {
    const cmp = D().comparacion_boya;
    cont.appendChild(fichaRegistro({
      tipo: 'auxiliar', etiqueta: 'Experimento auxiliar', titulo: 'Comparación ambiental: escenario base frente a ajuste NDBC 42058',
      campos: [
        ['Tamaño muestral', 'N = 300 por nivel y escenario. No sustituye al Monte Carlo principal de N = 1000.'],
        ['Escenarios', '<b>modelo_base</b>: k_w = 2, c_w = 8 m/s, H_s = 1,25 m, σ_ln = 0,35, T_p = 6 s · <b>boya_42058</b>: parámetros de viento y oleaje ajustados por máxima verosimilitud a la serie histórica'],
        ['Método', 'IC de Wilson al 95 %; mismas semillas en ambos escenarios'],
        ['Procedimiento', '<code>node tools/experimentos.js boya</code>'],
      ],
      archivos: [botonArchivo('comparacion_boya.csv', () => lab.aCSV(cmp), 'text/csv')],
    }));
    cont.appendChild(tarjetaComparacionBoya());
  }
  function tarjetaComparacionBoya() {
    const cmp = D().comparacion_boya;
    const niveles = [...new Set(cmp.map((f) => f.N_a))];
    return lab.tarjeta({
      titulo: 'Supervivencia: escenario base frente a ajuste de la boya', subtitulo: 'Barras de error = IC 95 % de Wilson', nombre: 'comparacion_ambiental', ancho: 'doble',
      fuente: 'resultados/comparacion_boya.csv', n: 'N = 300 por punto (auxiliar)',
      interpretacion: 'En los tres niveles los intervalos se solapan, así que con N = 300 no hay una diferencia estadísticamente clara. En N_a = 20 la boya da una estimación puntual algo menor (18,0 % frente a 23,3 %) porque su H_s mediana de 1,49 m aumenta el clutter.',
      dibujar: (c) => lab.g.plano(c, {
        x: { tipo: 'cat', categorias: niveles.map((n) => 'N_a = ' + n) }, y: { titulo: 'Supervivencia', min: 0, max: 1, fmt: (v) => num(100 * v, 0) + ' %', fmtTip: (v) => pct(v) },
        capas: [
          { tipo: 'errores', nombre: 'Escenario base (modelo)', color: lab.g.C.azul, desplazamiento: -0.12, puntos: niveles.map((n, i) => { const f = cmp.find((x) => x.N_a === n && x.escenario === 'modelo_base'); return [i, f.supervivencia, f.ic_lo, f.ic_hi]; }), rotulos: (p) => pct(p[1]) },
          { tipo: 'errores', nombre: 'Ajuste NDBC 42058', color: lab.g.C.verde, forma: 'cuadro', desplazamiento: 0.12, puntos: niveles.map((n, i) => { const f = cmp.find((x) => x.N_a === n && x.escenario === 'boya_42058'); return [i, f.supervivencia, f.ic_lo, f.ic_hi]; }), rotulos: (p) => pct(p[1]) },
        ],
      }),
      datos: () => cmp,
    });
  }
  lab.tarjetaComparacionBoya = tarjetaComparacionBoya;

  // ---------------------------------------------------------------- 5. ejecución interactiva
  const registroSesion = [];
  function vistaInteractiva(cont) {
    cont.appendChild(h('div', { class: 'lab-aviso' }, lab.sello('usuario', 'Resultados del usuario'),
      h('p', null, 'Estas ejecuciones se calculan ahora en tu navegador con la configuración activa. Se registran aparte y nunca reemplazan los resultados oficiales del documento. Las curvas se dibujan con el componente original del cuaderno.')));
    const preset = h('button', { class: 'sec', onclick: () => {
      const n = document.querySelector('#mc-n'), niv = document.querySelector('#mc-niveles'), sem = document.querySelector('#mc-semilla');
      n.value = '1000'; niv.value = '5, 10, 20'; sem.value = '1000';
      preset.textContent = 'Valores del estudio oficial cargados';
      setTimeout(() => (preset.textContent = 'Cargar diseño del estudio oficial (N = 1000, semillas desde 1000)'), 2500);
    } }, 'Cargar diseño del estudio oficial (N = 1000, semillas desde 1000)');
    cont.appendChild(h('div', { class: 'acciones lab-preset' }, preset, h('span', { class: 'ayuda' }, 'Con la configuración por defecto debe reproducir 96,2 %, 91,1 % y 21,3 %. Tarda varios minutos: son 3000 corridas.')));
    const hoja = document.getElementById('t-mc');
    if (hoja) { hoja.hidden = false; hoja.classList.add('lab-hoja-incrustada'); cont.appendChild(hoja); }
    const zona = h('div');
    cont.appendChild(lab.seccion('Registro de ejecuciones de esta sesión', 'Cada ejecución guarda semilla base, fecha, número de corridas, huella de la configuración, parámetros distintos de la base, tiempo de procesamiento medido y método estadístico. Se borra al recargar la página: expórtalo si lo necesitas.', zona));
    const tabla = lab.tablaInteractiva(zona, {
      nombre: 'registro_experimentos_usuario', porPagina: 10,
      columnas: [
        { k: 'id', t: 'Id' }, { k: 'tipo', t: 'Tipo' }, { k: 'fecha', t: 'Fecha' }, { k: 'corridas', t: 'Corridas', num: true }, { k: 'niveles', t: 'Niveles / valores' },
        { k: 'semilla', t: 'Semilla base', num: true }, { k: 'config', t: 'Configuración' }, { k: 'ms', t: 'Tiempo [s]', num: true, fmt: (v) => num(v / 1000, 1) },
        { k: 'resultado', t: 'Resultado' }, { k: 'oficial', t: 'Frente al oficial' },
      ],
      filas: registroSesion,
    });
    cont.appendChild(h('div', { class: 'acciones' }, h('button', { class: 'sec', onclick: () => lab.descargar('registro_experimentos.json', JSON.stringify(registroSesion.map((r) => r.completo), null, 2), 'application/json') }, 'Exportar registro completo (JSON)')));
    document.addEventListener('ch:experimento', () => tabla.actualizar(registroSesion));
  }
  document.addEventListener('ch:experimento', (ev) => {
    const d = ev.detail;
    const id = 'U' + String(registroSesion.length + 1).padStart(3, '0');
    const dif = diferenciasConfig(d.params);
    let resultado = '', oficial = '—';
    if (d.tipo === 'montecarlo') {
      resultado = d.filas.map((f) => `N_a ${f.N_a}: ${pct(f.supervivencia)} [${pct(f.ic_lo)}; ${pct(f.ic_hi)}]`).join(' · ');
      if (!dif.filter((x) => !/^N_a =|^semilla =|^modo =/.test(x)).length && d.base === 1000 && d.N === 1000) {
        const ok = d.filas.every((f) => { const m = D().montecarlo.find((x) => x.N_a === f.N_a); return !m || m.sobrevivientes === f.sobrevivientes; });
        oficial = ok ? 'Coincide exactamente' : 'Difiere';
      } else oficial = 'Diseño distinto';
    } else {
      resultado = `${d.parametro}: ${d.filas.length} puntos`;
    }
    registroSesion.push({
      id, tipo: d.tipo === 'montecarlo' ? 'Monte Carlo' : 'Sensibilidad', fecha: d.fecha.toLocaleString('es-CO'), corridas: d.corridas, niveles: d.tipo === 'montecarlo' ? d.niveles.join(', ') : `${d.parametro} = ${d.valores.join(', ')} · N_a ${d.niveles.join(', ')}`,
      semilla: d.base, config: `${huella(d.params)}${dif.length ? ' · ' + dif.length + ' cambios' : ' · base'}`, ms: d.ms, resultado, oficial,
      completo: { id, tipo: d.tipo, fecha_iso: d.fecha.toISOString(), corridas_por_punto: d.N, corridas_totales: d.corridas, niveles: d.niveles, valores: d.valores, parametro: d.parametro, semilla_base: d.base, esquema_semillas: 'semilla base + i (comunes a todos los niveles)', metodo: 'Proporción con IC de Wilson al 95 % (z = 1,959964)', tiempo_procesamiento_ms: Math.round(d.ms), huella_config: huella(d.params), cambios_respecto_base: dif, configuracion: d.params, resultados: d.filas },
    });
  });

  lab.vistas = lab.vistas || {};
  lab.vistas.experimentos = {
    titulo: 'Experimentos',
    descripcion: 'Resultados oficiales del documento y ejecuciones interactivas, siempre separados.',
    montar(cont) {
      lab.pestanas(cont, [
        { id: 'oficial', titulo: 'Monte Carlo oficial (N = 1000)', render: vistaOficial },
        { id: 'comparacion', titulo: 'Determinístico y estocástico', render: vistaComparacion },
        { id: 'sensibilidad', titulo: 'Sensibilidad', render: vistaSensibilidad },
        { id: 'ambiental', titulo: 'Comparación ambiental (N = 300)', render: vistaAmbiental },
        { id: 'interactivo', titulo: 'Ejecución interactiva', render: vistaInteractiva },
      ], 'experimentos');
    },
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
