/* ==========================================================================
 * lab/nucleo.js — Utilidades compartidas de las vistas científicas
 * --------------------------------------------------------------------------
 * Construcción de DOM, formato numérico en español, descargas, tarjetas de
 * gráfica (título, unidades, procedencia, n, interpretación, ampliar y
 * exportar), pestañas con renderizado diferido y tabla interactiva.
 * No contiene lógica científica: solo presentación.
 * ========================================================================== */
(function (G) {
  'use strict';
  const CH = (G.CH = G.CH || {});
  const lab = (CH.lab = CH.lab || {});

  /** h('div', {class:'x', onclick: fn}, hijo1, 'texto', [hijos]) */
  function h(tag, attrs, ...hijos) {
    const e = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v === null || v === undefined || v === false) continue;
        if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
        else if (k === 'html') e.innerHTML = v;
        else if (k === 'class') e.className = v;
        else e.setAttribute(k, v === true ? '' : v);
      }
    }
    agregar(e, hijos);
    return e;
  }
  function agregar(e, hijos) {
    for (const c of hijos) {
      if (c === null || c === undefined || c === false) continue;
      if (Array.isArray(c)) agregar(e, c);
      else e.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
    }
  }

  /** Número con coma decimal. d = decimales; si |x| es muy pequeño usa notación científica. */
  function num(x, d) {
    if (x === null || x === undefined || !Number.isFinite(x)) return '—';
    if (d === undefined) d = 2;
    if (x !== 0 && (Math.abs(x) < 1e-3 || Math.abs(x) >= 1e7)) return cient(x, 2);
    return x.toLocaleString('es-CO', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function cient(x, d) {
    if (!Number.isFinite(x)) return '—';
    if (x === 0) return '0';
    const [m, e] = x.toExponential(d === undefined ? 2 : d).split('e');
    return `${m.replace('.', ',')}·10${sup(Number(e))}`;
  }
  const SUPS = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  function sup(n) { return String(n).split('').map((c) => SUPS[c] || c).join(''); }
  const pct = (x, d) => (Number.isFinite(x) ? num(100 * x, d === undefined ? 1 : d) + ' %' : '—');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function descargar(nombre, contenido, tipo) {
    const url = URL.createObjectURL(new Blob([contenido], { type: tipo || 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  /** filas: array de objetos o de arrays (con cab). Separador coma, punto decimal (interoperable). */
  function aCSV(filas, cab) {
    if (!filas.length) return '';
    const cols = cab || Object.keys(filas[0]);
    const celda = (v) => {
      if (v === null || v === undefined) return '';
      const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lineas = filas.map((f) => (Array.isArray(f) ? f : cols.map((c) => f[c])).map(celda).join(','));
    return [cols.join(',')].concat(lineas).join('\n');
  }
  function exportarSVG(svg, nombre) {
    const copia = svg.cloneNode(true);
    copia.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const vb = (svg.getAttribute('viewBox') || '0 0 680 320').split(' ').map(Number);
    copia.setAttribute('width', vb[2]);
    copia.setAttribute('height', vb[3]);
    const fondo = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    fondo.setAttribute('x', vb[0]); fondo.setAttribute('y', vb[1]);
    fondo.setAttribute('width', vb[2]); fondo.setAttribute('height', vb[3]);
    fondo.setAttribute('fill', '#12212a');
    copia.insertBefore(fondo, copia.firstChild);
    copia.setAttribute('font-family', 'IBM Plex Sans, Segoe UI, sans-serif');
    descargar(nombre + '.svg', new XMLSerializer().serializeToString(copia), 'image/svg+xml');
  }

  /**
   * Tarjeta de gráfica con los metadatos que exige la presentación científica.
   * o = { titulo, subtitulo, ejes, fuente, n, interpretacion, nombre, dibujar(cont), datos() -> filas CSV, ancho:'doble' }
   */
  function tarjeta(o) {
    const cuerpo = h('div', { class: 'lab-grafico grafico' });
    const pie = [];
    if (o.fuente) pie.push(h('span', { class: 'fuente' }, h('b', null, 'Procedencia: '), o.fuente));
    if (o.n) pie.push(h('span', { class: 'fuente' }, h('b', null, 'Muestra: '), o.n));
    const botones = h('div', { class: 'lab-acciones-tarjeta' });
    const art = h('article', { class: 'lab-tarjeta' + (o.ancho === 'doble' ? ' doble' : '') },
      h('header', null,
        h('div', null, h('h4', null, o.titulo), o.subtitulo ? h('p', { class: 'sub' }, o.subtitulo) : null),
        botones),
      cuerpo,
      o.interpretacion ? h('p', { class: 'lectura', html: '<b>Lectura.</b> ' + o.interpretacion }) : null,
      pie.length ? h('footer', null, pie) : null);
    const redibujar = () => { cuerpo.innerHTML = ''; try { o.dibujar(cuerpo); } catch (e) { cuerpo.appendChild(estadoError(e)); console.error(e); } };
    art.redibujar = redibujar;
    agregar(botones, [
      h('button', { class: 'mini', title: 'Ampliar la gráfica', 'aria-label': 'Ampliar ' + o.titulo, onclick: () => ampliar(art, redibujar) }, '⤢'),
      h('button', { class: 'mini', title: 'Descargar SVG', onclick: () => { const s = cuerpo.querySelector('svg'); if (s) exportarSVG(s, o.nombre || 'grafica'); } }, 'SVG'),
      o.datos ? h('button', { class: 'mini', title: 'Descargar los datos de la gráfica en CSV', onclick: () => descargar((o.nombre || 'grafica') + '.csv', aCSV(o.datos()), 'text/csv') }, 'CSV') : null]);
    // Se dibuja con el ancho real en píxeles del contenedor, así el texto conserva su tamaño
    // en cualquier resolución. La primera pintura ocurre cuando la tarjeta es visible.
    if (typeof ResizeObserver === 'function') {
      let ancho = 0;
      new ResizeObserver((ents) => {
        const w = Math.round(ents[0].contentRect.width);
        if (w > 0 && Math.abs(w - ancho) > 24) { ancho = w; redibujar(); }
      }).observe(cuerpo);
    } else {
      redibujar();
    }
    return art;
  }
  function ampliar(art, redibujar) {
    const activa = art.classList.toggle('ampliada');
    document.body.classList.toggle('lab-con-ampliada', activa);
    const salir = (ev) => { if (ev.key === 'Escape') { art.classList.remove('ampliada'); document.body.classList.remove('lab-con-ampliada'); document.removeEventListener('keydown', salir); redibujar(); } };
    if (activa) document.addEventListener('keydown', salir); else document.removeEventListener('keydown', salir);
    redibujar();
  }
  function estadoVacio(texto) { return h('p', { class: 'lab-vacio' }, texto); }
  function estadoError(e) { return h('p', { class: 'lab-error' }, 'No se pudo dibujar la gráfica: ' + (e && e.message ? e.message : e)); }

  /** Pestañas internas. defs = [{id, titulo, render(cont)}]. Renderiza cada panel al abrirlo por primera vez. */
  function pestanas(cont, defs, clave) {
    const barra = h('div', { class: 'lab-pestanas', role: 'tablist' });
    const zona = h('div', { class: 'lab-paneles' });
    const paneles = {};
    let guardada = null;
    try { guardada = clave ? localStorage.getItem('lab-pestana-' + clave) : null; } catch (e) { guardada = null; }
    function abrir(id) {
      for (const d of defs) {
        const activo = d.id === id;
        d.boton.setAttribute('aria-selected', String(activo));
        d.boton.tabIndex = activo ? 0 : -1;
        if (activo && !paneles[id]) {
          paneles[id] = h('div', { class: 'lab-panel', role: 'tabpanel', id: 'panel-' + clave + '-' + id });
          zona.appendChild(paneles[id]);
          try { d.render(paneles[id]); } catch (e) { paneles[id].appendChild(estadoError(e)); console.error(e); }
        }
        if (paneles[d.id]) paneles[d.id].hidden = !activo;
      }
      try { if (clave) localStorage.setItem('lab-pestana-' + clave, id); } catch (e) { /* sin almacenamiento */ }
    }
    defs.forEach((d, i) => {
      d.boton = h('button', { role: 'tab', 'aria-selected': 'false', onclick: () => abrir(d.id) }, d.titulo);
      d.boton.addEventListener('keydown', (ev) => {
        if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
        const j = (i + (ev.key === 'ArrowRight' ? 1 : defs.length - 1)) % defs.length;
        defs[j].boton.focus();
        abrir(defs[j].id);
      });
      barra.appendChild(d.boton);
    });
    cont.append(barra, zona);
    abrir(defs.some((d) => d.id === guardada) ? guardada : defs[0].id);
    return { abrir, paneles };
  }

  /**
   * Tabla interactiva: búsqueda, filtros por columna categórica, orden por
   * columna, paginación y exportación CSV/JSON.
   * o = { columnas:[{k, t, num, fmt, ancho}], filas, filtros:[k...], porPagina, nombre, buscarEn:[k...] }
   */
  function tablaInteractiva(cont, o) {
    const estado = { q: '', orden: null, asc: true, pagina: 0, filtros: {} };
    const porPagina = o.porPagina || 25;
    const barra = h('div', { class: 'lab-tabla-barra' });
    const buscador = h('input', { type: 'search', placeholder: o.placeholder || 'Buscar…', 'aria-label': 'Buscar en la tabla' });
    buscador.addEventListener('input', () => { estado.q = buscador.value.trim().toLowerCase(); estado.pagina = 0; pintar(); });
    barra.appendChild(h('label', { class: 'lab-buscar' }, buscador));
    for (const k of o.filtros || []) {
      const col = o.columnas.find((c) => c.k === k) || { t: (o.nombresFiltro && o.nombresFiltro[k]) || k };
      const valores = [...new Set(o.filas.map((f) => f[k]).filter((v) => v !== undefined && v !== ''))].sort();
      const sel = h('select', { 'aria-label': 'Filtrar por ' + col.t }, h('option', { value: '' }, col.t + ': todas'), valores.map((v) => h('option', { value: v }, v)));
      sel.addEventListener('change', () => { estado.filtros[k] = sel.value; estado.pagina = 0; pintar(); });
      barra.appendChild(sel);
    }
    const contador = h('span', { class: 'lab-contador' });
    barra.append(contador,
      h('button', { class: 'mini', onclick: () => descargar((o.nombre || 'tabla') + '.csv', aCSV(filtradas(), o.columnas.map((c) => c.k)), 'text/csv') }, 'CSV'),
      h('button', { class: 'mini', onclick: () => descargar((o.nombre || 'tabla') + '.json', JSON.stringify(filtradas(), null, 2), 'application/json') }, 'JSON'));
    const thead = h('thead', null, h('tr', null, o.columnas.map((c) => {
      const th = h('th', { class: c.num ? 'num' : '', scope: 'col', style: c.ancho ? `width:${c.ancho}` : null },
        h('button', { class: 'orden', onclick: () => { if (estado.orden === c.k) estado.asc = !estado.asc; else { estado.orden = c.k; estado.asc = true; } pintar(); } }, c.t));
      return th;
    })));
    const tbody = h('tbody');
    const pag = h('div', { class: 'lab-paginacion' });
    cont.append(barra, h('div', { class: 'lab-tabla-envoltura' }, h('table', { class: 'tabla lab-tabla' }, thead, tbody)), pag);

    function filtradas() {
      let fs = o.filas;
      for (const k in estado.filtros) if (estado.filtros[k]) fs = fs.filter((f) => String(f[k]) === estado.filtros[k]);
      if (estado.q) {
        const claves = o.buscarEn || o.columnas.map((c) => c.k);
        fs = fs.filter((f) => claves.some((k) => String(f[k] ?? '').toLowerCase().includes(estado.q)));
      }
      if (estado.orden) {
        const k = estado.orden;
        fs = fs.slice().sort((a, b) => {
          const x = a[k], y = b[k];
          const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), 'es', { numeric: true });
          return estado.asc ? c : -c;
        });
      }
      return fs;
    }
    function pintar() {
      const fs = filtradas();
      const paginas = Math.max(1, Math.ceil(fs.length / porPagina));
      estado.pagina = Math.min(estado.pagina, paginas - 1);
      const vis = fs.slice(estado.pagina * porPagina, (estado.pagina + 1) * porPagina);
      tbody.innerHTML = '';
      for (const f of vis) {
        tbody.appendChild(h('tr', null, o.columnas.map((c) => {
          const v = f[c.k];
          const td = h('td', { class: c.num ? 'num' : '' });
          const r = c.fmt ? c.fmt(v, f) : v ?? '—';
          if (r instanceof Node) td.appendChild(r); else td.innerHTML = r === '' ? '—' : esc(r);
          return td;
        })));
      }
      if (!vis.length) tbody.appendChild(h('tr', null, h('td', { colspan: o.columnas.length, class: 'lab-vacio' }, 'Ninguna fila coincide con la búsqueda.')));
      thead.querySelectorAll('th').forEach((th, i) => {
        const k = o.columnas[i].k;
        th.setAttribute('aria-sort', estado.orden === k ? (estado.asc ? 'ascending' : 'descending') : 'none');
      });
      contador.textContent = `${fs.length} de ${o.filas.length} filas`;
      pag.innerHTML = '';
      if (paginas > 1) {
        pag.append(
          h('button', { class: 'mini', disabled: estado.pagina === 0, onclick: () => { estado.pagina--; pintar(); } }, '‹ Anterior'),
          h('span', null, `Página ${estado.pagina + 1} de ${paginas}`),
          h('button', { class: 'mini', disabled: estado.pagina >= paginas - 1, onclick: () => { estado.pagina++; pintar(); } }, 'Siguiente ›'));
      }
    }
    pintar();
    return { pintar, filtradas, actualizar(filas) { o.filas = filas; pintar(); } };
  }

  /** Sección con título y texto introductorio. */
  function seccion(titulo, intro, ...hijos) {
    return h('section', { class: 'lab-seccion' }, h('h3', null, titulo), intro ? h('p', { class: 'lab-intro', html: intro }) : null, hijos);
  }
  /** Rejilla de indicadores [{t, v, s}] */
  function indicadores(items) {
    return h('dl', { class: 'lab-indicadores' }, items.map((i) => h('div', { class: i.clase || '' }, h('dt', null, i.t), h('dd', { html: i.v }), i.s ? h('small', { html: i.s }) : null)));
  }
  /** Etiqueta de procedencia de datos (oficial, usuario, didáctico, calculado ahora). */
  function sello(tipo, texto) {
    return h('span', { class: 'lab-sello ' + tipo }, texto);
  }

  Object.assign(lab, { h, num, cient, pct, esc, sup, descargar, aCSV, exportarSVG, tarjeta, pestanas, tablaInteractiva, seccion, indicadores, sello, estadoVacio });
})(typeof globalThis !== 'undefined' ? globalThis : this);
