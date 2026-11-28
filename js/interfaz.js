/* ==========================================================================
 * interfaz.js — Conecta el motor con la página: animación, tablas,
 * parámetros editables, Monte Carlo y sensibilidad.
 * ========================================================================== */
(function () {
  'use strict';
  const CH = window.CH;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const fmt = (x, d) => (Number.isFinite(x) ? x.toFixed(d).replace('.', ',') : '—');
  const NOMBRE = CH.NOMBRE_ESTADO;
  const META = Object.fromEntries(CH.config.PARAMETROS.map((p) => [p.k, p]));

  let params = CH.config.porDefecto();
  let sim = null;
  let corriendo = false;
  let ultimoFrame = performance.now();
  let ultimoPanel = 0;
  let panelSucio = true;
  let nEventosPintados = 0;
  let pendiente = 0;
  let ultimoMapa = -Infinity;
  let tiempoVista = NaN, seleccionVista, anchoCarta, altoCarta;
  const cuaderno = document.querySelector('[data-panel]');
  const vista = { rango: 40000, seleccion: null };
  let escena = null; // vista 3D (null si el equipo no tiene WebGL)
  let posiciones2D = [];
  let posicionesMapa = [];

  // -------------------------------------------------------------- vista
  function iniciarVista() {
    if (CH.Escena3D && CH.Escena3D.disponible()) {
      try {
        escena = new CH.Escena3D($('#escena'), { alSeleccionar: seleccionar });
        CH.escenaActiva = escena; // acceso para depuración desde la consola
        return;
      } catch (e) {
        console.error('No se pudo iniciar la escena 3D', e);
        escena = null;
      }
    }
    // Respaldo sin WebGL: tablero 2D a pantalla completa
    $('#escena').hidden = true;
    $('#lienzo-2d').hidden = false;
    $('.hud-camara').hidden = true;
    $('.hud-mapa').hidden = true;
    $('.calidad').hidden = true;
    $('.capa-tablero').hidden = true;
    $$('.capa-3d').forEach(el => { el.hidden = true; });
    $('.rotulo-buque').hidden = true;
    $('[data-vista]').textContent = 'Carta superior';
    const aviso = document.createElement('p');
    aviso.className = 'hud aviso-2d';
    aviso.textContent = 'Este equipo no tiene WebGL disponible: se muestra el tablero 2D. La simulación funciona igual.';
    $('.visor').appendChild(aviso);
  }
  function seleccionar(a) {
    vista.seleccion = a;
    if (!a && escena && escena.modo === 'seguir') camara('perspectiva');
    panelSucio = true;
  }
  function camara(modo) {
    if (!escena) return;
    if (modo === 'seguir' && !(vista.seleccion && vista.seleccion.vuelo)) {
      const a = sim.amenazas.find((x) => x.vuelo && x.estado === 'ENG') || sim.amenazas.find((x) => x.vuelo);
      if (!a) return;
      vista.seleccion = a;
      panelSucio = true;
    }
    escena.seleccion = vista.seleccion;
    escena.camara(modo);
    $$('.hud-camara button').forEach((b) => {
      b.classList.toggle('activo', b.dataset.cam === modo);
      b.setAttribute('aria-pressed', String(b.dataset.cam === modo));
    });
    const nombres = {orbital:'Órbita del buque', cubierta:'Vista de cubierta', perspectiva:'Observación general', cenital:'Vista cenital', lateral:'Panorámica lateral', libre:'Cámara libre', seguir:'Seguimiento visual'};
    $('[data-vista]').textContent = nombres[modo];
    $('[data-escala]').hidden = ['orbital','cubierta','libre'].includes(modo);
    $('.rotulo-buque').hidden = modo !== 'orbital' && modo !== 'cubierta';
    escena.necesitaDibujo = true;
    if (modo === 'libre') escena.cont.focus({preventScroll:true});
  }

  // -------------------------------------------------------------- simulación
  function nuevaSimulacion() {
    sim = new CH.Simulacion(params, { registrar: true });
    CH.simActiva = sim; // lectura para las vistas del laboratorio (no modifican el motor)
    CH.paramsActivos = params;
    tiempoVista = NaN;
    ultimoMapa = -Infinity;
    pendiente = 0;
    vista.seleccion = null;
    nEventosPintados = 0;
    $('#bitacora').innerHTML = '';
    $('#e-fin').hidden = true;
    if (escena) {
      escena.reiniciar(sim);
      if (escena.modo === 'seguir') camara('perspectiva');
    }
    pausar();
    pintarTodo();
    document.dispatchEvent(new CustomEvent('ch:nueva-simulacion'));
  }
  function reproducir() {
    if (sim.fin) nuevaSimulacion();
    corriendo = true;
    ultimoFrame = performance.now();
    document.body.classList.add('en-marcha');
    $('[data-estado]').textContent = 'En ejecución';
    $('[data-estado]').dataset.activa = 'true';
    $('#b-play').textContent = 'Pausar';
  }
  function pausar() {
    corriendo = false;
    document.body.classList.remove('en-marcha');
    $('[data-estado]').textContent = sim && sim.fin ? 'Finalizada' : 'En pausa';
    $('[data-estado]').dataset.activa = 'false';
    $('#b-play').textContent = sim && sim.fin ? 'Repetir' : sim && sim.t > 0 ? 'Continuar' : 'Iniciar';
    panelSucio = true;
  }
  function avanzar(segundos) {
    const pasos = Math.round(segundos / sim.P.dt);
    for (let i = 0; i < pasos && !sim.fin; i++) sim.paso();
  }
  /** Bucle de animación: siempre dibuja (la cámara se puede mover en pausa). */
  function bucle(ahora) {
    const dtReal = Math.max(0, (ahora - ultimoFrame) / 1000);
    ultimoFrame = ahora;
    if (corriendo && !document.hidden) {
      pendiente += dtReal * Number($('#c-vel').value);
      // Presupuesto por cuadro. El saldo fraccionario queda para el siguiente.
      const pasos = Math.min(250, Math.floor(pendiente / sim.P.dt));
      for (let i = 0; i < pasos && !sim.fin; i++) sim.paso();
      pendiente -= pasos * sim.P.dt;
      panelSucio = true;
      if (sim.fin) pausar();
    }
    pintarEscena();
    if (panelSucio && ahora - ultimoPanel > 150) {
      pintarPanel();
      ultimoPanel = ahora;
      panelSucio = corriendo;
    }
    requestAnimationFrame(bucle);
  }

  // -------------------------------------------------------------- pintura
  function pintarEscena() {
    const cambio = tiempoVista !== sim.t || seleccionVista !== vista.seleccion;
    if (escena) {
      if (cambio) {
        escena.sincronizar(sim, vista.seleccion);
        escena.necesitaDibujo = true;
      }
      escena.render();
    }
    const carta = escena ? $('#minimapa') : $('#lienzo-2d');
    const ancho = carta.clientWidth;
    const alto = carta.clientHeight;
    if (ancho && (ancho !== anchoCarta || alto !== altoCarta || seleccionVista !== vista.seleccion || sim.t !== ultimoMapa)) {
      if (escena) posicionesMapa = CH.render.dibujarCarta(carta, sim, vista);
      else posiciones2D = CH.render.dibujarCarta(carta, sim, vista);
      ultimoMapa = sim.t;
    }
    anchoCarta = ancho;
    altoCarta = alto;
    tiempoVista = sim.t;
    seleccionVista = vista.seleccion;
  }
  function pintarTodo() {
    pintarEscena();
    pintarPanel();
  }
  function pintarPanel() {
    const P = sim.P;
    $('[data-tiempo]').innerHTML = fmt(sim.t, 1) + ' <small>s</small>';
    $('[data-fin-tiempo]').textContent = fmt(P.t_max, 0) + ' s';
    $('.linea-tiempo progress').value = Math.min(1, sim.t / P.t_max);
    $('[data-ola]').innerHTML = fmt(sim.Hs, 2) + ' <small>m</small>';
    $('[data-viento]').innerHTML = fmt(sim.vientoVel, 1) + ' <small>m/s</small>';
    $('[data-periodo]').textContent = 'Periodo · ' + fmt(P.T_ola, 1) + ' s';
    $('[data-dir]').textContent = 'Dirección · ' + fmt(sim.vientoDir, 0) + '°';
    $('[data-rumbo]').textContent = fmt(P.rumbo_buque, 0) + '°';
    $('[data-aguja]').style.transform = 'rotate('+P.rumbo_buque+'deg)';
    $('[data-andar]').textContent = fmt(Math.hypot(...sim.velBuque)/(.5144444444),1)+' kn';
    $('[data-hud-ola]').textContent = fmt(sim.Hs,2)+' m';
    $('[data-modo]').textContent = sim.det ? 'Determinístico' : 'Estocástico';
    $('[data-escenario]').textContent = sim.det ? 'Escenario determinístico' : 'Escenario estocástico';
    $('[data-sem]').textContent = P.semilla;
    $('[data-paso]').textContent = fmt(P.dt, 2) + ' s';
    const rest = Math.max(0, P.t_max - sim.t);
    $('#e-t').textContent = `${fmt(sim.t, 1)} s · Δt ${fmt(P.dt, 2)} · -${fmt(rest, 0)} s`;
    $('#e-inv').textContent = `${sim.inventario} de ${P.N_int}`;
    $('#e-inv-barra').style.width = (P.N_int ? (100 * sim.inventario) / P.N_int : 0) + '%';
    $('#e-can').textContent = `${sim.canalesOcupados()}/${P.C_canal} · ${sim.capacidadUsada()}/${P.C_track}`;
    const totalLet = sim.est.neutralizadas + sim.est.impactosLetales;
    const tasaNeu = totalLet > 0 ? (100 * sim.est.neutralizadas) / totalLet : null;
    $('#e-neu').textContent = tasaNeu === null ? `${sim.est.neutralizadas}` : `${sim.est.neutralizadas} (${fmt(tasaNeu, 0)} %)`;
    const totalFallos = sim.est.capturasFallidas + sim.est.pasadas + sim.est.autodestruccion;
    $('#e-fal').textContent = `${totalFallos} / ${sim.est.reenganches}`;
    $('#e-let').textContent = `${sim.est.impactosLetales} / ${sim.est.impactosInocuos}`;
    $('#e-let').className = sim.est.impactosLetales > 0 ? 'mal' : '';
    $('#e-hs').textContent = `${fmt(sim.Hs, 2)} m · ${fmt(sim.vientoVel, 1)} m/s`;
    $('#e-seed').textContent = `${P.semilla} (${sim.det ? 'Det' : 'Est'})`;
    const f = $('#e-fin');
    f.hidden = !sim.fin;
    if (sim.fin) {
      f.className = 'veredicto ' + (sim.resultado.sobrevive ? 'ok' : 'mal');
      f.textContent = sim.resultado.sobrevive ? 'El buque sobrevive' : `Buque fuera de combate (${sim.resultado.impactosLetales} impactos letales)`;
    }
    if (cuaderno.value === 't-amenazas') {
      pintarResumenEstados();
      pintarTablaAmenazas();
      pintarDetalle();
    }
    if (document.body.dataset.vistaActiva === 'bitacora') pintarBitacora();
  }

  function pintarResumenEstados() {
    const c = { ESP: 0, ND: 0, RAS: 0, EVA: 0, ENG: 0, FAL: 0, NEU: 0, IMP: 0 };
    for (const a of sim.amenazas) c[a.estado] = (c[a.estado] || 0) + 1;
    const tot = sim.amenazas.length;
    const det = tot - c.ESP - c.ND;
    const totalLet = sim.est.neutralizadas + sim.est.impactosLetales;
    const tasaNeu = totalLet > 0 ? fmt((100 * sim.est.neutralizadas) / totalLet, 1) + ' %' : '—';
    const sup = sim.est.impactosLetales < sim.P.impactos_hundimiento ? '100 % (vivo)' : '0 % (hundido)';
    $('#resumen-estados').innerHTML = `
      <div><span>Totales / Det.</span><strong>${tot} / ${det}</strong></div>
      <div><span>Rast. / Eval.</span><strong>${c.RAS} / ${c.EVA}</strong></div>
      <div><span>Eng. / Fallo</span><strong>${c.ENG} / ${c.FAL}</strong></div>
      <div><span>Neut. / Imp.</span><strong>${c.NEU} / ${c.IMP}</strong></div>
      <div><span>Tasa neut.</span><strong>${tasaNeu}</strong></div>
      <div><span>Re-enganches</span><strong>${sim.est.reenganches}</strong></div>
      <div><span>Rech. cap./TTI</span><strong>${sim.est.rechazosCapacidad} / ${sim.est.descartesTTI}</strong></div>
      <div><span>Supervivencia</span><strong>${sup}</strong></div>`;
  }

  function pintarTablaAmenazas() {
    const tb = $('#tabla-amenazas tbody');
    const pb = sim.posBuque(sim.t);
    const filas = sim.amenazas.map((a) => {
      const vivo = a.vuelo;
      const d = vivo ? Math.hypot(a.s[0] - pb[0], a.s[1] - pb[1]) / 1000 : null;
      const tti = vivo && a.pred ? a.pred.tImp - sim.t : null;
      const clase = a.clasif ? `<span class="${a.clasif === 'letal' ? 'letal' : ''}">${a.clasif}</span>` : '—';
      return `<tr data-id="${a.id}" class="${a === vista.seleccion ? 'sel' : ''} ${!vivo && a.lanzada ? 'fin' : ''}">
        <td class="casco">${a.id}</td><td>${a.tipo === 'balistica' ? 'Balística' : 'Rasante'}</td>
        <td>${fichaEstado(a)}</td><td>${clase}</td>
        <td class="num">${d === null ? '—' : fmt(d, 1)}</td><td class="num">${vivo ? fmt(a.s[2], 0) : '—'}</td>
        <td class="num">${tti === null ? '—' : fmt(tti, 1)}</td><td class="num">${a.enganches}</td></tr>`;
    });
    tb.innerHTML = filas.join('');
  }
  function fichaEstado(a) {
    const texto = a.estado === 'IMP' ? (a.impactoLetal ? 'Impacto letal' : 'Impacto inocuo') : NOMBRE[a.estado];
    const clave = a.estado === 'IMP' && !a.impactoLetal ? 'IMPi' : a.estado === 'EVA' && a.clasif === 'letal' ? 'EVAl' : a.estado;
    return `<span class="ficha" data-e="${clave}">${texto}</span>`;
  }

  function pintarDetalle() {
    const a = vista.seleccion;
    const caja = $('#detalle');
    if (!a) {
      caja.innerHTML = '<p class="vacio">Haz clic en una amenaza, en la escena o en la tabla, para ver su ficha y su historial de estados.</p>';
      return;
    }
    const pb = sim.posBuque(sim.t);
    const vivo = a.vuelo;
    const d = vivo ? Math.hypot(a.s[0] - pb[0], a.s[1] - pb[1]) / 1000 : null;
    const rap = vivo ? Math.hypot(a.s[3], a.s[4], a.s[5]) : null;
    const tti = vivo && a.pred ? a.pred.tImp - sim.t : null;
    const visitados = new Set(a.historial.map((h) => h.a));
    const estados = ['ND', 'RAS', 'EVA', 'ENG', 'FAL', 'NEU', 'IMP'];
    const fsm = estados.map((e) => `<li class="${e === a.estado ? 'activo' : visitados.has(e) ? 'visitado' : ''}">${NOMBRE[e]}</li>`).join('');
    const hist = a.historial.slice().reverse().map((h) => `<li><b>${fmt(h.t, 1)} s</b><span>${NOMBRE[h.a]}${h.regla ? ` (${h.regla})` : ''}: ${h.motivo}</span></li>`).join('');
    caja.innerHTML = `<header><span class="num-casco">${a.id}</span>
        <div><strong>Amenaza ${a.tipo === 'balistica' ? 'balística' : 'rasante'}</strong>
        <small>Lanzada desde ${fmt(a.RL / 1000, 1)} km, rumbo ${Math.round(a.rumboL)}°</small></div>
        <span style="margin-left:auto">${fichaEstado(a)}</span></header>
      <div class="metricas">
        <div><span>Distancia</span><strong>${d === null ? '—' : fmt(d, 1) + ' km'}</strong></div>
        <div><span>Altura</span><strong>${vivo ? fmt(a.s[2], 0) + ' m' : '—'}</strong></div>
        <div><span>Rapidez</span><strong>${rap === null ? '—' : fmt(rap, 0) + ' m/s'}</strong></div>
        <div><span>Tiempo al impacto</span><strong>${tti === null ? '—' : fmt(tti, 1) + ' s'}</strong></div>
        <div><span>Clase</span><strong class="${a.clasif === 'letal' ? 'letal' : ''}">${a.clasif || '—'}</strong></div>
        <div><span>Enganches</span><strong>${a.enganches}</strong></div>
      </div>
      <ol class="fsm" aria-label="Máquina de estados">${fsm}</ol>
      <ol class="historial">${hist || '<li><b>—</b><span>Aún no se lanza.</span></li>'}</ol>
      ${escena && vivo ? '<div class="acciones"><button class="sec" data-accion="seguir">Seguir en la vista 3D</button><button class="sec" data-accion="soltar">Quitar selección</button></div>' : ''}`;
  }

  function pintarBitacora() {
    const lista = $('#bitacora');
    const filtro = $('#bit-filtro').value.trim().toLowerCase();
    if (filtro) {
      lista.innerHTML = sim.eventos.filter((e) => e.texto.toLowerCase().includes(filtro)).slice().reverse().map(itemEvento).join('');
      nEventosPintados = -1;
      return;
    }
    if (nEventosPintados === -1) { lista.innerHTML = ''; nEventosPintados = 0; }
    const nuevos = sim.eventos.slice(nEventosPintados);
    if (nuevos.length) {
      lista.insertAdjacentHTML('afterbegin', nuevos.slice().reverse().map(itemEvento).join(''));
      nEventosPintados = sim.eventos.length;
    }
  }
  function itemEvento(e) {
    const cls = /LETAL|fuera de combate/.test(e.texto) ? 'let' : /Neutralizada|SOBREVIVE/.test(e.texto) ? 'neu' : '';
    return `<li class="${cls}"><time>${fmt(e.t, 1)} s</time><span>${e.texto}</span></li>`;
  }

  // -------------------------------------------------------------- parámetros
  function construirFormulario() {
    const form = $('#form-param');
    const grupos = {};
    for (const p of CH.config.PARAMETROS) (grupos[p.g] = grupos[p.g] || []).push(p);
    form.innerHTML = Object.entries(grupos).map(([g, ps]) => `<fieldset><legend>${g}</legend>${ps.map(campo).join('')}</fieldset>`).join('');
    form.addEventListener('input', (ev) => {
      const k = ev.target.name;
      if (!k) return;
      ev.target.closest('.campo').classList.toggle('cambiado', String(leerCampo(ev.target)) !== String(META[k].v));
    });
    const sel = $('#sen-param');
    sel.innerHTML = CH.config.PARAMETROS.filter((p) => p.t !== 's' && !['semilla', 'N_a', 't_max'].includes(p.k))
      .map((p) => `<option value="${p.k}">${p.n} (${p.s})</option>`).join('');
    sel.value = 'tau_fc';
  }
  function campo(p) {
    const id = 'p-' + p.k;
    const control = p.t === 's'
      ? `<select id="${id}" name="${p.k}">${p.op.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>`
      : `<input id="${id}" name="${p.k}" type="number" min="${p.min}" max="${p.max}" step="${p.p}">`;
    return `<label class="campo" for="${id}"><span>${p.n}<small>${p.s}</small></span>${control}<em>${p.u === '—' ? '' : p.u}</em></label>`;
  }
  function leerCampo(inp) {
    return META[inp.name].t === 's' ? inp.value : Number(inp.value);
  }
  function volcarParametros() {
    for (const p of CH.config.PARAMETROS) {
      const inp = document.getElementById('p-' + p.k);
      inp.value = params[p.k];
      inp.closest('.campo').classList.toggle('cambiado', String(params[p.k]) !== String(p.v));
    }
    $('#c-modo').value = params.modo;
    $('#c-semilla').value = params.semilla;
    $('#c-na').value = params.N_a;
  }
  function leerFormulario() {
    const nuevo = {};
    const errores = [];
    for (const p of CH.config.PARAMETROS) {
      const inp = document.getElementById('p-' + p.k);
      const v = leerCampo(inp);
      if (p.t !== 's' && (!Number.isFinite(v) || v < p.min || v > p.max)) errores.push(`${p.n}: debe estar entre ${p.min} y ${p.max}`);
      nuevo[p.k] = v;
    }
    if (nuevo.R_bal_min > nuevo.R_bal_max) errores.push('La distancia mínima de lanzamiento balístico supera la máxima');
    if (nuevo.R_ras_min > nuevo.R_ras_max) errores.push('La distancia mínima de lanzamiento rasante supera la máxima');
    if (errores.length) { alertaPanel(errores.join('\n')); return null; }
    return nuevo;
  }
  function alertaPanel(texto) {
    let a = $('#t-param .error');
    if (!a) { a = document.createElement('p'); a.className = 'ayuda error'; a.style.color = '#c8102e'; a.style.whiteSpace = 'pre-line'; $('#t-param .acciones').after(a); }
    a.textContent = texto;
    a.hidden = !texto;
  }
  function descargar(nombre, contenido, tipo) {
    const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
    const a = document.createElement('a');
    a.href = url; a.download = nombre; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // -------------------------------------------------------------- Monte Carlo
  function listaNumeros(txt) {
    return txt.split(/[;,\s]+/).map((s) => Number(s.replace(',', '.'))).filter((x) => Number.isFinite(x));
  }
  /** Ejecuta un lote de trabajos por bloques para no congelar la página. */
  function ejecutarPorBloques(trabajos, alAvanzar) {
    return new Promise((resolve) => {
      const res = [];
      let i = 0;
      function bloque() {
        const t0 = performance.now();
        while (i < trabajos.length && performance.now() - t0 < 40) res.push(trabajos[i++]());
        alAvanzar(i, trabajos.length);
        if (i < trabajos.length) setTimeout(bloque, 0); else resolve(res);
      }
      bloque();
    });
  }
  function progreso(sel, i, n) {
    const p = $(sel);
    p.hidden = i >= n;
    p.querySelector('i').style.width = (100 * i) / n + '%';
    p.querySelector('span').textContent = `${i} de ${n} corridas`;
  }

  let ultimoMC = null;
  async function correrMC() {
    const N = Math.max(10, Math.round(Number($('#mc-n').value)));
    const niveles = listaNumeros($('#mc-niveles').value).map(Math.round).filter((x) => x >= 1);
    const base = Math.round(Number($('#mc-semilla').value)) >>> 0;
    if (!niveles.length) return;
    const btn = $('#b-mc');
    btn.disabled = true;
    const t0 = performance.now();
    const trabajos = [];
    for (const Na of niveles) for (let i = 0; i < N; i++) {
      trabajos.push(() => ({ Na, i, r: new CH.Simulacion(Object.assign({}, params, { N_a: Na, semilla: base + i, modo: 'estocastico' })).correr() }));
    }
    const res = await ejecutarPorBloques(trabajos, (i, n) => progreso('#p-mc', i, n));
    const filas = niveles.map((Na) => {
      const rs = res.filter((x) => x.Na === Na).map((x) => x.r);
      const s = CH.mc.resumir(rs);
      const det = new CH.Simulacion(Object.assign({}, params, { N_a: Na, modo: 'deterministico' })).correr();
      return Object.assign({ N_a: Na, det: det.sobrevive, detLetales: det.impactosLetales }, s);
    });
    ultimoMC = { filas, res };
    CH.graficos.supervivencia($('#mc-grafico'), filas);
    const tb = $('#mc-tabla tbody');
    tb.innerHTML = filas.map((f) => `<tr><td class="num">${f.N_a}</td><td class="num">${f.n}</td><td class="num">${fmt(100 * f.supervivencia, 1)} %</td>
      <td class="num">${fmt(100 * f.ic_lo, 1)} – ${fmt(100 * f.ic_hi, 1)} %</td><td class="num">${Number.isFinite(f.tasaNeutralizacion) ? fmt(100 * f.tasaNeutralizacion, 1) + ' %' : '—'}</td><td class="num">${fmt(f.impactosLetales_media, 2)}</td>
      <td class="num">${fmt(f.interceptores_media, 1)}</td><td>${f.det ? 'Sobrevive' : `Fuera de combate (${f.detLetales})`}</td></tr>`).join('');
    $('#mc-tabla').hidden = false;
    $('#b-mc-csv').disabled = false;
    btn.disabled = false;
    document.dispatchEvent(new CustomEvent('ch:experimento', { detail: { tipo: 'montecarlo', fecha: new Date(), ms: performance.now() - t0, N, niveles, base, corridas: trabajos.length, params: Object.assign({}, params), filas } }));
  }
  function csvMC() {
    if (!ultimoMC) return;
    const cab = ['N_a', 'corrida', 'semilla', 'sobrevive', 'impactosLetales', 'impactosInocuos', 'neutralizadas', 'interceptoresLanzados', 'reenganches', 'rechazosCapacidad', 'descartesTTI', 'Hs', 'viento'];
    const base = Math.round(Number($('#mc-semilla').value));
    const lineas = ultimoMC.res.map((x) => [x.Na, x.i, base + x.i, x.r.sobrevive ? 1 : 0, x.r.impactosLetales, x.r.impactosInocuos, x.r.neutralizadas, x.r.interceptoresLanzados, x.r.reenganches, x.r.rechazosCapacidad, x.r.descartesTTI, x.r.Hs.toFixed(3), x.r.viento.toFixed(2)].join(','));
    descargar('montecarlo_corridas.csv', [cab.join(',')].concat(lineas).join('\n'), 'text/csv');
  }

  async function correrSensibilidad() {
    const k = $('#sen-param').value;
    const valores = listaNumeros($('#sen-valores').value);
    const niveles = listaNumeros($('#sen-na').value).map(Math.round).filter((x) => x >= 1);
    const N = Math.max(10, Math.round(Number($('#sen-n').value)));
    const base = Math.round(Number($('#mc-semilla').value)) >>> 0;
    if (!valores.length || !niveles.length) return;
    $('#b-sen').disabled = true;
    const t0 = performance.now();
    const trabajos = [];
    for (const Na of niveles) for (const v of valores) for (let i = 0; i < N; i++) {
      trabajos.push(() => ({ Na, v, r: new CH.Simulacion(Object.assign({}, params, { [k]: v, N_a: Na, semilla: base + i, modo: 'estocastico' })).correr() }));
    }
    const res = await ejecutarPorBloques(trabajos, (i, n) => progreso('#p-sen', i, n));
    const filas = [];
    for (const Na of niveles) for (const v of valores) {
      const s = CH.mc.resumir(res.filter((x) => x.Na === Na && x.v === v).map((x) => x.r));
      filas.push({ N_a: Na, valor: v, supervivencia: s.supervivencia, ic_lo: s.ic_lo, ic_hi: s.ic_hi });
    }
    CH.graficos.sensibilidad($('#sen-grafico'), filas, `${META[k].n} (${META[k].s})`, META[k].u);
    $('#b-sen').disabled = false;
    document.dispatchEvent(new CustomEvent('ch:experimento', { detail: { tipo: 'sensibilidad', fecha: new Date(), ms: performance.now() - t0, N, niveles, valores, parametro: k, base, corridas: trabajos.length, params: Object.assign({}, params), filas } }));
  }

  function correrValidacion() {
    const F = CH.fisica;
    const P = params;
    const pasos = [0.2, 0.1, 0.05, 0.02, 0.01, 0.005];
    const v0 = 300;
    const th = (45 * Math.PI) / 180;
    const Rana = (v0 * v0 * Math.sin(2 * th)) / P.g;
    const ctxVacio = { P, kd: 0, wx: 0, wy: 0, viento: false };
    const tablaVacio = [];
    for (const met of ['rk4', 'euler']) {
      const integ = met === 'rk4' ? F.rk4 : F.euler;
      for (const h of pasos) {
        const s = new Float64Array([0, 0, 0, 0, v0 * Math.cos(th), v0 * Math.sin(th)]);
        let t = 0, errMax = 0, alcance = NaN;
        while (t < 200) {
          const y0 = s[1], z0 = s[2];
          integ(s, h, F.derivBalistica, ctxVacio);
          t += h;
          if (s[2] <= 0) {
            const f = z0 / (z0 - s[2]);
            alcance = y0 + f * (s[1] - y0);
            break;
          }
          const ya = v0 * Math.cos(th) * t;
          const za = v0 * Math.sin(th) * t - 0.5 * P.g * t * t;
          errMax = Math.max(errMax, Math.hypot(s[1] - ya, s[2] - za));
        }
        const errAlc = Math.abs(alcance - Rana);
        tablaVacio.push({ metodo: met, dt: h, errMax, errAlc, errPct: (100 * errAlc) / Rana });
      }
    }

    const Pc = Object.assign({}, P, { H_rho: 1e15 });
    const kd = F.kArrastre(P.Cd_bal, P.d_bal, P.m_bal);
    const vt = Math.sqrt(P.g / (kd * P.rho0));
    const z0 = 10000, tf = 30;
    const zAna = z0 - ((vt * vt) / P.g) * Math.log(Math.cosh((P.g * tf) / vt));
    const vAna = -vt * Math.tanh((P.g * tf) / vt);
    const ctxArr = { P: Pc, kd, wx: 0, wy: 0, viento: false };
    const tablaArr = [];
    for (const met of ['rk4', 'euler']) {
      const integ = met === 'rk4' ? F.rk4 : F.euler;
      for (const h of [0.5, 0.2, 0.1, 0.05, 0.02, 0.01, 0.005]) {
        const s = new Float64Array([0, 0, z0, 0, 0, 0]);
        const n = Math.round(tf / h);
        for (let i = 0; i < n; i++) integ(s, h, F.derivBalistica, ctxArr);
        const ez = Math.abs(s[2] - zAna);
        tablaArr.push({ metodo: met, dt: h, ez, ezPct: (100 * ez) / zAna, ev: Math.abs(s[5] - vAna) });
      }
    }

    $('#val-resumen').innerHTML = `<strong>Soluciones analíticas:</strong> Alcance en vacío = <b>${fmt(Rana, 3)} m</b> · Caída con arrastre (t=30 s): z = <b>${fmt(zAna, 3)} m</b>, v_z = <b>${fmt(vAna, 3)} m/s</b>, v_t = <b>${fmt(vt, 2)} m/s</b>.`;
    CH.graficos.validacionError($('#val-grafico'), tablaArr, 'ez', 'Error |z − z_ana| [m]');
    $('#val-tabla-vacio tbody').innerHTML = tablaVacio.map((r) => `<tr><td>${r.metodo.toUpperCase()}</td><td class="num">${fmt(r.dt, 3)}</td><td class="num">${r.errMax.toExponential(2)}</td><td class="num">${r.errAlc.toExponential(2)}</td><td class="num">${r.errPct.toExponential(2)} %</td></tr>`).join('');
    $('#val-tabla-arr tbody').innerHTML = tablaArr.map((r) => `<tr><td>${r.metodo.toUpperCase()}</td><td class="num">${fmt(r.dt, 3)}</td><td class="num">${r.ez.toExponential(2)}</td><td class="num">${r.ezPct.toExponential(2)} %</td><td class="num">${r.ev.toExponential(2)}</td></tr>`).join('');
    $('#val-tabla-vacio').hidden = false;
    $('#val-tit-arr').hidden = false;
    $('#val-tabla-arr').hidden = false;
  }

  // -------------------------------------------------------------- eventos
  function enlazar() {
    $('#b-play').addEventListener('click', () => (corriendo ? pausar() : reproducir()));
    $('#b-paso').addEventListener('click', () => { pausar(); avanzar(1); panelSucio = true; });
    $('#b-reiniciar').addEventListener('click', nuevaSimulacion);
    $('#b-semilla').addEventListener('click', () => {
      params.semilla = Math.floor(Math.random() * 4294967295);
      volcarParametros();
      nuevaSimulacion();
    });
    $('#b-demo').addEventListener('click', () => {
      params = Object.assign(CH.config.porDefecto(), { modo: 'estocastico', semilla: 20261120, N_a: 10 });
      $('#c-vel').value = '10';
      volcarParametros();
      nuevaSimulacion();
      reproducir();
    });
    $('#c-modo').addEventListener('change', (e) => { params.modo = e.target.value; volcarParametros(); nuevaSimulacion(); });
    $('#c-semilla').addEventListener('change', (e) => { params.semilla = Math.max(0, Math.round(Number(e.target.value))) >>> 0; volcarParametros(); nuevaSimulacion(); });
    $('#c-na').addEventListener('change', (e) => { params.N_a = Math.min(60, Math.max(1, Math.round(Number(e.target.value)))); volcarParametros(); nuevaSimulacion(); });

    $$('.hud-camara button').forEach((b) => b.addEventListener('click', () => camara(b.dataset.cam)));
    const seleccionPorClic = (lienzo, lista) => (ev) => {
      const r = lienzo.getBoundingClientRect();
      const x = ev.clientX - r.left, y = ev.clientY - r.top;
      let mejor = null, dm = 18;
      for (const q of lista()) { const d = Math.hypot(q.x - x, q.y - y); if (d < dm) { dm = d; mejor = q.a; } }
      seleccionar(mejor);
    };
    $('#minimapa').addEventListener('click', seleccionPorClic($('#minimapa'), () => posicionesMapa));
    $('#lienzo-2d').addEventListener('click', seleccionPorClic($('#lienzo-2d'), () => posiciones2D));
    $('#detalle').addEventListener('click', (ev) => {
      const b = ev.target.closest('button[data-accion]');
      if (!b) return;
      if (b.dataset.accion === 'seguir') camara('seguir');
      else seleccionar(null);
    });
    $('#tabla-amenazas tbody').addEventListener('click', (ev) => {
      const tr = ev.target.closest('tr');
      if (!tr) return;
      const a = sim.amenazas.find((x) => x.id === Number(tr.dataset.id));
      seleccionar(vista.seleccion === a ? null : a);
    });

    function mostrarPanel(id) {
      if (CH.lab && CH.lab.navegar && document.body.dataset.vistaActiva !== 'observatorio') CH.lab.navegar('observatorio');
      cuaderno.value = id;
      pintarPanel();
      $$('.panel .hoja').forEach(h => { h.hidden = h.id !== id; });
      $('.principal').classList.toggle('analisis', id !== 't-resumen' && id !== 't-ficha');
      if (id === 't-ficha' && CH.lab && CH.lab.bitacora) CH.lab.bitacora.pintarFicha();
      if (window.innerWidth <= 900 && id !== 't-resumen') $('.panel').scrollIntoView();
    }
    cuaderno.addEventListener('change', () => mostrarPanel(cuaderno.value));
    $('[data-entidades]').addEventListener('click', () => mostrarPanel('t-amenazas'));
    const dialogo = $('.configuracion');
    $('[data-abrir]').addEventListener('click', () => dialogo.showModal());
    $('[data-cerrar]').addEventListener('click', () => dialogo.close());
    $('[data-parametros]').addEventListener('click', () => {
      dialogo.close();
      inmersion(false);
      mostrarPanel('t-param');
    });
    $('#b-demo').addEventListener('click', () => dialogo.close());
    $('[data-tablero]').addEventListener('change', e => escena?.mostrarTablero(e.target.checked));
    $('[data-instrumentos]').addEventListener('change', e => { $('.rumbo').hidden = !e.target.checked; });
    $('[data-rosa]').addEventListener('change', e => {
      if (!escena) return;
      escena.rosaActiva = e.target.checked;
      escena.mostrarTablero(escena.tableroActivo);
    });
    $('[data-fichas]').addEventListener('change', e => {
      if (!escena) return;
      escena.fichasActivas = e.target.checked;
      escena.necesitaDibujo = true;
    });
    $('[data-calidad]').addEventListener('change', e => escena?.calidad(e.target.value));
    function inmersion(activa) {
      document.body.classList.toggle('inmersiva', activa);
      $('[data-inmersion]').setAttribute('aria-pressed', String(activa));
    }
    $('[data-inmersion]').addEventListener('click', () => inmersion(!document.body.classList.contains('inmersiva')));
    const pantalla = $('[data-pantalla]');
    pantalla.hidden = !document.fullscreenEnabled;
    pantalla.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch { pantalla.title = 'Pantalla completa no disponible'; }
    });
    document.addEventListener('fullscreenchange', () => pantalla.setAttribute('aria-pressed', String(!!document.fullscreenElement)));
    document.addEventListener('visibilitychange', () => { ultimoFrame = performance.now(); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !dialogo.open) inmersion(false);
    });

    $('#b-aplicar').addEventListener('click', () => {
      const n = leerFormulario();
      if (!n) return;
      alertaPanel('');
      params = n;
      volcarParametros();
      nuevaSimulacion();
    });
    $('#b-defecto').addEventListener('click', () => { params = CH.config.porDefecto(); volcarParametros(); alertaPanel(''); nuevaSimulacion(); });
    $('#b-exportar').addEventListener('click', () => descargar('config.json', JSON.stringify(params, null, 2), 'application/json'));
    $('#f-importar').addEventListener('change', async (ev) => {
      const f = ev.target.files[0];
      if (!f) return;
      try {
        const obj = JSON.parse(await f.text());
        params = Object.assign(CH.config.porDefecto(), obj);
        volcarParametros();
        alertaPanel('');
        nuevaSimulacion();
      } catch (e) {
        alertaPanel('El archivo no es un JSON de parámetros válido.');
      }
      ev.target.value = '';
    });
    $('#bit-filtro').addEventListener('input', pintarBitacora);
    $('#b-mc').addEventListener('click', correrMC);
    $('#b-mc-csv').addEventListener('click', csvMC);
    $('#b-sen').addEventListener('click', correrSensibilidad);
    $('#b-val').addEventListener('click', correrValidacion);
  }

  async function cargarConfigExterna() {
    if (!location.protocol.startsWith('http')) return;
    try {
      const resp = await fetch('config.json', { cache: 'no-store' });
      if (resp.ok) {
        const obj = await resp.json();
        params = Object.assign(CH.config.porDefecto(), obj);
      }
    } catch (e) { /* respaldo en valores por defecto */ }
  }

  iniciarVista();
  construirFormulario();
  volcarParametros();
  enlazar();
  nuevaSimulacion();
  cargarConfigExterna().then(() => { volcarParametros(); nuevaSimulacion(); });
  requestAnimationFrame(bucle);
})();
