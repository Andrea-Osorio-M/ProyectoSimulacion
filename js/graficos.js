/* ==========================================================================
 * graficos.js — Gráficos SVG de Monte Carlo y sensibilidad (sin dependencias)
 * Colores de serie fijos por nivel: N_a=5 azul, 10 naranja, 20 aqua.
 * ========================================================================== */
(function (G) {
  'use strict';
  const CH = (G.CH = G.CH || {});
  const NS = 'http://www.w3.org/2000/svg';
  const SERIES = ['#79b9f0', '#f09669', '#6bcdbd', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'];
  const TINTA = '#e5eff2', TINTA2 = '#afc3cb', RET = '#314953', SUP = '#12212a';

  function colorNivel(Na, orden) {
    const fijo = { 5: 0, 10: 1, 20: 2 };
    return SERIES[fijo[Na] !== undefined ? fijo[Na] : (3 + orden) % SERIES.length];
  }
  function el(tag, attrs, padre) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (padre) padre.appendChild(e);
    return e;
  }
  function pct(x) {
    return (x * 100).toFixed(1).replace('.', ',') + ' %';
  }
  function tooltip(cont) {
    let t = cont.querySelector('.tip');
    if (!t) { t = document.createElement('div'); t.className = 'tip'; t.hidden = true; cont.appendChild(t); }
    return t;
  }
  function ejeY(svg, X0, X1, Y, ticks) {
    for (const v of ticks) {
      const y = Y(v);
      el('line', { x1: X0, x2: X1, y1: y, y2: y, stroke: RET, 'stroke-width': 1 }, svg);
      const t = el('text', { x: X0 - 8, y: y + 4, 'text-anchor': 'end', 'font-size': 11, fill: TINTA2 }, svg);
      t.textContent = Math.round(v * 100) + ' %';
    }
  }

  /**
   * Supervivencia por nivel: punto = estimación, barra vertical = IC 95 % de
   * Wilson; rombo hueco = resultado de la corrida determinística (0 % o 100 %).
   */
  function supervivencia(cont, filas) {
    cont.innerHTML = '';
    const W = 520, H = 260, ml = 52, mr = 16, mt = 16, mb = 40;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Supervivencia del buque por nivel de saturación' });
    cont.appendChild(svg);
    const n = filas.length;
    const banda = (W - ml - mr) / n;
    const X = (i) => ml + banda * (i + 0.5);
    const Y = (v) => mt + (1 - v) * (H - mt - mb);
    ejeY(svg, ml, W - mr, Y, [0, 0.25, 0.5, 0.75, 1]);
    const tip = tooltip(cont);
    filas.forEach((f, i) => {
      const x = X(i);
      const c = colorNivel(f.N_a, i);
      el('line', { x1: x, x2: x, y1: Y(f.ic_lo), y2: Y(f.ic_hi), stroke: c, 'stroke-width': 2, 'stroke-linecap': 'round' }, svg);
      for (const v of [f.ic_lo, f.ic_hi]) el('line', { x1: x - 7, x2: x + 7, y1: Y(v), y2: Y(v), stroke: c, 'stroke-width': 2, 'stroke-linecap': 'round' }, svg);
      el('circle', { cx: x, cy: Y(f.supervivencia), r: 6, fill: c, stroke: SUP, 'stroke-width': 2 }, svg);
      if (f.det !== undefined && f.det !== null) {
        const yd = Y(f.det ? 1 : 0);
        el('rect', { x: x + 18 - 5, y: yd - 5, width: 10, height: 10, fill: SUP, stroke: TINTA, 'stroke-width': 2, transform: `rotate(45 ${x + 18} ${yd})` }, svg);
      }
      const lbl = el('text', { x: x - 12, y: Y(f.supervivencia) + 4, 'text-anchor': 'end', 'font-size': 12, fill: TINTA, 'font-weight': 600 }, svg);
      lbl.textContent = pct(f.supervivencia);
      const tx = el('text', { x, y: H - mb + 20, 'text-anchor': 'middle', 'font-size': 12, fill: TINTA2 }, svg);
      tx.textContent = `N_a = ${f.N_a}`;
      const hit = el('rect', { x: x - banda / 2, y: mt, width: banda, height: H - mt - mb, fill: 'transparent' }, svg);
      hit.addEventListener('mousemove', (ev) => {
        const r = cont.getBoundingClientRect();
        tip.hidden = false;
        tip.style.left = ev.clientX - r.left + 'px';
        tip.style.top = ev.clientY - r.top + 'px';
        tip.innerHTML = `N_a = ${f.N_a} · ${f.n} corridas<br>Supervivencia ${pct(f.supervivencia)}<br>IC 95 % [${pct(f.ic_lo)}, ${pct(f.ic_hi)}]` +
          (f.det !== undefined ? `<br>Determinístico: ${f.det ? 'sobrevive' : 'fuera de combate'}` : '');
      });
      hit.addEventListener('mouseleave', () => (tip.hidden = true));
    });
    const ley = document.createElement('div');
    ley.className = 'leyenda-g';
    ley.innerHTML = '<span><i class="punto" style="background:#4a6273"></i>Estimación Monte Carlo con IC 95 %</span><span><i class="det"></i>Corrida determinística</span>';
    cont.appendChild(ley);
  }

  /** Sensibilidad: una línea por N_a con banda del IC 95 %. */
  function sensibilidad(cont, filas, nombreParam, unidad) {
    cont.innerHTML = '';
    const W = 520, H = 280, ml = 52, mr = 70, mt = 16, mb = 44;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Sensibilidad de la supervivencia a ${nombreParam}` });
    cont.appendChild(svg);
    const xs = [...new Set(filas.map((f) => f.valor))].sort((a, b) => a - b);
    const niveles = [...new Set(filas.map((f) => f.N_a))];
    const x0 = xs[0], x1 = xs[xs.length - 1] === x0 ? x0 + 1 : xs[xs.length - 1];
    const X = (v) => ml + ((v - x0) / (x1 - x0)) * (W - ml - mr);
    const Y = (v) => mt + (1 - v) * (H - mt - mb);
    ejeY(svg, ml, W - mr, Y, [0, 0.25, 0.5, 0.75, 1]);
    for (const v of xs) {
      const t = el('text', { x: X(v), y: H - mb + 18, 'text-anchor': 'middle', 'font-size': 11, fill: TINTA2 }, svg);
      t.textContent = String(v).replace('.', ',');
    }
    const tt = el('text', { x: ml + (W - ml - mr) / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': 12, fill: TINTA2 }, svg);
    tt.textContent = `${nombreParam}${unidad && unidad !== '—' ? ' [' + unidad + ']' : ''}`;
    niveles.forEach((Na, k) => {
      const c = colorNivel(Na, k);
      const s = filas.filter((f) => f.N_a === Na).sort((a, b) => a.valor - b.valor);
      const banda = s.map((f) => `${X(f.valor)},${Y(f.ic_hi)}`).concat(s.slice().reverse().map((f) => `${X(f.valor)},${Y(f.ic_lo)}`));
      el('polygon', { points: banda.join(' '), fill: c, 'fill-opacity': 0.1, stroke: 'none' }, svg);
      el('polyline', { points: s.map((f) => `${X(f.valor)},${Y(f.supervivencia)}`).join(' '), fill: 'none', stroke: c, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
      for (const f of s) el('circle', { cx: X(f.valor), cy: Y(f.supervivencia), r: 4, fill: c, stroke: SUP, 'stroke-width': 2 }, svg);
      const u = s[s.length - 1];
      const l = el('text', { x: X(u.valor) + 10, y: Y(u.supervivencia) + 4, 'font-size': 12, fill: TINTA }, svg);
      l.textContent = `N_a = ${Na}`;
    });
    // Capa de hover: cruz vertical con todos los valores en ese x
    const tip = tooltip(cont);
    const guia = el('line', { y1: mt, y2: H - mb, stroke: TINTA2, 'stroke-width': 1, opacity: 0 }, svg);
    const hit = el('rect', { x: ml, y: mt, width: W - ml - mr, height: H - mt - mb, fill: 'transparent' }, svg);
    hit.addEventListener('mousemove', (ev) => {
      const r = svg.getBoundingClientRect();
      const vx = ((ev.clientX - r.left) / r.width) * W;
      let mejor = xs[0];
      for (const v of xs) if (Math.abs(X(v) - vx) < Math.abs(X(mejor) - vx)) mejor = v;
      guia.setAttribute('x1', X(mejor)); guia.setAttribute('x2', X(mejor)); guia.setAttribute('opacity', 1);
      const rc = cont.getBoundingClientRect();
      tip.hidden = false;
      tip.style.left = ev.clientX - rc.left + 'px';
      tip.style.top = ev.clientY - rc.top + 'px';
      tip.innerHTML = `${nombreParam} = ${String(mejor).replace('.', ',')}<br>` +
        filas.filter((f) => f.valor === mejor).map((f) => `N_a = ${f.N_a}: ${pct(f.supervivencia)} [${pct(f.ic_lo)}, ${pct(f.ic_hi)}]`).join('<br>');
    });
    hit.addEventListener('mouseleave', () => { tip.hidden = true; guia.setAttribute('opacity', 0); });
    const ley = document.createElement('div');
    ley.className = 'leyenda-g';
    ley.innerHTML = niveles.map((Na, k) => `<span><i style="background:${colorNivel(Na, k)}"></i>N_a = ${Na}</span>`).join('') + '<span>Banda: IC 95 % de Wilson</span>';
    cont.appendChild(ley);
  }

  /** Convergencia log-log del error de integración (RK4 vs Euler) frente a Δt. */
  function validacionError(cont, filas, campo, tituloY) {
    cont.innerHTML = '';
    const W = 520, H = 260, ml = 62, mr = 20, mt = 20, mb = 44;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Convergencia del error numérico según Δt' });
    cont.appendChild(svg);
    const dts = [...new Set(filas.map((f) => f.dt))].sort((a, b) => a - b);
    const vals = filas.map((f) => Math.max(f[campo], 1e-12));
    const lx0 = Math.log10(dts[0]), lx1 = Math.log10(dts[dts.length - 1]);
    const lyMin = Math.floor(Math.log10(Math.min(...vals)));
    const lyMax = Math.ceil(Math.log10(Math.max(...vals)));
    const X = (dt) => ml + ((Math.log10(dt) - lx0) / (lx1 - lx0 || 1)) * (W - ml - mr);
    const Y = (v) => mt + (1 - (Math.log10(Math.max(v, 1e-12)) - lyMin) / (lyMax - lyMin || 1)) * (H - mt - mb);
    for (let e = lyMin; e <= lyMax; e += Math.max(1, Math.ceil((lyMax - lyMin) / 6))) {
      const y = Y(Math.pow(10, e));
      el('line', { x1: ml, x2: W - mr, y1: y, y2: y, stroke: RET, 'stroke-width': 1 }, svg);
      const t = el('text', { x: ml - 8, y: y + 4, 'text-anchor': 'end', 'font-size': 10.5, fill: TINTA2 }, svg);
      t.textContent = `10^${e}`;
    }
    for (const dt of dts) {
      const x = X(dt);
      el('line', { x1: x, x2: x, y1: mt, y2: H - mb, stroke: RET, 'stroke-width': 0.8 }, svg);
      const t = el('text', { x, y: H - mb + 17, 'text-anchor': 'middle', 'font-size': 10.5, fill: TINTA2 }, svg);
      t.textContent = String(dt).replace('.', ',');
    }
    el('text', { x: ml + (W - ml - mr) / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': 12, fill: TINTA2 }, svg).textContent = 'Paso temporal Δt [s] (escala log)';
    el('text', { x: 14, y: mt + (H - mt - mb) / 2, transform: `rotate(-90 14 ${mt + (H - mt - mb) / 2})`, 'text-anchor': 'middle', 'font-size': 11, fill: TINTA2 }, svg).textContent = tituloY;
    // Línea Δt = 0.02 s
    if (dts[0] <= 0.02 && dts[dts.length - 1] >= 0.02) {
      el('line', { x1: X(0.02), x2: X(0.02), y1: mt, y2: H - mb, stroke: TINTA2, 'stroke-dasharray': '4 3', 'stroke-width': 1.2 }, svg);
    }
    const colMet = { rk4: '#2a78d6', euler: '#eb6834' };
    for (const met of ['rk4', 'euler']) {
      const sub = filas.filter((f) => f.metodo === met).sort((a, b) => a.dt - b.dt);
      const pts = sub.map((f) => `${X(f.dt)},${Y(f[campo])}`).join(' ');
      el('polyline', { points: pts, fill: 'none', stroke: colMet[met], 'stroke-width': 2.2 }, svg);
      for (const f of sub) el('circle', { cx: X(f.dt), cy: Y(f[campo]), r: 3.5, fill: colMet[met], stroke: SUP, 'stroke-width': 1.5 }, svg);
    }
    const ley = document.createElement('div');
    ley.className = 'leyenda-g';
    ley.innerHTML = '<span><i style="background:#2a78d6"></i>RK4 (orden 4)</span><span><i style="background:#eb6834"></i>Euler explícito (orden 1)</span><span>Línea discontinua: Δt = 0,02 s</span>';
    cont.appendChild(ley);
  }

  CH.graficos = { supervivencia, sensibilidad, validacionError, colorNivel };
})(typeof globalThis !== 'undefined' ? globalThis : this);
