/* ==========================================================================
 * empaquetar_laboratorio.js — Empaqueta los resultados oficiales y la serie
 * NOAA NDBC 42058 en js/datos_laboratorio.js para las vistas científicas.
 * --------------------------------------------------------------------------
 * Uso:  node tools/empaquetar_laboratorio.js
 *
 * - Solo LEE resultados/ y datos/. No modifica ningún archivo científico.
 * - No ejecuta el motor ni recalcula experimentos: transcribe los CSV/JSON
 *   oficiales y deriva de la serie NOAA únicamente estadística descriptiva
 *   (agregación horaria, histogramas, cuantiles, rosa de vientos).
 * - Los criterios de limpieza replican exactamente tools/analizar_boya.py y
 *   el script comprueba que los conteos y medias coinciden con
 *   resultados/boya_42058_resumen.json antes de escribir.
 * - El navegador no puede leer archivos con fetch() en file://, por eso los
 *   datos se publican como un script JS (window.CH.datosLab).
 * ========================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const assert = require('assert');

const RAIZ = path.join(__dirname, '..');
const RES = path.join(RAIZ, 'resultados');
const SALIDA = path.join(RAIZ, 'js', 'datos_laboratorio.js');

const leer = (f) => fs.readFileSync(path.join(RES, f), 'utf8');
const sha256 = (ruta) => crypto.createHash('sha256').update(fs.readFileSync(ruta)).digest('hex');
const r = (x, d) => (x === null || !Number.isFinite(x) ? null : Number(x.toFixed(d)));

function csv(nombre) {
  const lineas = leer(nombre).trim().split(/\r?\n/);
  const cab = lineas[0].split(',');
  return lineas.slice(1).map((l) => {
    const v = l.split(',');
    const o = {};
    cab.forEach((c, i) => {
      const s = v[i];
      if (s === 'true' || s === 'false') o[c] = s === 'true';
      else if (s !== undefined && s !== '' && Number.isFinite(Number(s))) o[c] = Number(s);
      else o[c] = s;
    });
    return o;
  });
}

/** Cuantil con interpolación lineal (equivalente a numpy.percentile por defecto). */
function cuantil(ordenados, q) {
  if (!ordenados.length) return null;
  const pos = (ordenados.length - 1) * q;
  const i = Math.floor(pos);
  const f = pos - i;
  return i + 1 < ordenados.length ? ordenados[i] + f * (ordenados[i + 1] - ordenados[i]) : ordenados[i];
}
const media = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;

function caja(xs) {
  const o = xs.slice().sort((a, b) => a - b);
  const q1 = cuantil(o, 0.25), q3 = cuantil(o, 0.75), iqr = q3 - q1;
  const lo = q1 - 1.5 * iqr, hi = q3 + 1.5 * iqr;
  const dentro = o.filter((x) => x >= lo && x <= hi);
  return {
    n: o.length, media: r(media(o), 3), min: r(o[0], 3), q1: r(q1, 3), mediana: r(cuantil(o, 0.5), 3), q3: r(q3, 3), max: r(o[o.length - 1], 3),
    bigote_inf: r(dentro[0], 3), bigote_sup: r(dentro[dentro.length - 1], 3), atipicos: o.length - dentro.length,
  };
}
function histograma(xs, ancho, desde, hasta) {
  const n = Math.ceil((hasta - desde) / ancho);
  const c = new Array(n).fill(0);
  let fuera = 0;
  for (const x of xs) {
    const i = Math.floor((x - desde) / ancho);
    if (i >= 0 && i < n) c[i]++; else if (x === hasta) c[n - 1]++; else fuera++;
  }
  return { desde, ancho, conteos: c, n: xs.length, fuera_de_rango: fuera };
}
function percentiles(xs) {
  const o = xs.slice().sort((a, b) => a - b);
  return Array.from({ length: 101 }, (_, k) => r(cuantil(o, k / 100), 3));
}

