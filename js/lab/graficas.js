/* ==========================================================================
 * lab/graficas.js — Componentes SVG reutilizables (sin dependencias)
 * --------------------------------------------------------------------------
 *  plano(cont, opciones)  Plano cartesiano con ejes lineales, logarítmicos,
 *                         de fecha o categóricos y capas apilables:
 *                         linea · banda · puntos · errores · barras · cajas ·
 *                         refX · refY.  Tooltip por proximidad y leyenda.
 *  rosa(cont, opciones)   Rosa polar apilada (rosa de los vientos).
 * Las gráficas solo dibujan los datos que reciben.
 * ========================================================================== */
(function (G) {
  'use strict';
  const CH = (G.CH = G.CH || {});
  const lab = (CH.lab = CH.lab || {});
  const NS = 'http://www.w3.org/2000/svg';
  const C = {
    tinta: '#e5eff2', tinta2: '#afc3cb', tinta3: '#8aa1ab', reticula: '#2b4049', eje: '#4b6570', fondo: '#12212a',
    azul: '#79b9f0', naranja: '#f09669', aqua: '#6bcdbd', ambar: '#e5b869', violeta: '#a79fe8', verde: '#78d1aa', rojo: '#ff8890', gris: '#9fb0b8',
  };
  const NIVEL = { 5: C.azul, 10: C.naranja, 20: C.aqua };
  const num = (x, d) => lab.num(x, d);

  function el(tag, attrs, padre) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    if (padre) padre.appendChild(e);
    return e;
  }
  function texto(padre, x, y, t, attrs) {
    const e = el('text', Object.assign({ x, y, fill: C.tinta2, 'font-size': 11.5 }, attrs || {}), padre);
    e.textContent = t;
    return e;
  }

  // ------------------------------------------------------------------ escalas
  function ticksLineales(a, b, n) {
    if (a === b) { a -= 1; b += 1; }
    const paso0 = (b - a) / Math.max(1, n);
    const p10 = Math.pow(10, Math.floor(Math.log10(paso0)));
    const f = paso0 / p10;
    const paso = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p10;
    const t = [];
    for (let v = Math.ceil(a / paso - 1e-9) * paso; v <= b + paso * 1e-9; v += paso) t.push(Math.abs(v) < paso * 1e-9 ? 0 : v);
    return { t, paso };
  }
  function decimalesPaso(paso) { return Math.max(0, Math.min(6, -Math.floor(Math.log10(paso) + 1e-9))); }

  function escala(eje, lo, hi, p0, p1) {
    if (eje.tipo === 'cat') {
      const n = eje.categorias.length;
      const banda = (p1 - p0) / n;
      return { f: (i) => p0 + banda * (i + 0.5), inv: (px) => Math.round((px - p0) / banda - 0.5), banda, ticks: eje.categorias.map((c, i) => ({ v: i, t: c })) };
    }
    if (eje.log) {
      const a = Math.log10(lo), b = Math.log10(hi);
      const f = (v) => p0 + ((Math.log10(Math.max(v, 1e-300)) - a) / (b - a || 1)) * (p1 - p0);
      const inv = (px) => Math.pow(10, a + ((px - p0) / (p1 - p0)) * (b - a));
      const ticks = [];
      const salto = Math.max(1, Math.ceil((Math.ceil(b) - Math.floor(a)) / 7));
      for (let e = Math.ceil(a - 1e-9); e <= b + 1e-9; e += salto) ticks.push({ v: Math.pow(10, e), t: eje.fmt ? eje.fmt(Math.pow(10, e)) : '10' + lab.sup(e) });
      return { f, inv, ticks };
    }
    const f = (v) => p0 + ((v - lo) / (hi - lo || 1)) * (p1 - p0);
    const inv = (px) => lo + ((px - p0) / (p1 - p0)) * (hi - lo);
    if (eje.tipo === 'fecha') {
      const ticks = [];
      const d = new Date(lo);
      d.setUTCDate(1); d.setUTCHours(0, 0, 0, 0);
      const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
      while (d.getTime() <= hi) {
        if (d.getTime() >= lo) ticks.push({ v: d.getTime(), t: meses[d.getUTCMonth()] + ' ' + String(d.getUTCFullYear()).slice(2) });
        d.setUTCMonth(d.getUTCMonth() + 1);
      }
      return { f, inv, ticks };
    }
    const { t, paso } = ticksLineales(lo, hi, eje.nTicks || 6);
    const dec = decimalesPaso(paso);
    return { f, inv, ticks: t.map((v) => ({ v, t: eje.fmt ? eje.fmt(v) : num(v, dec) })) };
  }

  function rango(eje, valores, incluirCero) {
    if (eje.tipo === 'cat') return [0, eje.categorias.length - 1];
    let lo = eje.min, hi = eje.max;
    const vs = valores.filter((v) => Number.isFinite(v) && (!eje.log || v > 0));
    if (lo === undefined) lo = vs.length ? Math.min(...vs) : 0;
    if (hi === undefined) hi = vs.length ? Math.max(...vs) : 1;
    if (eje.log) {
      if (eje.min === undefined) lo = Math.pow(10, Math.floor(Math.log10(lo)));
      if (eje.max === undefined) hi = Math.pow(10, Math.ceil(Math.log10(hi)));
      if (lo === hi) hi = lo * 10;
      return [lo, hi];
    }
    if (incluirCero && eje.min === undefined) lo = Math.min(0, lo);
    if (lo === hi) { lo -= 1; hi += 1; }
    if (eje.tipo !== 'fecha' && eje.ajustar !== false) {
      const { t } = ticksLineales(lo, hi, eje.nTicks || 6);
      if (eje.min === undefined) lo = Math.min(lo, t[0]);
      if (eje.max === undefined) hi = Math.max(hi, t[t.length - 1]);
    }
    return [lo, hi];
  }

  function tooltip(cont) {
    let t = cont.querySelector('.tip');
    if (!t) { t = document.createElement('div'); t.className = 'tip'; t.hidden = true; t.setAttribute('role', 'status'); cont.appendChild(t); }
    return t;
  }

  // ------------------------------------------------------------------ plano
  function plano(cont, o) {
    const ampliada = cont.closest('.ampliada');
    const W = o.ancho || Math.max(320, Math.round(cont.clientWidth || 680));
    const H = ampliada ? Math.max(o.alto || 320, Math.round(window.innerHeight * 0.6)) : W < 480 ? Math.round((o.alto || 320) * 0.85) : o.alto || 320;
    const ml = o.margenIzq || 64, mr = o.margenDer || 18, mt = 14, mb = o.x.titulo ? 50 : 30;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.aria || o.y.titulo || 'Gráfica', preserveAspectRatio: 'xMidYMid meet' });
    cont.appendChild(svg);
    const capas = o.capas.filter(Boolean);

    // Rangos a partir de los datos de las capas
    const xs = [], ys = [];
    let conBarras = false;
    for (const c of capas) {
      if (c.tipo === 'refX') xs.push(c.x);
      else if (c.tipo === 'refY') ys.push(c.y);
      else if (c.tipo === 'cajas') for (const k of c.cajas) { xs.push(k.x); ys.push(k.s.bigote_inf ?? k.s.min, k.s.bigote_sup ?? k.s.max); if (c.atipicos) ys.push(k.s.min, k.s.max); }
      else if (c.tipo === 'barras') { conBarras = true; for (const p of c.puntos) { xs.push(p[0], p[1]); ys.push(p[2]); } }
      else for (const p of c.puntos || []) {
        xs.push(p[0]);
        for (let i = 1; i < p.length; i++) if (p[i] !== null) ys.push(p[i]);
      }
    }
    const [x0, x1] = rango(o.x, xs, false);
    const [y0, y1] = rango(o.y, ys, conBarras || o.y.cero);
    const X = escala(o.x, x0, x1, ml, W - mr);
    const Y = escala(o.y, y0, y1, H - mb, mt);
    if (o.x.tipo === 'cat') X.f = ((f) => (v) => f(v))(X.f);

    // Retícula y ejes
    for (const t of Y.ticks) {
      const y = Y.f(t.v);
      if (y < mt - 0.5 || y > H - mb + 0.5) continue;
      el('line', { x1: ml, x2: W - mr, y1: y, y2: y, stroke: C.reticula, 'stroke-width': 1 }, svg);
      texto(svg, ml - 8, y + 4, t.t, { 'text-anchor': 'end' });
    }
    for (const t of X.ticks) {
      const x = X.f(t.v);
      if (x < ml - 0.5 || x > W - mr + 0.5) continue;
      if (o.x.tipo !== 'cat') el('line', { x1: x, x2: x, y1: mt, y2: H - mb, stroke: C.reticula, 'stroke-width': 0.7, 'stroke-dasharray': o.x.log ? null : '2 4' }, svg);
      texto(svg, x, H - mb + 17, t.t, { 'text-anchor': 'middle' });
    }
    el('line', { x1: ml, x2: W - mr, y1: H - mb, y2: H - mb, stroke: C.eje }, svg);
    el('line', { x1: ml, x2: ml, y1: mt, y2: H - mb, stroke: C.eje }, svg);
    if (o.x.titulo) texto(svg, ml + (W - ml - mr) / 2, H - 10, o.x.titulo, { 'text-anchor': 'middle', fill: C.tinta2, 'font-size': 12 });
    if (o.y.titulo) {
      const cy = mt + (H - mt - mb) / 2;
      texto(svg, 15, cy, o.y.titulo, { 'text-anchor': 'middle', transform: `rotate(-90 15 ${cy})`, 'font-size': 12 });
    }

    const clip = 'c' + Math.random().toString(36).slice(2, 9);
    const defs = el('defs', {}, svg);
    el('rect', { x: ml, y: mt - 2, width: W - ml - mr, height: H - mt - mb + 4 }, el('clipPath', { id: clip }, defs));
    const g = el('g', { 'clip-path': `url(#${clip})` }, svg);
    const gFuera = el('g', {}, svg);
    const conTip = [];

    for (const c of capas) {
      const color = c.color || C.azul;
      if (c.tipo === 'refY') {
        const y = Y.f(c.y);
        el('line', { x1: ml, x2: W - mr, y1: y, y2: y, stroke: color, 'stroke-dasharray': '5 4', 'stroke-width': 1.3 }, g);
        if (c.etiqueta) texto(gFuera, W - mr - 4, y - 5, c.etiqueta, { 'text-anchor': 'end', fill: color, 'font-size': 11 });
      } else if (c.tipo === 'refX') {
        const x = X.f(c.x);
        el('line', { x1: x, x2: x, y1: mt, y2: H - mb, stroke: color, 'stroke-dasharray': '5 4', 'stroke-width': 1.3 }, g);
        if (c.etiqueta) texto(gFuera, x + 5, mt + 12, c.etiqueta, { fill: color, 'font-size': 11 });
      } else if (c.tipo === 'banda') {
        const sup = c.puntos.filter((p) => p[2] !== null).map((p) => `${X.f(p[0])},${Y.f(p[2])}`);
        const inf = c.puntos.filter((p) => p[1] !== null).slice().reverse().map((p) => `${X.f(p[0])},${Y.f(p[1])}`);
        el('polygon', { points: sup.concat(inf).join(' '), fill: color, 'fill-opacity': c.opacidad ?? 0.16, stroke: 'none' }, g);
      } else if (c.tipo === 'linea') {
        el('path', { d: trazo(c.puntos, X.f, Y.f, W - ml - mr), fill: 'none', stroke: color, 'stroke-width': c.grosor || 2, 'stroke-dasharray': c.guiones || null, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', opacity: c.opacidad ?? 1 }, g);
        if (c.marcadores) for (const p of c.puntos) if (p[1] !== null) el('circle', { cx: X.f(p[0]), cy: Y.f(p[1]), r: 3.4, fill: color, stroke: C.fondo, 'stroke-width': 1.5 }, g);
        if (c.tip !== false) conTip.push(c);
      } else if (c.tipo === 'puntos') {
        for (const p of c.puntos) marcador(g, c.forma, X.f(p[0]), Y.f(p[1]), c.radio || 5, color, c.hueco);
        if (c.tip !== false) conTip.push(c);
      } else if (c.tipo === 'errores') {
        const dx = (c.desplazamiento || 0) * (X.banda || 0);
        for (const p of c.puntos) {
          const x = X.f(p[0]) + dx;
          el('line', { x1: x, x2: x, y1: Y.f(p[2]), y2: Y.f(p[3]), stroke: color, 'stroke-width': 2, 'stroke-linecap': 'round' }, g);
          for (const v of [p[2], p[3]]) el('line', { x1: x - 6, x2: x + 6, y1: Y.f(v), y2: Y.f(v), stroke: color, 'stroke-width': 2, 'stroke-linecap': 'round' }, g);
          marcador(g, c.forma || 'circulo', x, Y.f(p[1]), 5.5, color);
          if (c.rotulos) texto(gFuera, x + 10, Y.f(p[1]) + 4, c.rotulos(p), { fill: C.tinta, 'font-weight': 600, 'font-size': 11.5 });
        }
        conTip.push(Object.assign({}, c, { dx }));
      } else if (c.tipo === 'barras') {
        for (const p of c.puntos) {
          const xa = X.f(p[0]), xb = X.f(p[1]), y = Y.f(p[2]);
          el('rect', { x: Math.min(xa, xb) + 0.5, y: Math.min(y, Y.f(Math.max(y0, 0))), width: Math.max(0.5, Math.abs(xb - xa) - 1), height: Math.abs(Y.f(Math.max(y0, 0)) - y), fill: color, 'fill-opacity': c.opacidad ?? 0.55 }, g);
        }
        conTip.push(Object.assign({}, c, { barras: true }));
      } else if (c.tipo === 'cajas') {
        for (const k of c.cajas) {
          const x = X.f(k.x), w = (k.ancho || 0.5) * (X.banda || 40), s = k.s;
          const col = k.color || color;
          el('line', { x1: x, x2: x, y1: Y.f(s.bigote_inf ?? s.min), y2: Y.f(s.q1), stroke: col, 'stroke-width': 1.5 }, g);
          el('line', { x1: x, x2: x, y1: Y.f(s.q3), y2: Y.f(s.bigote_sup ?? s.max), stroke: col, 'stroke-width': 1.5 }, g);
          for (const v of [s.bigote_inf ?? s.min, s.bigote_sup ?? s.max]) el('line', { x1: x - w / 4, x2: x + w / 4, y1: Y.f(v), y2: Y.f(v), stroke: col, 'stroke-width': 1.5 }, g);
          el('rect', { x: x - w / 2, y: Y.f(s.q3), width: w, height: Math.max(1, Y.f(s.q1) - Y.f(s.q3)), fill: col, 'fill-opacity': 0.22, stroke: col, 'stroke-width': 1.5, rx: 2 }, g);
          el('line', { x1: x - w / 2, x2: x + w / 2, y1: Y.f(s.mediana), y2: Y.f(s.mediana), stroke: C.tinta, 'stroke-width': 2.2 }, g);
          if (Number.isFinite(s.media)) marcador(g, 'rombo', x, Y.f(s.media), 4, C.tinta, true);
        }
        conTip.push(Object.assign({}, c, { cajas: true }));
      }
    }

    // Leyenda
    const enLeyenda = capas.filter((c) => c.nombre && c.leyenda !== false);
    if (enLeyenda.length && o.leyenda !== false) {
      const ley = document.createElement('div');
      ley.className = 'leyenda-g';
      ley.innerHTML = enLeyenda.map((c) => {
        const estilo = c.tipo === 'banda' ? `background:${c.color};opacity:.45;height:9px` :
          c.tipo === 'barras' ? `background:${c.color};opacity:.7;height:9px;width:10px` :
            c.tipo === 'refY' || c.tipo === 'refX' || c.guiones ? `background:repeating-linear-gradient(90deg,${c.color} 0 4px,transparent 4px 7px)` :
              c.tipo === 'puntos' || c.tipo === 'errores' ? `background:${c.color};width:9px;height:9px;border-radius:50%` : `background:${c.color}`;
        return `<span><i style="${estilo}"></i>${lab.esc(c.nombre)}</span>`;
      }).join('');
      cont.appendChild(ley);
    }

    // Tooltip por proximidad horizontal
    if (conTip.length && o.tooltip !== false) {
      const tip = tooltip(cont);
      const guia = el('line', { y1: mt, y2: H - mb, stroke: C.tinta3, 'stroke-width': 1, opacity: 0 }, svg);
      const zona = el('rect', { x: ml, y: mt, width: W - ml - mr, height: H - mt - mb, fill: 'transparent' }, svg);
      const fx = o.x.fmtTip || ((v) => (o.x.tipo === 'fecha' ? new Date(v).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : o.x.tipo === 'cat' ? o.x.categorias[v] : num(v, o.x.decTip ?? 3)));
      const fy = o.y.fmtTip || ((v) => (Math.abs(v) < 1e-3 && v !== 0 ? lab.cient(v, 3) : num(v, o.y.decTip ?? 3)));
      zona.addEventListener('mousemove', (ev) => {
        const r = svg.getBoundingClientRect();
        const px = ((ev.clientX - r.left) / r.width) * W;
        const lineas = [];
        let xRef = null;
        for (const c of conTip) {
          let mejor = null, dm = Infinity;
          if (c.cajas) {
            for (const k of c.cajas) { const d = Math.abs(X.f(k.x) - px); if (d < dm) { dm = d; mejor = k; } }
            if (mejor && dm < 40) {
              const s = mejor.s;
              xRef = X.f(mejor.x);
              lineas.push(`<b>${lab.esc(mejor.etiqueta || '')}</b> · n = ${s.n}<br>Mediana ${fy(s.mediana)} · media ${fy(s.media)}<br>Q1–Q3 ${fy(s.q1)} – ${fy(s.q3)}<br>Bigotes ${fy(s.bigote_inf)} – ${fy(s.bigote_sup)} · atípicos ${s.atipicos}`);
            }
            continue;
          }
          if (c.barras) {
            const vx = X.inv(px);
            mejor = c.puntos.find((p) => vx >= Math.min(p[0], p[1]) && vx < Math.max(p[0], p[1]));
            if (mejor) { xRef = (X.f(mejor[0]) + X.f(mejor[1])) / 2; lineas.push(`<span style="color:${c.color}">■</span> ${lab.esc(c.nombre || '')}: [${num(mejor[0], 2)}; ${num(mejor[1], 2)}) → ${c.fmtY ? c.fmtY(mejor[2]) : fy(mejor[2])}`); }
            continue;
          }
          for (const p of c.puntos) {
            if (p[1] === null) continue;
            const d = Math.abs(X.f(p[0]) + (c.dx || 0) - px);
            if (d < dm) { dm = d; mejor = p; }
          }
          if (!mejor || dm > Math.max(30, (W - ml - mr) / 25)) continue;
          if (xRef === null) xRef = X.f(mejor[0]) + (c.dx || 0);
          const extra = c.tipo === 'errores' ? ` <small>[${fy(mejor[2])}; ${fy(mejor[3])}]</small>` : '';
          lineas.push(`<span style="color:${c.color}">●</span> ${lab.esc(c.nombre || '')}: <b>${fy(mejor[1])}</b>${extra}` + (c.info ? ' ' + c.info(mejor) : ''));
        }
        if (!lineas.length) { tip.hidden = true; guia.setAttribute('opacity', 0); return; }
        guia.setAttribute('x1', xRef); guia.setAttribute('x2', xRef); guia.setAttribute('opacity', 0.7);
        const rc = cont.getBoundingClientRect();
        tip.hidden = false;
        tip.innerHTML = (o.x.tipo === 'cat' || conTip.some((c) => c.cajas || c.barras) ? '' : `<div class="tip-x">${lab.esc(o.x.nombreTip || o.x.titulo || 'x')} = ${fx(X.inv(xRef))}</div>`) + lineas.join('<br>');
        const izq = ev.clientX - rc.left;
        tip.style.left = Math.min(Math.max(izq, 90), rc.width - 90) + 'px';
        tip.style.top = ev.clientY - rc.top + 'px';
      });
      zona.addEventListener('mouseleave', () => { tip.hidden = true; guia.setAttribute('opacity', 0); });
    }
    return svg;
  }

  /** Trazo con huecos en null; si hay muchos más puntos que píxeles, reduce por envolvente mín./máx. */
  function trazo(puntos, fx, fy, anchoPx) {
    let d = '';
    let pluma = false;
    if (puntos.length > anchoPx * 3) {
      const cubetas = new Map();
      for (const p of puntos) {
        if (p[1] === null) { cubetas.set('h' + p[0], null); continue; }
        const k = Math.round(fx(p[0]));
        const c = cubetas.get(k);
        if (!c) cubetas.set(k, { x: k, a: p[1], b: p[1] });
        else { c.a = Math.min(c.a, p[1]); c.b = Math.max(c.b, p[1]); }
      }
      for (const c of cubetas.values()) {
        if (c === null) { pluma = false; continue; }
        d += `${pluma ? 'L' : 'M'}${c.x},${fy(c.a).toFixed(1)}L${c.x},${fy(c.b).toFixed(1)}`;
        pluma = true;
      }
      return d;
    }
    for (const p of puntos) {
      if (p[1] === null || !Number.isFinite(p[1])) { pluma = false; continue; }
      d += `${pluma ? 'L' : 'M'}${fx(p[0]).toFixed(2)},${fy(p[1]).toFixed(2)}`;
      pluma = true;
    }
    return d;
  }
  function marcador(g, forma, x, y, r, color, hueco) {
    const a = { fill: hueco ? C.fondo : color, stroke: hueco ? color : C.fondo, 'stroke-width': hueco ? 2 : 1.5 };
    if (forma === 'rombo') el('rect', Object.assign({ x: x - r * 0.75, y: y - r * 0.75, width: r * 1.5, height: r * 1.5, transform: `rotate(45 ${x} ${y})` }, a), g);
    else if (forma === 'cuadro') el('rect', Object.assign({ x: x - r * 0.8, y: y - r * 0.8, width: r * 1.6, height: r * 1.6 }, a), g);
    else el('circle', Object.assign({ cx: x, cy: y, r }, a), g);
  }

  // ------------------------------------------------------------------ rosa polar
  /** o = { conteos: [sector][clase], etiquetasClases, colores, total, titulo } — 16 sectores, norte arriba, sentido horario. */
  function rosa(cont, o) {
    const ampliada = cont.closest('.ampliada');
    const W = Math.min(Math.max(380, Math.round(cont.clientWidth || 560)), 900);
    const H = ampliada ? Math.round(window.innerHeight * 0.7) : 460;
    const leyendaAncho = W < 520 ? 0 : 230;
    const cx = (W - leyendaAncho) / 2, cy = H / 2 + 4, R = Math.min(cx, cy) - 40;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.aria || 'Rosa de los vientos', style: `max-width:${W}px;margin:0 auto` });
    cont.appendChild(svg);
    const ns = o.conteos.length;
    const totales = o.conteos.map((s) => s.reduce((a, b) => a + b, 0));
    const total = o.total || totales.reduce((a, b) => a + b, 0);
    const maxPct = Math.max(...totales) / total;
    const { t } = ticksLineales(0, maxPct * 100, 4);
    const tope = t[t.length - 1] / 100;
    const radio = (p) => (Math.sqrt(p / tope)) * R; // área proporcional a la frecuencia
    for (const v of t.slice(1)) {
      el('circle', { cx, cy, r: radio(v / 100), fill: 'none', stroke: C.reticula }, svg);
      texto(svg, cx + 4, cy - radio(v / 100) - 3, num(v, 0) + ' %', { 'font-size': 10.5, fill: C.tinta3 });
    }
    const puntos = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
    for (let s = 0; s < ns; s++) {
      const ang = ((s * 360) / ns - 90) * (Math.PI / 180);
      el('line', { x1: cx, y1: cy, x2: cx + R * Math.cos(ang), y2: cy + R * Math.sin(ang), stroke: C.reticula, 'stroke-width': 0.7 }, svg);
      if (s % 2 === 0) texto(svg, cx + (R + 16) * Math.cos(ang), cy + (R + 16) * Math.sin(ang) + 4, puntos[s], { 'text-anchor': 'middle', fill: s % 4 === 0 ? C.tinta : C.tinta2, 'font-weight': s % 4 === 0 ? 600 : 400 });
    }
    const tip = tooltip(cont);
    const medio = (360 / ns / 2) * 0.86;
    for (let s = 0; s < ns; s++) {
      let acum = 0;
      const centro = (s * 360) / ns;
      for (let k = 0; k < o.conteos[s].length; k++) {
        const p0 = acum / total; acum += o.conteos[s][k]; const p1 = acum / total;
        if (p1 === p0) continue;
        const r0 = radio(p0), r1 = radio(p1);
        const a0 = (centro - medio - 90) * Math.PI / 180, a1 = (centro + medio - 90) * Math.PI / 180;
        const d = `M${cx + r0 * Math.cos(a0)},${cy + r0 * Math.sin(a0)} L${cx + r1 * Math.cos(a0)},${cy + r1 * Math.sin(a0)} A${r1},${r1} 0 0 1 ${cx + r1 * Math.cos(a1)},${cy + r1 * Math.sin(a1)} L${cx + r0 * Math.cos(a1)},${cy + r0 * Math.sin(a1)} A${r0},${r0} 0 0 0 ${cx + r0 * Math.cos(a0)},${cy + r0 * Math.sin(a0)}Z`;
        const sector = el('path', { d, fill: o.colores[k], 'fill-opacity': 0.85, stroke: C.fondo, 'stroke-width': 0.8 }, svg);
        sector.addEventListener('mousemove', (ev) => {
          const rc = cont.getBoundingClientRect();
          tip.hidden = false;
          tip.style.left = ev.clientX - rc.left + 'px';
          tip.style.top = ev.clientY - rc.top + 'px';
          tip.innerHTML = `Desde ${puntos[s]} (${num(centro, 1)}°)<br>${o.etiquetasClases[k]}: ${o.conteos[s][k]} registros (${num((100 * o.conteos[s][k]) / total, 2)} %)<br>Total del sector: ${num((100 * totales[s]) / total, 2)} %`;
        });
        sector.addEventListener('mouseleave', () => (tip.hidden = true));
      }
    }
    if (o.marcas) for (const m of o.marcas) {
      const ang = (m.grados - 90) * Math.PI / 180;
      el('line', { x1: cx, y1: cy, x2: cx + (R + 4) * Math.cos(ang), y2: cy + (R + 4) * Math.sin(ang), stroke: m.color, 'stroke-width': 2, 'stroke-dasharray': '6 4' }, svg);
    }
    // Leyenda de clases
    const lx = leyendaAncho ? W - leyendaAncho + 10 : 12;
    texto(svg, lx, 28, o.tituloClases || 'Rapidez a 10 m', { fill: C.tinta, 'font-weight': 600 });
    o.etiquetasClases.forEach((e, k) => {
      el('rect', { x: lx, y: 40 + k * 20, width: 12, height: 12, fill: o.colores[k], rx: 2 }, svg);
      texto(svg, lx + 18, 50 + k * 20, e);
    });
    if (o.marcas) o.marcas.forEach((m, i) => {
      const y = 50 + (o.etiquetasClases.length + i) * 20 + 10;
      el('line', { x1: lx, x2: lx + 12, y1: y - 4, y2: y - 4, stroke: m.color, 'stroke-width': 2, 'stroke-dasharray': '4 2' }, svg);
      texto(svg, lx + 18, y, m.etiqueta);
    });
    return svg;
  }

  // ------------------------------------------------------------------ funciones de distribución (solo para dibujar curvas)
  /** Aproximación de erf de Abramowitz y Stegun 7.1.26 (|error| < 1,5·10⁻⁷); solo para trazar la CDF lognormal. */
  function erf(x) {
    const s = Math.sign(x); x = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * x);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return s * y;
  }
  const dist = {
    weibullPdf: (x, k, c) => (x < 0 ? 0 : (k / c) * Math.pow(x / c, k - 1) * Math.exp(-Math.pow(x / c, k))),
    weibullCdf: (x, k, c) => (x <= 0 ? 0 : 1 - Math.exp(-Math.pow(x / c, k))),
    lognormPdf: (x, mediana, s) => (x <= 0 ? 0 : Math.exp(-Math.pow(Math.log(x / mediana), 2) / (2 * s * s)) / (x * s * Math.sqrt(2 * Math.PI))),
    lognormCdf: (x, mediana, s) => (x <= 0 ? 0 : 0.5 * (1 + erf(Math.log(x / mediana) / (s * Math.SQRT2)))),
  };
  function muestrear(f, a, b, n) {
    const out = [];
    for (let i = 0; i <= n; i++) { const x = a + ((b - a) * i) / n; out.push([x, f(x)]); }
    return out;
  }

  lab.g = { plano, rosa, C, NIVEL, dist, muestrear, ticksLineales };
})(typeof globalThis !== 'undefined' ? globalThis : this);
