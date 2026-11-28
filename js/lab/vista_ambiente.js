/* ==========================================================================
 * lab/vista_ambiente.js — Vista «Ambiente»
 * --------------------------------------------------------------------------
 * Laboratorio de la serie histórica NOAA NDBC 42058 (13/04/2023–31/12/2023).
 * Distingue en todo momento:
 *   medición histórica · estadística empírica · ajuste por máxima verosimilitud ·
 *   parámetro de escenario del modelo · supuesto de modelado.
 * Los datos derivados (serie horaria, histogramas, cuantiles, rosa) los
 * produce tools/empaquetar_laboratorio.js con la limpieza de analizar_boya.py.
 * ========================================================================== */
(function (G) {
  'use strict';
  const CH = (G.CH = G.CH || {});
  const lab = (CH.lab = CH.lab || {});
  const { h, num, pct } = lab;
  const B = () => CH.datosLab.boya;
  const R = () => CH.datosLab.resultados.boya_resumen;

  function tiempos() {
    const s = B().serie;
    const t0 = Date.parse(s.inicio_utc);
    return (i) => t0 + i * 3600000 * s.paso_h;
  }

  // ---------------------------------------------------------------- 1. estación y procedencia
  function vistaEstacion(cont) {
    const b = B(), r = R(), base = CH.config.porDefecto();
    cont.appendChild(lab.indicadores([
      { t: 'Estación', v: 'NDBC 42058', s: 'Caribe central, 210 NM al SSE de Kingston' },
      { t: 'Ubicación', v: `${num(r.ubicacion.lat_N, 3)}° N · ${num(r.ubicacion.lon_W, 3)}° O`, s: `Profundidad ${num(r.ubicacion.profundidad_m, 0)} m` },
      { t: 'Altura del anemómetro', v: num(r.ubicacion.altura_anemometro_m, 1) + ' m', s: 'Viento llevado a 10 m con (10/4,1)^0,11' },
      { t: 'Periodo analizado', v: '13/04/2023 – 31/12/2023', s: 'No es una climatología anual completa' },
      { t: 'Registros crudos', v: num(b.conteos.registros, 0).replace(',00', ''), s: 'Cada 10 min' },
      { t: 'Viento válido', v: String(b.conteos.viento), s: `${pct(b.conteos.viento / b.conteos.registros)} de los registros` },
      { t: 'Oleaje válido', v: String(b.conteos.hs), s: `${pct(b.conteos.hs / b.conteos.registros)} (la boya reporta oleaje cada hora)` },
      { t: 'Horas de la serie', v: String(b.conteos.horas), s: 'Promedios horarios UTC' },
    ]));
    cont.appendChild(h('div', { class: 'lab-registro' },
      h('header', null, lab.sello('medicion', 'Medición histórica'), h('h4', null, 'Procedencia y tratamiento de los datos')),
      h('dl', null,
        h('dt', null, 'Fuente'), h('dd', null, r.fuente),
        h('dt', null, 'Archivo'), h('dd', { html: `<code>${b.archivo}</code> · SHA-256 <code title="${b.sha256}">${b.sha256.slice(0, 16)}…</code> (sin modificar)` }),
        h('dt', null, 'Primer y último registro'), h('dd', null, `${b.primer_registro_utc.replace('T', ' ').slice(0, 16)} UTC → ${b.ultimo_registro_utc.replace('T', ' ').slice(0, 16)} UTC`),
        h('dt', null, 'Limpieza'), h('dd', null, b.criterio_limpieza),
        h('dt', null, 'Agregación'), h('dd', null, b.agregacion),
        h('dt', null, 'Ajustes'), h('dd', { html: 'Weibull del viento a 10 m y lognormal de H_s por <b>máxima verosimilitud</b> con <code>scipy.stats</code> en <code>tools/analizar_boya.py</code>. Esta vista transcribe esos parámetros; no los vuelve a estimar.' }),
        h('dt', null, 'Convención de dirección'), h('dd', { html: 'NDBC reporta la dirección <b>de procedencia</b> (desde dónde sopla). El parámetro <code>viento_dir_det</code> = 270° del modelo usa la convención naval <b>hacia dónde sopla</b>: 270° hacia equivale a 90° desde.' }))));

    const filas = [
      { variable: 'Viento medio a 10 m', medicion: `Media ${num(r.viento.media_10m_ms, 2)} m/s · mediana ${num(r.viento.mediana_10m_ms, 2)} m/s · DE ${num(r.viento.de_10m_ms, 2)} m/s`, ajuste: `Weibull k = ${num(r.viento.weibull_mle_10m.k, 3)}, c = ${num(r.viento.weibull_mle_10m.c_ms, 3)} m/s`, escenario: `Weibull k_w = ${base.viento_k}, c_w = ${base.viento_c} m/s; determinístico W̄ = ${num(base.viento_det, 1)} m/s`, procedencia: 'C', nota: `${num(r.viento.pct_en_0_15_ms, 2)} % de la serie en 0–15 m/s` },
      { variable: 'Dirección media del viento', medicion: `Desde ${num(r.viento.direccion_media_desde_deg, 1)}° · hacia ${num(r.viento.direccion_media_hacia_deg, 1)}° (media circular)`, ajuste: '—', escenario: `Hacia ${base.viento_dir_det}° (desde 90°) en determinístico; U(0°, 360°) en estocástico`, procedencia: 'C', nota: 'Alisios del este; diferencia de 11,2° con el modo determinístico' },
      { variable: 'Ráfaga sobre la media (10 m)', medicion: `Media ${num(r.viento.rafaga_sobre_media_10m_ms, 2)} m/s · DE ${num(r.viento.rafaga_sobre_de_10m_ms, 2)} m/s`, ajuste: '—', escenario: `Proceso OU σ_g = ${base.sigma_rafaga} m/s, τ_g = ${base.tau_rafaga} s`, procedencia: 'C', nota: 'Mismo orden de magnitud; parámetro de modelado' },
      { variable: 'Altura significativa H_s', medicion: `Media ${num(r.oleaje.media_m, 2)} m · mediana ${num(r.oleaje.mediana_empirica_m, 2)} m · P5–P95 ${num(r.oleaje.p05_m, 2)}–${num(r.oleaje.p95_m, 2)} m`, ajuste: `Lognormal mediana ${num(r.oleaje.lognormal_mle.mediana_m, 3)} m, σ_ln = ${num(r.oleaje.lognormal_mle.sigma_ln, 3)}`, escenario: `Lognormal m = ${base.Hs_mediana} m, σ_ln = ${base.Hs_sigma_ln}`, procedencia: 'C', nota: `${num(r.oleaje.pct_en_WMO_3_4_0_5_a_2_5m, 1)} % en estado de mar WMO 3–4` },
      { variable: 'Periodo de ola', medicion: `APD ${num(r.oleaje.apd_media_s, 2)} s · DPD ${num(r.oleaje.dpd_media_s, 2)} s`, ajuste: '—', escenario: `T_p = ${base.T_ola} s`, procedencia: 'C', nota: 'Entre el periodo medio y el dominante' },
      { variable: 'Exponente de cizalladura', medicion: '—', ajuste: '—', escenario: `α_w = ${base.alfa_cizalla}`, procedencia: 'C', nota: 'Hsu et al. (1994): 0,11 ± 0,03 sobre el mar' },
    ];
    const zt = h('div');
    cont.appendChild(lab.seccion('Comparación de procedencia',
      'Los parámetros del escenario <b>no son mediciones directas de NOAA</b>: son parámetros de modelado contrastados con la serie histórica. ' + ['medicion:Medición o estadística empírica', 'ajuste:Ajuste MLE', 'escenario:Parámetro de escenario'].map((x) => lab.sello(x.split(':')[0], x.split(':')[1]).outerHTML).join(' '), zt));
    lab.tablaInteractiva(zt, {
      nombre: 'procedencia_ambiental', porPagina: 10,
      columnas: [{ k: 'variable', t: 'Variable' }, { k: 'medicion', t: 'Estadística empírica NDBC 42058', fmt: (v) => celda('medicion', v) }, { k: 'ajuste', t: 'Ajuste MLE', fmt: (v) => celda('ajuste', v) }, { k: 'escenario', t: 'Parámetro de escenario', fmt: (v) => celda('escenario', v) }, { k: 'nota', t: 'Compatibilidad' }],
      filas,
    });
  }
  function celda(tipo, v) {
    if (v === '—') return '—';
    return h('span', { class: 'lab-dato ' + tipo }, v);
  }

  // ---------------------------------------------------------------- 2. series temporales
  function vistaSeries(cont) {
    const s = B().serie, T = tiempos(), base = CH.config.porDefecto();
    cont.appendChild(lab.seccion('Series temporales horarias', 'Promedios horarios de los registros válidos. Los huecos corresponden a horas sin datos válidos y no se interpolan. ' + lab.sello('medicion', 'Medición histórica').outerHTML));
    const rejilla = h('div', { class: 'lab-rejilla' });
    cont.appendChild(rejilla);
    const def = [
      ['viento10', 'Rapidez del viento a 10 m', 'Viento [m/s]', lab.g.C.azul, { y: base.viento_det, e: 'Escenario W̄ = 7,1 m/s' }, 'Los alisios son persistentes: la rapidez está entre 5 y 12 m/s en el 77 % de las horas y supera 14 m/s solo en el 0,1 %. Octubre muestra un periodo prolongado de calma.'],
      ['hs', 'Altura significativa de ola', 'H_s [m]', lab.g.C.aqua, { y: base.Hs_mediana, e: 'Escenario m = 1,25 m' }, 'El oleaje sigue al viento. Los valores más altos aparecen en junio–julio y noviembre–diciembre, con viento fuerte sostenido; octubre es el mes más tranquilo.'],
      ['dpd', 'Periodo dominante de ola', 'DPD [s]', lab.g.C.violeta, { y: base.T_ola, e: 'Escenario T_p = 6 s' }, 'El periodo dominante está entre 5 y 8 s en el 70 % de las horas: predomina el mar de viento local. Los periodos largos de mar de fondo son poco frecuentes.'],
    ];
    for (const [k, tit, yt, color, ref, lectura] of def) {
      rejilla.appendChild(lab.tarjeta({
        titulo: tit, subtitulo: 'Serie horaria · 13/04/2023 a 31/12/2023', nombre: 'serie_' + k, ancho: 'doble', fuente: 'datos/42058h2023.txt.gz (NOAA NDBC)', n: `${s[k].filter((v) => v !== null).length} horas con dato`,
        interpretacion: lectura,
        dibujar: (c) => lab.g.plano(c, { alto: 260, x: { tipo: 'fecha', titulo: 'Fecha (UTC)' }, y: { titulo: yt, cero: true, decTip: 2 }, capas: [
          { tipo: 'linea', nombre: tit, color, grosor: 1.2, puntos: s[k].map((v, i) => [T(i), v]) },
          { tipo: 'refY', y: ref.y, etiqueta: ref.e, color: lab.g.C.ambar, nombre: ref.e },
        ] }),
        datos: () => s[k].map((v, i) => ({ hora_utc: new Date(T(i)).toISOString(), valor: v })),
      }));
    }
  }

  // ---------------------------------------------------------------- 3. distribuciones
  function densidad(hist) {
    return hist.conteos.map((c, i) => [hist.desde + i * hist.ancho, hist.desde + (i + 1) * hist.ancho, c / (hist.n * hist.ancho)]);
  }
  function ecdf(perc) { return perc.map((v, k) => [v, k / 100]); }
  function vistaDistribuciones(cont) {
    const b = B(), r = R(), base = CH.config.porDefecto(), d = lab.g.dist, C = lab.g.C;
    const corr = CH.datosLab.resultados.corridas;
    cont.appendChild(lab.seccion('Distribuciones empíricas y modelos', 'Histogramas normalizados como densidad, funciones de distribución acumulada empíricas y curvas de los modelos. ' + lab.sello('medicion', 'Histórico').outerHTML + ' ' + lab.sello('ajuste', 'Ajuste MLE').outerHTML + ' ' + lab.sello('escenario', 'Escenario').outerHTML));
    const rejilla = h('div', { class: 'lab-rejilla' });
    cont.appendChild(rejilla);
    const kW = r.viento.weibull_mle_10m.k, cW = r.viento.weibull_mle_10m.c_ms;
    const mH = r.oleaje.lognormal_mle.mediana_m, sH = r.oleaje.lognormal_mle.sigma_ln;
    rejilla.appendChild(lab.tarjeta({
      titulo: 'Histograma del viento a 10 m', subtitulo: 'Clases de 0,5 m/s · densidad', nombre: 'hist_viento', fuente: 'NDBC 42058 · ajuste de tools/analizar_boya.py', n: `${b.conteos.viento} registros`,
      interpretacion: `El ajuste MLE (k = ${num(kW, 2)}) sigue bien la forma empírica. El escenario Weibull(2; 8) es más disperso: genera más calmas y más vientos fuertes que la boya, una elección conservadora para estudiar el efecto del viento.`,
      dibujar: (c) => lab.g.plano(c, { x: { titulo: 'Rapidez a 10 m [m/s]', min: 0, max: 20 }, y: { titulo: 'Densidad [s/m]', cero: true }, capas: [
        { tipo: 'barras', nombre: 'Histórico NDBC 42058', color: C.azul, puntos: densidad(b.histogramas.viento10), fmtY: (v) => num(v, 4) },
        { tipo: 'linea', nombre: `Weibull MLE (k = ${num(kW, 2)}, c = ${num(cW, 2)})`, color: C.verde, puntos: lab.g.muestrear((x) => d.weibullPdf(x, kW, cW), 0, 20, 200) },
        { tipo: 'linea', nombre: 'Escenario Weibull (2; 8)', color: C.ambar, guiones: '6 4', puntos: lab.g.muestrear((x) => d.weibullPdf(x, base.viento_k, base.viento_c), 0, 20, 200) },
      ] }),
      datos: () => b.histogramas.viento10.conteos.map((n, i) => ({ desde_ms: b.histogramas.viento10.desde + i * 0.5, hasta_ms: b.histogramas.viento10.desde + (i + 1) * 0.5, registros: n })),
    }));
    rejilla.appendChild(lab.tarjeta({
      titulo: 'Histograma de la altura significativa', subtitulo: 'Clases de 0,1 m · densidad', nombre: 'hist_hs', fuente: 'NDBC 42058 · ajuste de tools/analizar_boya.py', n: `${b.conteos.hs} registros`,
      interpretacion: `La boya tiene una mediana mayor (${num(r.oleaje.mediana_empirica_m, 2)} m) que el escenario (1,25 m). El escenario representa el umbral de mar WMO 3 y es algo más benigno que el Caribe central en este periodo.`,
      dibujar: (c) => lab.g.plano(c, { x: { titulo: 'H_s [m]', min: 0, max: 4.5 }, y: { titulo: 'Densidad [1/m]', cero: true }, capas: [
        { tipo: 'barras', nombre: 'Histórico NDBC 42058', color: C.aqua, puntos: densidad(b.histogramas.hs), fmtY: (v) => num(v, 3) },
        { tipo: 'linea', nombre: `Lognormal MLE (m = ${num(mH, 2)}, σ = ${num(sH, 2)})`, color: C.verde, puntos: lab.g.muestrear((x) => d.lognormPdf(x, mH, sH), 0.01, 4.5, 220) },
        { tipo: 'linea', nombre: 'Escenario lognormal (1,25; 0,35)', color: C.ambar, guiones: '6 4', puntos: lab.g.muestrear((x) => d.lognormPdf(x, base.Hs_mediana, base.Hs_sigma_ln), 0.01, 4.5, 220) },
      ] }),
    }));
    rejilla.appendChild(lab.tarjeta({
      titulo: 'Distribución acumulada del viento', subtitulo: 'Empírica (percentiles 0–100) frente a los modelos', nombre: 'ecdf_viento', fuente: 'NDBC 42058', n: `${b.conteos.viento} registros`,
      interpretacion: probabilidades(b.percentiles.viento10, [10, 14], 'm/s', (x) => 1 - d.weibullCdf(x, base.viento_k, base.viento_c), 'W'),
      dibujar: (c) => lab.g.plano(c, { x: { titulo: 'Rapidez a 10 m [m/s]', min: 0, max: 20 }, y: { titulo: 'F(w) = P(W ≤ w)', min: 0, max: 1, fmtTip: (v) => pct(v) }, capas: [
        { tipo: 'linea', nombre: 'Empírica NDBC 42058', color: C.azul, grosor: 2.4, puntos: ecdf(b.percentiles.viento10) },
        { tipo: 'linea', nombre: 'Weibull MLE', color: C.verde, puntos: lab.g.muestrear((x) => d.weibullCdf(x, kW, cW), 0, 20, 200) },
        { tipo: 'linea', nombre: 'Escenario', color: C.ambar, guiones: '6 4', puntos: lab.g.muestrear((x) => d.weibullCdf(x, base.viento_k, base.viento_c), 0, 20, 200) },
      ] }),
      datos: () => b.percentiles.viento10.map((v, k) => ({ percentil: k, viento_ms: v })),
    }));
    rejilla.appendChild(lab.tarjeta({
      titulo: 'Distribución acumulada de H_s', subtitulo: 'Empírica (percentiles 0–100) frente a los modelos', nombre: 'ecdf_hs', fuente: 'NDBC 42058', n: `${b.conteos.hs} registros`,
      interpretacion: probabilidades(b.percentiles.hs, [2, 2.5], 'm', (x) => 1 - d.lognormCdf(x, base.Hs_mediana, base.Hs_sigma_ln), 'H_s'),
      dibujar: (c) => lab.g.plano(c, { x: { titulo: 'H_s [m]', min: 0, max: 4.5 }, y: { titulo: 'F(h) = P(H_s ≤ h)', min: 0, max: 1, fmtTip: (v) => pct(v) }, capas: [
        { tipo: 'linea', nombre: 'Empírica NDBC 42058', color: C.aqua, grosor: 2.4, puntos: ecdf(b.percentiles.hs) },
        { tipo: 'linea', nombre: 'Lognormal MLE', color: C.verde, puntos: lab.g.muestrear((x) => d.lognormCdf(x, mH, sH), 0.01, 4.5, 220) },
        { tipo: 'linea', nombre: 'Escenario', color: C.ambar, guiones: '6 4', puntos: lab.g.muestrear((x) => d.lognormCdf(x, base.Hs_mediana, base.Hs_sigma_ln), 0.01, 4.5, 220) },
      ] }),
      datos: () => b.percentiles.hs.map((v, k) => ({ percentil: k, hs_m: v })),
    }));
    // Muestras que el motor generó en el Monte Carlo oficial
    const hsSim = corr['10'].hs, wSim = corr['10'].viento;
    const histo = (xs, a, w, hasta) => { const n = Math.ceil((hasta - a) / w), c = new Array(n).fill(0); for (const x of xs) { const i = Math.floor((x - a) / w); if (i >= 0 && i < n) c[i]++; } return { desde: a, ancho: w, conteos: c, n: xs.length }; };
    rejilla.appendChild(lab.tarjeta({
      titulo: 'H_s muestreada por el motor', subtitulo: 'Valores de las 1000 corridas oficiales con N_a = 10', nombre: 'hs_muestreada', fuente: 'resultados/montecarlo_corridas.csv · columna Hs', n: '1000 corridas',
      interpretacion: 'Comprueba el generador: las muestras del Monte Carlo oficial siguen la lognormal del escenario, no la distribución de la boya.',
      dibujar: (c) => lab.g.plano(c, { x: { titulo: 'H_s [m]', min: 0, max: 4.5 }, y: { titulo: 'Densidad [1/m]', cero: true }, capas: [
        { tipo: 'barras', nombre: 'Muestras del motor', color: C.violeta, puntos: densidad(histo(hsSim, 0, 0.1, 4.5)), fmtY: (v) => num(v, 3) },
        { tipo: 'linea', nombre: 'Escenario lognormal (1,25; 0,35)', color: C.ambar, guiones: '6 4', puntos: lab.g.muestrear((x) => d.lognormPdf(x, base.Hs_mediana, base.Hs_sigma_ln), 0.01, 4.5, 220) },
      ] }),
    }));
    rejilla.appendChild(lab.tarjeta({
      titulo: 'Viento muestreado por el motor', subtitulo: 'Valores de las 1000 corridas oficiales con N_a = 10', nombre: 'viento_muestreado', fuente: 'resultados/montecarlo_corridas.csv · columna viento', n: '1000 corridas',
      interpretacion: 'Las muestras siguen la Weibull(2; 8) del escenario. El motor no usa la serie de la boya: la serie solo sirve para contrastar el escenario.',
      dibujar: (c) => lab.g.plano(c, { x: { titulo: 'Viento a 10 m [m/s]', min: 0, max: 25 }, y: { titulo: 'Densidad [s/m]', cero: true }, capas: [
        { tipo: 'barras', nombre: 'Muestras del motor', color: C.violeta, puntos: densidad(histo(wSim, 0, 1, 25)), fmtY: (v) => num(v, 3) },
        { tipo: 'linea', nombre: 'Escenario Weibull (2; 8)', color: C.ambar, guiones: '6 4', puntos: lab.g.muestrear((x) => d.weibullPdf(x, base.viento_k, base.viento_c), 0, 25, 200) },
      ] }),
    }));
  }
  /** Probabilidad de excedencia empírica interpolada desde los percentiles. */
  function excedencia(perc, x) {
    if (x <= perc[0]) return 1;
    if (x >= perc[100]) return 0;
    for (let k = 0; k < 100; k++) if (x >= perc[k] && x <= perc[k + 1]) { const f = perc[k + 1] === perc[k] ? 0 : (x - perc[k]) / (perc[k + 1] - perc[k]); return 1 - (k + f) / 100; }
    return 0;
  }
  function probabilidades(perc, umbrales, u, modelo, simb) {
    return umbrales.map((x) => `P(${simb} > ${num(x, 1)} ${u}) = ${pct(excedencia(perc, x))} en la boya frente a ${pct(modelo(x))} en el escenario`).join('. ') + '. La probabilidad empírica se interpola entre percentiles.';
  }

  // ---------------------------------------------------------------- 4. rosa de los vientos
  function vistaRosa(cont) {
    const b = B(), r = R(), C = lab.g.C;
    const etiquetas = b.rosa.clases_ms.map((c, i, a) => (i < a.length - 1 ? `${c}–${a[i + 1]} m/s` : `≥ ${c} m/s`));
    cont.appendChild(lab.seccion('Rosa de los vientos', 'Frecuencia de la dirección <b>de procedencia</b> (convención meteorológica de NDBC) en 16 sectores, apilada por rapidez a 10 m. El área de cada sector es proporcional a su frecuencia. ' + lab.sello('medicion', 'Medición histórica').outerHTML));
    cont.appendChild(lab.tarjeta({
      titulo: 'Rosa de los vientos de la estación 42058', subtitulo: 'Dirección desde la que sopla · 13/04/2023 a 31/12/2023', nombre: 'rosa_vientos', ancho: 'doble', fuente: 'datos/42058h2023.txt.gz · WDIR y WSPD', n: `${b.rosa.n} registros con dirección y rapidez válidas`,
      interpretacion: `Los alisios dominan: los sectores ENE, E y ESE concentran ${pct((b.rosa.conteos[3].reduce((a, c) => a + c, 0) + b.rosa.conteos[4].reduce((a, c) => a + c, 0) + b.rosa.conteos[5].reduce((a, c) => a + c, 0)) / b.rosa.n)} de los registros. El viento nominal del modo determinístico sopla hacia 270°, es decir desde 90° (E), a ${num(Math.abs(90 - r.viento.direccion_media_desde_deg), 1)}° de la media circular de la boya.`,
      dibujar: (c) => lab.g.rosa(c, {
        conteos: b.rosa.conteos, total: b.rosa.n, etiquetasClases: etiquetas, colores: ['#3d6b8a', C.azul, C.aqua, C.ambar, C.rojo],
        marcas: [{ grados: r.viento.direccion_media_desde_deg, color: C.tinta, etiqueta: `Media NDBC: desde ${num(r.viento.direccion_media_desde_deg, 1)}°` }, { grados: 90, color: C.verde, etiqueta: 'Modelo det.: desde 90°' }],
      }),
      datos: () => b.rosa.conteos.map((s, i) => Object.assign({ sector_desde_grados: i * 22.5 }, Object.fromEntries(s.map((n, k) => [etiquetas[k], n])))),
    }));
  }

  // ---------------------------------------------------------------- 5. variabilidad mensual
  function vistaMensual(cont) {
    const b = B(), C = lab.g.C;
    const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const cats = b.mensual.map((m) => meses[Number(m.mes.slice(5)) - 1] + ' ' + m.mes.slice(2, 4));
    cont.appendChild(lab.seccion('Variabilidad mensual', 'Diagramas de caja por mes: caja = Q1–Q3, línea = mediana, rombo = media, bigotes hasta 1,5 IQR. Abril empieza el día 13. ' + lab.sello('medicion', 'Estadística empírica').outerHTML));
    const rejilla = h('div', { class: 'lab-rejilla' });
    cont.appendChild(rejilla);
    rejilla.appendChild(lab.tarjeta({
      titulo: 'Viento a 10 m por mes', subtitulo: 'Diagramas de caja', nombre: 'boxplot_viento_mensual', ancho: 'doble', fuente: 'NDBC 42058 · registros de 10 min', n: b.mensual.map((m) => m.viento10.n).join(' · '),
      interpretacion: 'Julio es el mes más ventoso (mediana 11,1 m/s) y el más estable (rango intercuartílico de 1,7 m/s). Octubre es el más calmado (mediana 5,2 m/s).',
      dibujar: (c) => lab.g.plano(c, { x: { tipo: 'cat', categorias: cats }, y: { titulo: 'Viento [m/s]', cero: true, decTip: 2 }, capas: [
        { tipo: 'cajas', cajas: b.mensual.map((m, i) => ({ x: i, etiqueta: cats[i], color: C.azul, s: m.viento10 })) },
        { tipo: 'refY', y: CH.config.porDefecto().viento_det, etiqueta: 'W̄ escenario', color: C.ambar },
      ] }),
      datos: () => b.mensual.map((m) => Object.assign({ mes: m.mes }, m.viento10)),
    }));
    rejilla.appendChild(lab.tarjeta({
      titulo: 'Altura significativa por mes', subtitulo: 'Diagramas de caja', nombre: 'boxplot_hs_mensual', ancho: 'doble', fuente: 'NDBC 42058 · registros horarios', n: b.mensual.map((m) => (m.hs ? m.hs.n : 0)).join(' · '),
      interpretacion: 'El oleaje acompaña al viento: los meses con viento fuerte tienen las cajas más altas. La mediana del escenario (1,25 m) queda por debajo de la mediana de todos los meses excepto octubre (0,84 m).',
      dibujar: (c) => lab.g.plano(c, { x: { tipo: 'cat', categorias: cats }, y: { titulo: 'H_s [m]', cero: true, decTip: 2 }, capas: [
        { tipo: 'cajas', cajas: b.mensual.filter((m) => m.hs).map((m) => ({ x: b.mensual.indexOf(m), etiqueta: cats[b.mensual.indexOf(m)], color: C.aqua, s: m.hs })) },
        { tipo: 'refY', y: CH.config.porDefecto().Hs_mediana, etiqueta: 'm escenario', color: C.ambar },
      ] }),
      datos: () => b.mensual.map((m) => Object.assign({ mes: m.mes }, m.hs)),
    }));
  }

  function vistaEscenarios(cont) {
    cont.appendChild(lab.seccion('Efecto en la simulación', 'Experimento auxiliar con N = 300 por nivel: mismo motor y mismas semillas, cambiando solo los parámetros ambientales por los del ajuste a la boya.'));
    cont.appendChild(lab.tarjetaComparacionBoya());
  }

  lab.vistas = lab.vistas || {};
  lab.vistas.ambiente = {
    titulo: 'Ambiente',
    descripcion: 'Serie histórica NOAA NDBC 42058 y contraste con los parámetros de escenario.',
    montar(cont) {
      lab.pestanas(cont, [
        { id: 'estacion', titulo: 'Estación y procedencia', render: vistaEstacion },
        { id: 'series', titulo: 'Series temporales', render: vistaSeries },
        { id: 'distribuciones', titulo: 'Distribuciones', render: vistaDistribuciones },
        { id: 'rosa', titulo: 'Rosa de los vientos', render: vistaRosa },
        { id: 'mensual', titulo: 'Variabilidad mensual', render: vistaMensual },
        { id: 'escenarios', titulo: 'Efecto en la simulación', render: vistaEscenarios },
      ], 'ambiente');
    },
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
