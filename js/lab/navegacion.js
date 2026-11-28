/* ==========================================================================
 * lab/navegacion.js — Navegación entre las seis vistas del laboratorio
 * --------------------------------------------------------------------------
 * Observatorio · Modelo matemático · Experimentos · Validación · Ambiente ·
 * Bitácora. Cambiar de vista NO reinicia ni pausa la corrida: el bucle de
 * interfaz.js sigue avanzando el motor. Cada vista se construye la primera
 * vez que se abre. La vista activa se refleja en body[data-vista-activa] y en el
 * fragmento de la URL (#modelo, #experimentos…).
 * ========================================================================== */
(function (G) {
  'use strict';
  const CH = (G.CH = G.CH || {});
  const lab = (CH.lab = CH.lab || {});
  const { h, num } = lab;
  const VISTAS = ['observatorio', 'modelo', 'experimentos', 'validacion', 'ambiente', 'bitacora'];
  const montadas = {};
  let actual = 'observatorio';

  function seccion(id) {
    let s = document.querySelector(`[data-vista-lab="${id}"]`);
    if (s) return s;
    const v = lab.vistas[id];
    const estado = h('p', { class: 'lab-corrida', 'aria-live': 'polite' });
    s = h('section', { class: 'vista-lab', 'data-vista-lab': id, 'aria-label': v.titulo, hidden: true },
      h('header', { class: 'encabezado lab-encabezado' },
        h('div', null, h('p', { class: 'sobrelinea' }, 'LABORATORIO CIENTÍFICO'), h('h2', null, v.titulo), h('p', { class: 'lab-desc' }, v.descripcion)),
        estado),
      h('div', { class: 'lab-cuerpo' }));
    document.querySelector('.principal').appendChild(s);
    return s;
  }
  function navegar(id, opciones) {
    if (!VISTAS.includes(id)) id = 'observatorio';
    if (id !== 'observatorio' && !lab.vistas[id]) return;
    actual = id;
    document.body.dataset.vistaActiva = id;
    document.querySelectorAll('[data-espacio]').forEach((b) => {
      if (b.dataset.espacio === id) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    document.querySelectorAll('.vista-lab').forEach((s) => { s.hidden = s.dataset.vistaLab !== id; });
    if (id !== 'observatorio') {
      const s = seccion(id);
      s.hidden = false;
      if (!montadas[id]) {
        montadas[id] = true;
        try { lab.vistas[id].montar(s.querySelector('.lab-cuerpo')); } catch (e) { console.error(e); s.querySelector('.lab-cuerpo').appendChild(h('p', { class: 'lab-error' }, 'No se pudo construir la vista: ' + e.message)); }
      }
      s.querySelector('.lab-cuerpo').scrollTop = 0;
    }
    actualizarEstado();
    if (!(opciones && opciones.sinHistorial)) {
      try { history.replaceState(null, '', id === 'observatorio' ? location.pathname + location.search : '#' + id); } catch (e) { /* file:// en algunos navegadores */ }
    }
    document.dispatchEvent(new CustomEvent('ch:vista', { detail: id }));
  }
  function actualizarEstado() {
    const s = CH.simActiva;
    const p = document.querySelector(`[data-vista-lab="${actual}"] .lab-corrida`);
    if (!p || !s) return;
    const marcha = document.body.classList.contains('en-marcha');
    const txt = s.fin ? `Corrida del Observatorio finalizada en t = ${num(s.t, 1)} s` : marcha ? `La corrida del Observatorio sigue en ejecución · t = ${num(s.t, 1)} s` : `Corrida del Observatorio en pausa · t = ${num(s.t, 1)} s`;
    p.textContent = txt;
    p.dataset.activa = String(marcha && !s.fin);
  }
  setInterval(() => { if (actual !== 'observatorio') actualizarEstado(); }, 500);

  function iniciar() {
    document.querySelectorAll('[data-espacio]').forEach((b) => b.addEventListener('click', () => navegar(b.dataset.espacio)));
    const nav = document.querySelector('.navegacion');
    if (nav) nav.addEventListener('keydown', (ev) => {
      if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
      const bs = [...nav.querySelectorAll('[data-espacio]')];
      const i = bs.indexOf(document.activeElement);
      if (i < 0) return;
      const j = (i + (ev.key === 'ArrowRight' ? 1 : bs.length - 1)) % bs.length;
      bs[j].focus();
    });
    window.addEventListener('hashchange', () => navegar(location.hash.slice(1) || 'observatorio', { sinHistorial: true }));
    navegar(location.hash.slice(1) || 'observatorio', { sinHistorial: true });
  }
  lab.navegar = navegar;
  lab.vistaActual = () => actual;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})(typeof globalThis !== 'undefined' ? globalThis : this);