// ------------------------------------------------------------ NOAA NDBC 42058
function procesarBoya() {
  const ruta = path.join(RAIZ, 'datos', '42058h2023.txt.gz');
  const texto = zlib.gunzipSync(fs.readFileSync(ruta)).toString('utf8');
  const lineas = texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const datos = lineas.slice(2);
  const factor = Math.pow(10 / 4.1, 0.11); // Hsu et al. (1994), igual que analizar_boya.py
  const viento10 = [], dirDesde = [], parDirVel = [], rafaga = [], hs = [], dpd = [], apd = [];
  const porHora = new Map();
  const porMes = new Map();
  let primero = null, ultimo = null;
  for (const l of datos) {
    const p = l.split(/\s+/);
    if (p.length < 12) continue;
    const t = Date.UTC(+p[0], +p[1] - 1, +p[2], +p[3], +p[4]);
    if (primero === null) primero = t;
    ultimo = t;
    const wd = +p[5], ws = +p[6], gs = +p[7], wh = +p[8], dp = +p[9], ap = +p[10];
    const hora = Math.floor(t / 3600000);
    const mes = p[0] + '-' + p[1];
    if (!porHora.has(hora)) porHora.set(hora, { w: [], h: [], d: [] });
    if (!porMes.has(mes)) porMes.set(mes, { w: [], h: [] });
    const H = porHora.get(hora), M = porMes.get(mes);
    if (ws < 99.0 && ws >= 0) {
      const w10 = ws * factor;
      viento10.push(w10);
      H.w.push(w10);
      M.w.push(w10);
      if (wd < 999.0) { dirDesde.push(wd); parDirVel.push([wd, w10]); }
      if (gs < 99.0 && gs >= ws) rafaga.push((gs - ws) * factor);
    }
    if (wh < 99.0 && wh > 0) { hs.push(wh); H.h.push(wh); M.h.push(wh); }
    if (dp < 99.0 && dp > 0) { dpd.push(dp); H.d.push(dp); }
    if (ap < 99.0 && ap > 0) apd.push(ap);
  }

  // Coherencia con el resumen oficial generado por tools/analizar_boya.py
  const oficial = JSON.parse(leer('boya_42058_resumen.json'));
  assert.strictEqual(datos.length, oficial.periodo.registros_totales, 'registros totales');
  assert.strictEqual(viento10.length, oficial.conteos_validos.WSPD, 'conteo WSPD');
  assert.strictEqual(dirDesde.length, oficial.conteos_validos.WDIR, 'conteo WDIR');
  assert.strictEqual(hs.length, oficial.conteos_validos.WVHT, 'conteo WVHT');
  assert(Math.abs(media(viento10) - oficial.viento.media_10m_ms) < 1e-9, 'media del viento a 10 m');
  assert(Math.abs(media(hs) - oficial.oleaje.media_m) < 1e-9, 'media de H_s');

  // Serie horaria (promedio de los registros válidos de cada hora UTC)
  const h0 = Math.floor(primero / 3600000), h1 = Math.floor(ultimo / 3600000);
  const serie = { inicio_utc: new Date(h0 * 3600000).toISOString(), paso_h: 1, viento10: [], hs: [], dpd: [] };
  for (let h = h0; h <= h1; h++) {
    const c = porHora.get(h);
    serie.viento10.push(c && c.w.length ? r(media(c.w), 2) : null);
    serie.hs.push(c && c.h.length ? r(media(c.h), 2) : null);
    serie.dpd.push(c && c.d.length ? r(media(c.d), 2) : null);
  }

  // Rosa de vientos: 16 sectores por dirección de PROCEDENCIA (convención meteorológica NDBC)
  const clases = [0, 4, 8, 12, 16, Infinity];
  const rosa = Array.from({ length: 16 }, () => new Array(clases.length - 1).fill(0));
  for (const [d, w] of parDirVel) {
    const s = Math.floor(((d + 11.25) % 360) / 22.5);
    let k = 0;
    while (k < clases.length - 2 && w >= clases[k + 1]) k++;
    rosa[s][k]++;
  }

  const meses = [...porMes.keys()].sort();
  return {
    archivo: 'datos/42058h2023.txt.gz',
    sha256: sha256(ruta),
    criterio_limpieza: 'Idéntico a tools/analizar_boya.py: se descartan banderas NDBC de dato faltante (WDIR ≥ 999; WSPD, GST, WVHT, DPD, APD ≥ 99,0; ola ≤ 0). El viento se lleva de 4,1 m a 10 m con el factor (10/4,1)^0,11 de Hsu et al. (1994).',
    agregacion: 'Serie horaria: promedio aritmético de los registros válidos de cada hora UTC; las horas sin registros válidos quedan vacías (null) y no se interpolan.',
    primer_registro_utc: new Date(primero).toISOString(),
    ultimo_registro_utc: new Date(ultimo).toISOString(),
    factor_10m: factor,
    conteos: { registros: datos.length, viento: viento10.length, direccion: dirDesde.length, rafaga: rafaga.length, hs: hs.length, dpd: dpd.length, apd: apd.length, horas: serie.viento10.length },
    serie,
    histogramas: {
      viento10: histograma(viento10, 0.5, 0, 20),
      hs: histograma(hs, 0.1, 0, 4.5),
      dpd: histograma(dpd, 0.5, 2, 16),
    },
    percentiles: { viento10: percentiles(viento10), hs: percentiles(hs), dpd: percentiles(dpd) },
    resumen: { viento10: caja(viento10), hs: caja(hs), dpd: caja(dpd), apd: caja(apd), rafaga10: caja(rafaga) },
    mensual: meses.map((m) => ({ mes: m, viento10: caja(porMes.get(m).w), hs: porMes.get(m).h.length ? caja(porMes.get(m).h) : null })),
    rosa: { sectores: 16, convencion: 'procedencia (desde), grados verdaderos', clases_ms: clases.slice(0, -1), conteos: rosa, n: parDirVel.length },
  };
}

