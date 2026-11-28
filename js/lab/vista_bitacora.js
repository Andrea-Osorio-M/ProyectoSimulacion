/* ==========================================================================
 * lab/vista_bitacora.js — Vista «Bitácora» y ficha de la corrida
 * --------------------------------------------------------------------------
 * Trazabilidad de la corrida activa a partir de los eventos REALES que el
 * motor registra en sim.eventos. Clasifica cada texto por su evento formal
 * (regla T1–T18 de CH.TRANSICIONES) o por su forma, sin inventar eventos.
 * También construye la ficha de la corrida del Observatorio, generada solo
 * con los contadores del motor (sim.est, sim.resultado).
 * ========================================================================== */
(function (G) {
  'use strict';
  const CH = (G.CH = G.CH || {});
  const lab = (CH.lab = CH.lab || {});
  const { h, num } = lab;

  const CATEGORIA = {
    LANZAMIENTO: 'Lanzamiento de amenaza', DETECCION_INICIAL: 'Detección', CONFIRMACION_TRACK: 'Evaluación', RECONFIRMACION_TRACK: 'Evaluación', RECLASIFICACION_INOCUA: 'Evaluación',
    ASIGNACION_INTERCEPTOR: 'Enganche', INTERCEPCION_EXITOSA: 'Neutralización', FALLO_INTERCEPTOR: 'Fallo de interceptor', FALLO_SIN_TRACK: 'Fallo de interceptor',
    REENGANCHE: 'Re-enganche', PERDIDA_TRACK: 'Pérdida de track', IMPACTO: 'Impacto',
  };
  const ORDEN_CAT = ['Lanzamiento de amenaza', 'Detección', 'Evaluación', 'Enganche', 'Lanzamiento de interceptor', 'Neutralización', 'Fallo de interceptor', 'Re-enganche', 'Pérdida de track', 'Descarte por TTI', 'Saturación del radar', 'Impacto', 'Fin de la corrida'];
  let codigoEstado = null;
  function codigo(nombre) {
    if (!codigoEstado) codigoEstado = Object.fromEntries(Object.entries(CH.NOMBRE_ESTADO).map(([k, v]) => [v, k]));
    return codigoEstado[nombre] || nombre;
  }
  /** Convierte un evento {t, texto} del motor en una fila clasificada. */
  function clasificar(e, i) {
    const f = { n: i + 1, t: e.t, texto: e.texto, categoria: 'Otro', amenaza: '', interceptor: '', regla: '', transicion: '', severidad: '' };
    let m = e.texto.match(/^Amenaza (\d+): (.+?) → (.+?) \[(\w+)\]\.\s*(.*)$/);
    if (m) {
      const de = codigo(m[2]), a = codigo(m[3]);
      const regla = CH.TRANSICIONES.find((r) => r.estadoActual === de && r.evento === m[4] && r.nuevoEstado === a);
      f.amenaza = m[1]; f.transicion = `${de} → ${a}`; f.regla = regla ? regla.id : ''; f.categoria = CATEGORIA[m[4]] || m[4];
      if (m[4] === 'IMPACTO') f.severidad = /LETAL/.test(m[5]) ? 'crítico' : 'aviso';
      else if (m[4] === 'INTERCEPCION_EXITOSA') f.severidad = 'éxito';
      else if (/FALLO/.test(m[4])) f.severidad = 'aviso';
      return f;
    }
    if ((m = e.texto.match(/^Interceptor (\d+) lanzado contra amenaza (\d+)/))) { f.interceptor = m[1]; f.amenaza = m[2]; f.categoria = 'Lanzamiento de interceptor'; return f; }
    if ((m = e.texto.match(/^Amenaza (\d+) reclasificada/))) { f.amenaza = m[1]; f.categoria = 'Evaluación'; return f; }
    if ((m = e.texto.match(/^Amenaza (\d+): track perdido/))) { f.amenaza = m[1]; f.categoria = 'Pérdida de track'; f.severidad = 'aviso'; return f; }
    if ((m = e.texto.match(/^Amenaza (\d+): TTI/))) { f.amenaza = m[1]; f.categoria = 'Descarte por TTI'; f.severidad = 'aviso'; return f; }
    if ((m = e.texto.match(/^Radar saturado: amenaza (\d+)/))) { f.amenaza = m[1]; f.categoria = 'Saturación del radar'; f.severidad = 'aviso'; return f; }
    if (/^Fin:/.test(e.texto)) { f.categoria = 'Fin de la corrida'; f.severidad = /SOBREVIVE/.test(e.texto) ? 'éxito' : 'crítico'; return f; }
    return f;
  }
  function idCorrida(sim) {
    const P = sim.P;
    return `${P.modo === 'deterministico' ? 'DET' : 'EST'}-${P.semilla}-Na${P.N_a}-${lab.huella ? lab.huella(P) : ''}`;
  }
  function metadatos(sim) {
    const dif = lab.diferenciasConfig ? lab.diferenciasConfig(sim.P) : [];
    return {
      corrida: idCorrida(sim), modo: sim.det ? 'determinístico' : 'estocástico', semilla: sim.P.semilla, N_a: sim.P.N_a, integrador: sim.P.integrador, dt_s: sim.P.dt,
      t_simulado_s: Number(sim.t.toFixed(2)), t_max_s: sim.P.t_max, finalizada: !!sim.fin, huella_config: lab.huella ? lab.huella(sim.P) : '', cambios_respecto_base: dif,
      Hs_m: Number(sim.Hs.toFixed(3)), viento_ms: Number(sim.vientoVel.toFixed(3)), viento_dir_hacia_deg: Number(sim.vientoDir.toFixed(1)),
      procedencia: 'Eventos registrados por el motor (sim.eventos) durante la corrida activa del Observatorio',
      exportado: new Date().toISOString(),
    };
  }

  // ---------------------------------------------------------------- vista Bitácora
  function montarBitacora(cont) {
    const cab = h('div', { class: 'lab-registro' });
    const chips = h('div', { class: 'lab-chips', role: 'group', 'aria-label': 'Eventos por categoría' });
    const zona = h('div');
    cont.append(cab, lab.seccion('Eventos por categoría', 'Haz clic en una categoría para filtrar la tabla. Los conteos se actualizan mientras la corrida avanza.', chips),
      lab.seccion('Registro de eventos', 'Cada fila es un evento real del motor. La regla T1–T18 se identifica con la tabla formal de transiciones.', zona));
    let filas = [];
    const tabla = lab.tablaInteractiva(zona, {
      nombre: 'bitacora_corrida', porPagina: 40, placeholder: 'Buscar texto, amenaza o transición…', filtros: ['categoria', 'amenaza', 'severidad'], nombresFiltro: { severidad: 'Severidad' },
      columnas: [
        { k: 'n', t: '#', num: true }, { k: 't', t: 't [s]', num: true, fmt: (v) => num(v, 2) }, { k: 'categoria', t: 'Categoría', fmt: (v, f) => h('span', { class: 'lab-cat ' + (f.severidad ? 'sev-' + f.severidad.normalize('NFD').replace(/[^a-z]/g, '') : '') }, v) },
        { k: 'amenaza', t: 'Amenaza', num: true }, { k: 'interceptor', t: 'Interceptor', num: true }, { k: 'transicion', t: 'Transición' }, { k: 'regla', t: 'Regla' }, { k: 'texto', t: 'Texto del motor', ancho: '38%' },
      ],
      filas,
    });
    const filtroCat = zona.querySelector('select');
    const acciones = h('div', { class: 'acciones' },
      h('button', { class: 'sec', onclick: () => { const s = CH.simActiva; if (s) lab.descargar(`bitacora_${idCorrida(s)}.json`, JSON.stringify({ metadatos: metadatos(s), eventos: filas }, null, 2), 'application/json'); } }, 'Exportar corrida completa (JSON con metadatos)'),
      h('button', { class: 'sec', onclick: () => { const s = CH.simActiva; if (s) lab.descargar(`bitacora_${idCorrida(s)}.csv`, lab.aCSV(filas, ['n', 't', 'categoria', 'amenaza', 'interceptor', 'transicion', 'regla', 'severidad', 'texto']), 'text/csv'); } }, 'Exportar todos los eventos (CSV)'));
    cont.appendChild(acciones);
    const vivo = document.getElementById('t-bitacora');
    if (vivo) {
      vivo.hidden = false;
      vivo.classList.add('lab-hoja-incrustada', 'lab-flujo');
      const det = h('details', { class: 'lab-seccion lab-flujo-envoltura' }, h('summary', null, 'Flujo en vivo (vista compacta original)'), vivo);
      cont.appendChild(det);
    }
    let nPintados = -1, simPintada = null;
    function refrescar(forzar) {
      const s = CH.simActiva;
      if (!s) return;
      if (!forzar && s === simPintada && s.eventos.length === nPintados && !(s.fin && cab.dataset.fin !== '1')) return;
      simPintada = s;
      nPintados = s.eventos.length;
      filas = s.eventos.map(clasificar);
      tabla.actualizar(filas);
      const md = metadatos(s);
      cab.dataset.fin = s.fin ? '1' : '0';
      cab.innerHTML = '';
      cab.append(
        h('header', null, lab.sello('corrida', 'Corrida activa'), h('h4', null, md.corrida)),
        h('dl', null,
          h('dt', null, 'Modo y semilla'), h('dd', null, `${md.modo} · semilla ${md.semilla} · N_a = ${md.N_a}`),
          h('dt', null, 'Integración'), h('dd', null, `${md.integrador.toUpperCase()} · Δt = ${num(md.dt_s, 3)} s`),
          h('dt', null, 'Tiempo simulado'), h('dd', null, `${num(md.t_simulado_s, 1)} s de ${md.t_max_s} s${md.finalizada ? ' · finalizada' : ''}`),
          h('dt', null, 'Ambiente de la corrida'), h('dd', null, `H_s = ${num(md.Hs_m, 2)} m · viento ${num(md.viento_ms, 2)} m/s hacia ${num(md.viento_dir_hacia_deg, 0)}°`),
          h('dt', null, 'Configuración'), h('dd', null, `Huella ${md.huella_config} · ${md.cambios_respecto_base.length ? md.cambios_respecto_base.join('; ') : 'configuración base sin cambios'}`),
          h('dt', null, 'Eventos registrados'), h('dd', null, String(filas.length))));
      const cuenta = {};
      for (const f of filas) cuenta[f.categoria] = (cuenta[f.categoria] || 0) + 1;
      chips.innerHTML = '';
      chips.appendChild(h('button', { class: 'lab-chip', onclick: () => { if (filtroCat) { filtroCat.value = ''; filtroCat.dispatchEvent(new Event('change')); } } }, 'Todas', h('b', null, String(filas.length))));
      for (const c of ORDEN_CAT.concat(Object.keys(cuenta).filter((k) => !ORDEN_CAT.includes(k)))) {
        if (!cuenta[c]) continue;
        chips.appendChild(h('button', { class: 'lab-chip', onclick: () => {
          if (!filtroCat) return;
          if (![...filtroCat.options].some((o) => o.value === c)) filtroCat.appendChild(h('option', { value: c }, c));
          filtroCat.value = c; filtroCat.dispatchEvent(new Event('change'));
        } }, c, h('b', null, String(cuenta[c]))));
      }
      // Mantener las opciones de los filtros al día con las nuevas categorías y amenazas
      zona.querySelectorAll('select').forEach((sel, i) => {
        const k = ['categoria', 'amenaza', 'severidad'][i];
        const vals = [...new Set(filas.map((f) => f[k]).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'es', { numeric: true }));
        const actual = sel.value;
        const primera = sel.options[0].textContent;
        sel.innerHTML = '';
        sel.appendChild(h('option', { value: '' }, primera));
        for (const v of vals) sel.appendChild(h('option', { value: v }, v));
        sel.value = vals.includes(actual) ? actual : '';
      });
    }
    refrescar(true);
    setInterval(() => { if (document.body.dataset.vistaActiva === 'bitacora') refrescar(false); }, 600);
    document.addEventListener('ch:nueva-simulacion', () => { nPintados = -1; if (document.body.dataset.vistaActiva === 'bitacora') refrescar(true); });
    document.addEventListener('ch:vista', (ev) => { if (ev.detail === 'bitacora') refrescar(true); });
  }

  // ---------------------------------------------------------------- ficha de la corrida (Observatorio)
  function pintarFicha() {
    const cont = document.getElementById('t-ficha');
    const s = CH.simActiva;
    if (!cont || cont.hidden || !s) return;
    const md = metadatos(s);
    const e = s.est;
    const totalLet = e.neutralizadas + e.impactosLetales;
    const fallos = e.capturasFallidas + e.pasadas + e.autodestruccion;
    const estado = s.fin ? (s.resultado.sobrevive ? 'Finalizada · el buque sobrevive' : `Finalizada · buque fuera de combate (${s.resultado.impactosLetales} impactos letales)`) : s.t > 0 ? 'En curso' : 'Sin iniciar';
    cont.innerHTML = '';
    cont.append(
      h('header', { class: 'lab-ficha-cabeza' }, h('span', { class: 'sobrelinea' }, 'FICHA DE LA CORRIDA'), h('strong', null, md.corrida), h('span', { class: 'lab-estado ' + (s.fin ? (s.resultado.sobrevive ? 'ok' : 'mal') : '') }, estado)),
      h('section', { class: 'modulo' }, h('h3', null, h('i'), 'Configuración'),
        h('dl', { class: 'lab-dl' },
          h('dt', null, 'Modo'), h('dd', null, md.modo), h('dt', null, 'Semilla'), h('dd', null, String(md.semilla)), h('dt', null, 'Amenazas N_a'), h('dd', null, String(md.N_a)),
          h('dt', null, 'Integrador · Δt'), h('dd', null, `${md.integrador.toUpperCase()} · ${num(md.dt_s, 3)} s`), h('dt', null, 'Tiempo simulado'), h('dd', null, `${num(s.t, 1)} s / ${md.t_max_s} s`),
          h('dt', null, 'Cambios frente a la base'), h('dd', null, md.cambios_respecto_base.length ? md.cambios_respecto_base.join('; ') : 'Ninguno'))),
      h('section', { class: 'modulo' }, h('h3', null, h('i'), 'Ambiente muestreado'),
        h('dl', { class: 'lab-dl' }, h('dt', null, 'Altura significativa H_s'), h('dd', null, num(s.Hs, 2) + ' m'), h('dt', null, 'Viento medio a 10 m'), h('dd', null, num(s.vientoVel, 2) + ' m/s'), h('dt', null, 'Rumbo del viento (hacia)'), h('dd', null, num(s.vientoDir, 0) + '°'), h('dt', null, 'Tasa de falsas alarmas λ_FA'), h('dd', null, num(s.lambdaFA, 3) + ' /barrido'))),
      h('section', { class: 'modulo' }, h('h3', null, h('i'), 'Resultados del motor'),
        h('dl', { class: 'lab-dl' },
          h('dt', null, 'Neutralizadas'), h('dd', null, String(e.neutralizadas) + (totalLet ? ` (${num((100 * e.neutralizadas) / totalLet, 1)} % de las letales)` : '')),
          h('dt', null, 'Impactos letales / inocuos'), h('dd', null, `${e.impactosLetales} / ${e.impactosInocuos}`),
          h('dt', null, 'Interceptores lanzados'), h('dd', null, `${e.interceptoresLanzados} de ${s.P.N_int}`),
          h('dt', null, 'Fallos (captura · pasada · autodestrucción)'), h('dd', null, `${fallos} (${e.capturasFallidas} · ${e.pasadas} · ${e.autodestruccion})`),
          h('dt', null, 'Re-enganches'), h('dd', null, String(e.reenganches)),
          h('dt', null, 'Rechazos por capacidad / descartes TTI'), h('dd', null, `${e.rechazosCapacidad} / ${e.descartesTTI}`),
          h('dt', null, 'Pérdidas de track'), h('dd', null, String(e.perdidasTrack)),
          h('dt', null, 'Falsas alarmas'), h('dd', null, String(e.falsasAlarmas)))),
      h('p', { class: 'ayuda' }, 'Todos los valores salen de los contadores del motor (sim.est) en el instante actual. La ficha no calcula resultados propios.'),
      h('div', { class: 'acciones' },
        h('button', { class: 'sec', onclick: () => lab.descargar(`ficha_${md.corrida}.json`, JSON.stringify({ metadatos: md, contadores: s.est, resultado: s.fin ? s.resultado : null, configuracion: s.P }, null, 2), 'application/json') }, 'Exportar JSON'),
        h('button', { class: 'sec', onclick: () => lab.descargar(`ficha_${md.corrida}.csv`, lab.aCSV([Object.assign({}, md, { cambios_respecto_base: md.cambios_respecto_base.join('; ') }, s.est)]), 'text/csv') }, 'Exportar CSV')));
  }
  let ultimaFicha = '';
  setInterval(() => {
    const s = CH.simActiva;
    const cont = document.getElementById('t-ficha');
    if (!s || !cont || cont.hidden) return;
    const clave = `${s.t}|${s.fin}|${s.P.semilla}`;
    if (clave === ultimaFicha) return;
    ultimaFicha = clave;
    pintarFicha();
  }, 400);

  lab.bitacora = { clasificar, metadatos, idCorrida, pintarFicha };
  lab.vistas = lab.vistas || {};
  lab.vistas.bitacora = {
    titulo: 'Bitácora',
    descripcion: 'Trazabilidad científica de la corrida activa con eventos reales del motor.',
    montar: montarBitacora,
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
