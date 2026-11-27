/* ==========================================================================
 * montecarlo.js — Corridas repetidas e intervalos de confianza
 * --------------------------------------------------------------------------
 * Cada corrida i usa la semilla (semillaBase + i). Se usan las mismas
 * semillas para todos los niveles de N_a (números aleatorios comunes), lo
 * que reduce la varianza de la comparación entre niveles.
 * Intervalo de Wilson para una proporción (Wilson, 1927):
 *   p̃ = (p̂ + z²/2n) / (1 + z²/n)
 *   h = z/(1 + z²/n) · √( p̂(1−p̂)/n + z²/4n² )
 * ========================================================================== */
(function (G) {
  'use strict';
  const CH = (G.CH = G.CH || {});

  function wilson(k, n, z) {
    z = z || 1.959964;
    if (n === 0) return { p: NaN, lo: NaN, hi: NaN };
    const p = k / n;
    const z2 = z * z;
    const den = 1 + z2 / n;
    const centro = (p + z2 / (2 * n)) / den;
    const h = (z / den) * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n));
    return { p, lo: Math.max(0, centro - h), hi: Math.min(1, centro + h) };
  }

  function media(xs) {
    return xs.reduce((s, x) => s + x, 0) / (xs.length || 1);
  }
  function desviacion(xs) {
    const m = media(xs);
    return Math.sqrt(xs.reduce((s, x) => s + (x - m) * (x - m), 0) / Math.max(1, xs.length - 1));
  }

  /** Resume una lista de resultados de corridas. */
  function resumir(res) {
    const n = res.length;
    const k = res.filter((r) => r.sobrevive).length;
    const w = wilson(k, n);
    const campo = (c) => res.map((r) => r[c]);
    const totalLet = res.reduce((s, r) => s + r.neutralizadas + r.impactosLetales, 0);
    return {
      n,
      sobrevivientes: k,
      supervivencia: w.p,
      ic_lo: w.lo,
      ic_hi: w.hi,
      impactosLetales_media: media(campo('impactosLetales')),
      impactosLetales_de: desviacion(campo('impactosLetales')),
      neutralizadas_media: media(campo('neutralizadas')),
      interceptores_media: media(campo('interceptoresLanzados')),
      reenganches_media: media(campo('reenganches')),
      rechazosCapacidad_media: media(campo('rechazosCapacidad')),
      descartesTTI_media: media(campo('descartesTTI')),
      falsasAlarmas_media: media(campo('falsasAlarmas')),
      tasaNeutralizacion: totalLet > 0 ? res.reduce((s, r) => s + r.neutralizadas, 0) / totalLet : NaN,
    };
  }

  /**
   * Ejecuta N corridas para un conjunto de parámetros (síncrono).
   * @returns {object[]} resultados de cada corrida
   */
  function correrLote(params, N, semillaBase, alAvanzar) {
    const res = [];
    for (let i = 0; i < N; i++) {
      const p = Object.assign({}, params, { semilla: (semillaBase + i) >>> 0, modo: 'estocastico' });
      res.push(new CH.Simulacion(p).correr());
      if (alAvanzar) alAvanzar(i + 1, N);
    }
    return res;
  }

  CH.mc = { wilson, resumir, correrLote, media, desviacion };
})(typeof globalThis !== 'undefined' ? globalThis : this);