// ------------------------------------------------------------ resultados oficiales
function procesarResultados() {
  const mc = JSON.parse(leer('montecarlo_resumen.json'));
  const corridas = csv('montecarlo_corridas.csv');
  const porNivel = {};
  for (const f of corridas) {
    const k = String(f.N_a);
    if (!porNivel[k]) porNivel[k] = { semilla_min: f.semilla, semilla_max: f.semilla, letales: [], neutralizadas: [], interceptores: [], reenganches: [], hs: [], viento: [] };
    const p = porNivel[k];
    p.semilla_min = Math.min(p.semilla_min, f.semilla);
    p.semilla_max = Math.max(p.semilla_max, f.semilla);
    p.letales.push(f.letales); p.neutralizadas.push(f.neutralizadas); p.interceptores.push(f.interceptores);
    p.reenganches.push(f.reenganches); p.hs.push(f.Hs); p.viento.push(f.viento);
  }
  const archivos = fs.readdirSync(RES).sort().map((f) => ({ archivo: 'resultados/' + f, bytes: fs.statSync(path.join(RES, f)).size, sha256: sha256(path.join(RES, f)) }));
  return {
    archivos,
    montecarlo: mc,
    corridas: porNivel,
    curva: csv('curva_supervivencia.csv'),
    sensibilidad: csv('sensibilidad.csv'),
    comparacion_boya: csv('comparacion_boya.csv'),
    deterministico: csv('deterministico.csv'),
    trazas_deterministicas: JSON.parse(leer('deterministico_trazas.json')),
    validacion: {
      resumen: JSON.parse(leer('validacion_resumen.json')),
      vacio: csv('validacion_vacio.csv'),
      arrastre: csv('validacion_arrastre.csv'),
      dt_simulacion: csv('validacion_dt_simulacion.csv'),
    },
    boya_resumen: JSON.parse(leer('boya_42058_resumen.json')),
  };
}

const configJson = JSON.parse(fs.readFileSync(path.join(RAIZ, 'config.json'), 'utf8'));
const paquete = {
  generado: 'node tools/empaquetar_laboratorio.js',
  nota: 'Transcripción de resultados oficiales y estadística descriptiva de la serie NOAA. No contiene resultados recalculados.',
  config_oficial: configJson,
  config_sha256: sha256(path.join(RAIZ, 'config.json')),
  resultados: procesarResultados(),
  boya: procesarBoya(),
};
const cuerpo = '/* Generado por tools/empaquetar_laboratorio.js. No editar a mano. */\n' +
  '(function (G) { const CH = (G.CH = G.CH || {}); CH.datosLab = ' + JSON.stringify(paquete) + '; })(typeof globalThis !== "undefined" ? globalThis : this);\n';
fs.writeFileSync(SALIDA, cuerpo);
console.log('Escrito', path.relative(RAIZ, SALIDA), (cuerpo.length / 1024).toFixed(1) + ' KiB');
console.log('Coherencia con boya_42058_resumen.json: OK (conteos y medias)');
