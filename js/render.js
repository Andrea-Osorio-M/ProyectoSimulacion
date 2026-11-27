/* ==========================================================================
 * render.js — Dibujo del tablero (vista superior) y del perfil (vista lateral)
 * ========================================================================== */
(function (G) {
  'use strict';
  const CH = (G.CH = G.CH || {});

  const COLOR = {
    agua: '#102a35', tinta: '#c4dedc', tinta2: '#a8c6cb', tinta3: '#749ca4',
    reticula: '#254550', rojo: '#c8102e', amarillo: '#e8a600', verde: '#1e7f4f', azul: '#2a78d6',
    estado: { ESP: '#c4cfd5', ND: '#7c8c96', RAS: '#2a78d6', EVA: '#6250d6', EVAl: '#d63384', ENG: '#e8a600', FAL: '#e65100', NEU: '#1e7f4f', IMP: '#c8102e' },
  };
  const STENCIL = "'Saira Stencil', 'Arial Narrow', sans-serif";
  const PLEX = "'Plex', 'Segoe UI', system-ui, sans-serif";

  function prepararLienzo(cv) {
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(10, Math.round(r.width));
    const h = Math.max(10, Math.round(r.height));
    const ancho = Math.round(w * dpr), alto = Math.round(h * dpr);
    if (cv.width !== ancho || cv.height !== alto) {
      cv.width = ancho;
      cv.height = alto;
    }
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function triangulo(ctx, x, y, r, ang) {
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = ang + (i * 2 * Math.PI) / 3;
      const px = x + r * Math.sin(a);
      const py = y - r * Math.cos(a);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  function rombo(ctx, x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y);
    ctx.closePath();
  }
  function cruz(ctx, x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r);
    ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r);
  }

  /**
   * Vista superior: tablero de Batalla Naval (A–J × 1–10) centrado en el buque.
   * Devuelve las posiciones en pantalla de las amenazas (para seleccionar con clic).
   */
  function dibujarCarta(cv, sim, vista) {
    const { ctx, w, h } = prepararLienzo(cv);
    const P = sim.P;
    const Rv = vista.rango;
    const compacto = Math.min(w, h) < 320; // minimapa: sin rótulos
    const m = compacto ? 3 : 30; // margen para las coordenadas
    const lado = Math.min(w, h) - 2 * m;
    const ox = (w - lado) / 2;
    const oy = (h - lado) / 2;
    const cx = ox + lado / 2;
    const cy = oy + lado / 2;
    const esc = lado / (2 * Rv);
    const pb = sim.posBuque(sim.t);
    const X = (x) => cx + (x - pb[0]) * esc;
    const Y = (y) => cy - (y - pb[1]) * esc;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = COLOR.agua;
    ctx.fillRect(0, 0, w, h);

    // Cuadrícula 10 × 10 con coordenadas de Batalla Naval
    ctx.strokeStyle = COLOR.reticula;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 10; i++) {
      const p = Math.round(ox + (i * lado) / 10) + 0.5;
      const q = Math.round(oy + (i * lado) / 10) + 0.5;
      ctx.beginPath(); ctx.moveTo(p, oy); ctx.lineTo(p, oy + lado); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ox, q); ctx.lineTo(ox + lado, q); ctx.stroke();
    }
    ctx.fillStyle = COLOR.tinta2;
    ctx.font = `15px ${STENCIL}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const letras = 'ABCDEFGHIJ';
    for (let i = 0; i < 10; i++) {
      const c = ox + ((i + 0.5) * lado) / 10;
      if (compacto) continue;
      ctx.fillText(letras[i], c, oy - 14);
      ctx.fillText(String(i + 1), ox - 15, oy + ((i + 0.5) * lado) / 10);
    }
    ctx.font = `12px ${PLEX}`;
    ctx.fillStyle = COLOR.tinta3;
    ctx.textAlign = 'right';
    if (!compacto) ctx.fillText(`Cuadro = ${((2 * Rv) / 10000).toFixed(Rv < 10000 ? 1 : 0)} km`, ox + lado, oy + lado + 16);

    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, lado, lado);
    ctx.clip();

    // Anillos: zona defendida, alcance de intercepción, horizonte para rasantes
    const anillo = (r, color, ancho, guion, texto) => {
      ctx.beginPath();
      ctx.setLineDash(guion || []);
      ctx.strokeStyle = color;
      ctx.lineWidth = ancho;
      ctx.arc(cx, cy, r * esc, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.setLineDash([]);
      if (texto && !compacto && r * esc > 30) {
        ctx.fillStyle = COLOR.tinta2;
        ctx.font = `11px ${PLEX}`;
        ctx.textAlign = 'left';
        ctx.fillText(texto, cx + r * esc * 0.7071 + 4, cy - r * esc * 0.7071 - 4);
      }
    };
    const hr = sim.alturaRadar(sim.t);
    anillo(P.R_pip_max, COLOR.amarillo, 1.5, [], `Intercepción ${(P.R_pip_max / 1000).toFixed(0)} km`);
    anillo(CH.fisica.horizonte(hr, P.h_ras, P), COLOR.tinta3, 1, [5, 5], 'Horizonte rasantes');
    anillo(P.R_eval, COLOR.rojo, 1, [3, 3], null);

    // Haz del radar: sector que barre la antena
    const ang = (sim.anguloHaz * Math.PI) / 180;
    const largo = 1.5 * lado;
    const grad = 20 * Math.PI / 180;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, largo, ang - Math.PI / 2 - grad, ang - Math.PI / 2);
    ctx.closePath();
    ctx.fillStyle = 'rgba(112,197,180,0.10)';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + largo * Math.sin(ang), cy - largo * Math.cos(ang));
    ctx.strokeStyle = 'rgba(112,197,180,0.53)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Buque
    const rb = (P.rumbo_buque * Math.PI) / 180;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rb);
    ctx.beginPath();
    ctx.moveTo(0, -13); ctx.lineTo(5, -4); ctx.lineTo(5, 11); ctx.lineTo(-5, 11); ctx.lineTo(-5, -4);
    ctx.closePath();
    ctx.fillStyle = COLOR.tinta;
    ctx.fill();
    ctx.restore();

    // Rastros de amenazas e interceptores
    const posiciones = [];
    for (const a of sim.amenazas) {
      if (!a.lanzada || a.rastro.length < 2) continue;
      ctx.beginPath();
      a.rastro.forEach((q, i) => (i ? ctx.lineTo(X(q[0]), Y(q[1])) : ctx.moveTo(X(q[0]), Y(q[1]))));
      if (a.vuelo) ctx.lineTo(X(a.s[0]), Y(a.s[1]));
      ctx.strokeStyle = a.vuelo ? 'rgba(16,48,74,0.35)' : 'rgba(16,48,74,0.15)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    for (const it of sim.interceptores) {
      ctx.beginPath();
      it.rastro.forEach((q, i) => (i ? ctx.lineTo(X(q[0]), Y(q[1])) : ctx.moveTo(X(q[0]), Y(q[1]))));
      ctx.lineTo(X(it.p[0]), Y(it.p[1]));
      ctx.strokeStyle = 'rgba(232,166,0,0.9)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Puntos de impacto predichos y fallos
    for (const a of sim.amenazas) {
      if (!compacto && a.fallosPuntos && a.fallosPuntos.length) {
        ctx.strokeStyle = COLOR.estado.FAL;
        ctx.lineWidth = 1.6;
        for (const fp of a.fallosPuntos) {
          cruz(ctx, X(fp.p[0]), Y(fp.p[1]), 3.5);
          ctx.stroke();
        }
      }
      if (!a.vuelo || !a.pred || (a.estado !== 'EVA' && a.estado !== 'ENG' && a.estado !== 'FAL')) continue;
      ctx.strokeStyle = a.clasif === 'letal' ? COLOR.rojo : COLOR.tinta3;
      ctx.lineWidth = 2;
      cruz(ctx, X(a.pred.pImp[0]), Y(a.pred.pImp[1]), 4);
      ctx.stroke();
    }

    // Amenazas
    for (const a of sim.amenazas) {
      if (!a.lanzada) continue;
      let x, y;
      if (a.vuelo) { x = X(a.s[0]); y = Y(a.s[1]); }
      else if (a.impacto) { x = X(a.impacto[0]); y = Y(a.impacto[1]); }
      else { const q = a.rastro[a.rastro.length - 1] || a.s; x = X(q[0]); y = Y(q[1]); }
      const col = (a.estado === 'EVA' && a.clasif === 'letal' ? COLOR.estado.EVAl : COLOR.estado[a.estado]) || COLOR.tinta;
      if (!a.vuelo) {
        if (a.estado === 'IMP') {
          ctx.beginPath();
          ctx.arc(x, y, a.impactoLetal ? 9 : 6, 0, 2 * Math.PI);
          ctx.strokeStyle = a.impactoLetal ? COLOR.rojo : COLOR.tinta3;
          ctx.lineWidth = a.impactoLetal ? 2.5 : 1.5;
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(x, y, 5, 0, 2 * Math.PI);
          ctx.fillStyle = COLOR.verde;
          ctx.fill();
        }
        continue;
      }
      const rumbo = Math.atan2(a.s[3], a.s[4]);
      ctx.lineWidth = 2;
      ctx.strokeStyle = COLOR.agua;
      const tam = compacto ? 0.6 : 1;
      if (a.tipo === 'balistica') triangulo(ctx, x, y, 8 * tam, rumbo); else rombo(ctx, x, y, 7 * tam);
      ctx.fillStyle = a.estado === 'ND' ? 'rgba(124,140,150,0.6)' : col;
      ctx.fill();
      ctx.stroke();
      if (a === vista.seleccion) {
        ctx.beginPath();
        ctx.arc(x, y, 14, 0, 2 * Math.PI);
        ctx.strokeStyle = COLOR.tinta;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.fillStyle = COLOR.tinta;
      ctx.font = `14px ${STENCIL}`;
      ctx.textAlign = 'left';
      if (!compacto) ctx.fillText(String(a.id), x + 10, y - 9);
      posiciones.push({ a, x, y });
    }

    // Interceptores
    for (const it of sim.interceptores) {
      ctx.beginPath();
      ctx.arc(X(it.p[0]), Y(it.p[1]), 4, 0, 2 * Math.PI);
      ctx.fillStyle = COLOR.amarillo;
      ctx.fill();
      ctx.strokeStyle = COLOR.tinta;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();

    // Amenazas fuera del tablero: marca en el borde
    for (const a of sim.amenazas) {
      if (!a.vuelo) continue;
      const dx = a.s[0] - pb[0];
      const dy = a.s[1] - pb[1];
      if (Math.abs(dx) <= Rv && Math.abs(dy) <= Rv) continue;
      const f = Rv / Math.max(Math.abs(dx), Math.abs(dy));
      const ex = cx + dx * f * esc;
      const ey = cy - dy * f * esc;
      ctx.beginPath();
      ctx.arc(ex, ey, 4, 0, 2 * Math.PI);
      ctx.fillStyle = COLOR.estado[a.estado];
      ctx.fill();
    }
    return posiciones;
  }

  /** Vista lateral: distancia horizontal al buque contra altura (escala raíz). */
  function dibujarPerfil(cv, sim, vista) {
    const { ctx, w, h } = prepararLienzo(cv);
    const Rv = vista.rango * 1.42;
    const zmax = 16000;
    const ml = 58, mr = 16, mt = 12, mb = 28;
    const X = (d) => ml + (d / Rv) * (w - ml - mr);
    const Y = (z) => mt + (1 - Math.sqrt(Math.max(z, 0) / zmax)) * (h - mt - mb);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = COLOR.agua;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = COLOR.reticula;
    ctx.lineWidth = 1;
    ctx.fillStyle = COLOR.tinta2;
    ctx.font = `11px ${PLEX}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const z of [0, 100, 1000, 4000, 9000, 16000]) {
      const y = Math.round(Y(z)) + 0.5;
      ctx.beginPath(); ctx.moveTo(ml, y); ctx.lineTo(w - mr, y); ctx.stroke();
      ctx.fillText(z >= 1000 ? `${z / 1000} km` : `${z} m`, ml - 6, y);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const paso = Rv > 40000 ? 10000 : Rv > 20000 ? 5000 : 2000;
    for (let d = 0; d <= Rv; d += paso) {
      ctx.fillText(`${d / 1000} km`, X(d), h - mb + 8);
    }
    ctx.save();
    ctx.translate(12, (h - mb) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('Altura (escala raíz)', 0, 0);
    ctx.restore();

    const pb = sim.posBuque(sim.t);
    const dist = (x, y) => Math.hypot(x - pb[0], y - pb[1]);
    // Buque
    ctx.fillStyle = COLOR.tinta;
    ctx.fillRect(X(0) - 2, Y(0) - 8, 5, 8);
    // Alcance de intercepción
    ctx.strokeStyle = COLOR.amarillo;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(X(sim.P.R_pip_max), mt); ctx.lineTo(X(sim.P.R_pip_max), h - mb); ctx.stroke();

    ctx.save();
    ctx.beginPath(); ctx.rect(ml, 0, w - ml - mr, h - mb + 2); ctx.clip();
    for (const a of sim.amenazas) {
      if (!a.lanzada || a.rastro.length < 2) continue;
      ctx.beginPath();
      a.rastro.forEach((q, i) => {
        const px = X(dist(q[0], q[1]));
        const py = Y(q[2]);
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      });
      ctx.strokeStyle = a.vuelo ? 'rgba(16,48,74,0.35)' : 'rgba(16,48,74,0.12)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    for (const a of sim.amenazas) {
      if (!a.vuelo) continue;
      const x = X(dist(a.s[0], a.s[1]));
      const y = Y(a.s[2]);
      ctx.fillStyle = COLOR.estado[a.estado];
      ctx.strokeStyle = COLOR.agua;
      ctx.lineWidth = 2;
      if (a.tipo === 'balistica') triangulo(ctx, x, y, 7, Math.atan2(-a.s[5], 1) + Math.PI / 2 * 0); else rombo(ctx, x, y, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COLOR.tinta;
      ctx.font = `13px ${STENCIL}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(String(a.id), x + 8, y - 6);
    }
    for (const it of sim.interceptores) {
      ctx.beginPath();
      ctx.arc(X(dist(it.p[0], it.p[1])), Y(it.p[2]), 4, 0, 2 * Math.PI);
      ctx.fillStyle = COLOR.amarillo;
      ctx.fill();
      ctx.strokeStyle = COLOR.tinta;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  CH.render = { dibujarCarta, dibujarPerfil, COLOR };
})(typeof globalThis !== 'undefined' ? globalThis : this);
