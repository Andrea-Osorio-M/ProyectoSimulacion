/* ==========================================================================
 * rng.js — Generador pseudoaleatorio reproducible y distribuciones
 * --------------------------------------------------------------------------
 * Generador: xoshiro128** (Blackman y Vigna, 2021), sembrado con splitmix32.
 * Con la misma semilla se obtiene exactamente la misma secuencia, en el
 * navegador y en Node, lo que hace reproducible cada corrida.
 * ========================================================================== */
(function (G) {
  'use strict';
  const CH = (G.CH = G.CH || {});

  function rotl(x, k) {
    return ((x << k) | (x >>> (32 - k))) >>> 0;
  }

  // splitmix32: expande una semilla de 32 bits en el estado inicial.
  function splitmix32(a) {
    return function () {
      a = (a + 0x9e3779b9) | 0;
      let z = a;
      z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
      z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
      return (z ^ (z >>> 16)) >>> 0;
    };
  }

  class RNG {
    constructor(semilla) {
      const sm = splitmix32(semilla >>> 0);
      this.s = new Uint32Array([sm(), sm(), sm(), sm()]);
      this._gaussGuardada = null;
    }

    // Siguiente entero de 32 bits (xoshiro128**).
    u32() {
      const s = this.s;
      const r = Math.imul(rotl(Math.imul(s[1], 5) >>> 0, 7), 9) >>> 0;
      const t = (s[1] << 9) >>> 0;
      s[2] ^= s[0];
      s[3] ^= s[1];
      s[1] ^= s[2];
      s[0] ^= s[3];
      s[2] ^= t;
      s[3] = rotl(s[3], 11);
      return r;
    }

    /** U(0,1) */
    uniforme01() {
      return this.u32() / 4294967296;
    }

    /** U(a,b) */
    uniforme(a, b) {
      return a + (b - a) * this.uniforme01();
    }

    /** N(mu, sigma) por Box–Muller (Box y Muller, 1958). */
    normal(mu, sigma) {
      if (this._gaussGuardada !== null) {
        const z = this._gaussGuardada;
        this._gaussGuardada = null;
        return mu + sigma * z;
      }
      let u1 = 0;
      while (u1 <= 1e-300) u1 = this.uniforme01();
      const u2 = this.uniforme01();
      const r = Math.sqrt(-2 * Math.log(u1));
      this._gaussGuardada = r * Math.sin(2 * Math.PI * u2);
      return mu + sigma * r * Math.cos(2 * Math.PI * u2);
    }

    /** Lognormal con mediana m y desviación del logaritmo s. */
    lognormal(mediana, sigmaLn) {
      return mediana * Math.exp(this.normal(0, sigmaLn));
    }

    /** Weibull(k, c) por transformada inversa. */
    weibull(k, c) {
      const u = this.uniforme01();
      return c * Math.pow(-Math.log(1 - u), 1 / k);
    }

    /** Poisson(lambda) por el algoritmo de Knuth (lambda pequeño). */
    poisson(lambda) {
      if (lambda <= 0) return 0;
      const L = Math.exp(-lambda);
      let k = 0;
      let p = 1;
      do {
        k++;
        p *= this.uniforme01();
      } while (p > L);
      return k - 1;
    }

    /** Bernoulli(p) */
    bernoulli(p) {
      return this.uniforme01() < p;
    }
  }

  CH.RNG = RNG;
})(typeof globalThis !== 'undefined' ? globalThis : this);
