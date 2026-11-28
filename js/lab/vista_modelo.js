/* ==========================================================================
 * lab/vista_modelo.js — Vista «Modelo matemático»
 * --------------------------------------------------------------------------
 * Biblioteca científica: matriz integral de variables, ecuaciones con su
 * ubicación en el código, visualizaciones didácticas (con controles propios
 * que NO tocan la configuración activa), máquina de estados y fuentes.
 * Las fórmulas se evalúan con las funciones del motor (CH.fisica) cuando
 * existen; las densidades de probabilidad se trazan solo como referencia.
 * ========================================================================== */
(function (G) {
  'use strict';
  const CH = (G.CH = G.CH || {});
  const lab = (CH.lab = CH.lab || {});
  const { h, num, pct } = lab;

  // ---------------------------------------------------------------- variables
  // Tabla 2 del documento de referencia (38 variables) con su clasificación.
  const DOC = [
    ['Vector posición amenaza', 'r_a = (x,y,z)', 'Coordenadas ENU respecto al origen', 'Cinemática', 'm', '[−80000, 80000] × [0, 20000]', 'Calculada', 'Variable de estado', 'Integración r_{k+1} = r_k + Φ_r(Δt) (RK4 o Euler)', 'js/fisica.js · F.rk4 / F.euler (s[0..2])'],
    ['Vector velocidad amenaza', 'v_a = (v_x,v_y,v_z)', 'Velocidad respecto al marco inercial', 'Cinemática', 'm/s', '[0, 1200]', 'Calculada', 'Variable de estado', 'Integración v_{k+1} = v_k + Φ_v(Δt) en derivBalistica/derivRasante', 'js/fisica.js · s[3..5]'],
    ['Vector aceleración', 'a = (a_x,a_y,a_z)', 'Aceleración neta (gravedad + arrastre + control)', 'Cinemática', 'm/s²', '[−200, 200]', 'Calculada', 'Variable derivada', 'Evaluada en cada subpaso RK4 o paso Euler', 'js/fisica.js · derivBalistica / derivRasante'],
    ['Tiempo simulado', 't', 'Reloj maestro de la simulación', 'Cinemática', 's', '[0, t_max]', 'Calculada', 'Variable independiente', 't_{k+1} = t_k + Δt; t_max = 400 s', 'js/motor.js · sim.t'],
    ['Paso de integración', 'Δt', 'Discretización temporal del motor', 'Cinemática', 's', '[0,002; 0,1] (0,02)', 'Determinística', 'Parámetro numérico', 'Constante por corrida (P.dt)', 'js/config.js · dt'],
    ['Posición del buque', 'p_b(t)', 'Posición horizontal del buque defensor', 'Cinemática', 'm', 'v_b·t', 'Calculada', 'Variable dinámica', 'p_b(t) = (v_b sin ψ_b t, v_b cos ψ_b t)', 'js/motor.js · posBuque()'],
    ['Gravedad', 'g', 'Aceleración gravitacional estándar', 'Física', 'm/s²', '9,80665', 'Determinística', 'Constante física', 'Constante P.g; actúa como −g en el eje z', 'js/config.js · g'],
    ['Densidad del aire', 'ρ(z)', 'Densidad atmosférica exponencial', 'Física', 'kg/m³', 'ρ₀ = 1,225; H = 8434 m', 'Calculada', 'Variable derivada', 'ρ(z) = ρ₀ exp(−max(z,0)/H)', 'js/fisica.js · F.densidad'],
    ['Masa del proyectil', 'm_b / m_r', 'Masa de amenaza balística / rasante', 'Física', 'kg', '50 / 120', 'Determinística', 'Parámetro configurable', 'Constante por perfil (P.m_bal, P.m_ras)', 'js/config.js · m_bal, m_ras'],
    ['Área frontal', 'A_b / A_r', 'Área transversal de referencia', 'Física', 'm²', 'π d² / 4 (d = 0,12 / 0,25 m)', 'Calculada', 'Variable derivada', 'A = π d² / 4 usado en F.kArrastre', 'js/fisica.js · F.kArrastre'],
    ['Coeficiente de arrastre', 'C_D,b / C_D,r', 'Coeficiente aerodinámico cuadrático', 'Física', '—', '0,40 / 0,35', 'Determinística', 'Parámetro configurable', 'F_d = ½ ρ(z) C_D A |v_rel| v_rel', 'js/config.js · Cd_bal, Cd_ras'],
    ['Constante balística', 'k_d', 'Parámetro específico de arrastre', 'Física', 'm²/kg', 'C_D A / (2m)', 'Calculada', 'Variable derivada', 'F.kArrastre(Cd, d, m) al inicio', 'js/fisica.js · F.kArrastre'],
    ['Alcance de referencia', 'R_ref', 'Alcance nominal para blanco σ = 1 m²', 'Radar', 'm', '80000 (R_inst = 100000)', 'Determinística', 'Parámetro configurable', 'R_max = min(R_inst, R_ref · σ^{1/4})', 'js/motor.js · Rmax'],
    ['Horizonte radar', 'd_hor', 'Alcance geométrico por curvatura + refracción', 'Radar', 'm', 'R_T = 6371 km, k = 4/3, h_r = 25 m', 'Calculada', 'Variable derivada', '√(2k R_T h_r(t)) + √(2k R_T z)', 'js/fisica.js · F.horizonte'],
    ['Periodo de barrido', 'T_s', 'Tiempo por revolución de 360° de la antena', 'Radar', 's', '[0,25; 5] (1,0)', 'Determinística', 'Parámetro configurable', 'θ_haz(t) = 360° · frac(t / T_s)', 'js/config.js · T_barrido'],
    ['Capacidad de tracks', 'C_trk', 'Máximo de trazas simultáneas (reales + falsas)', 'Radar', 'tracks', '[1, 100] (20)', 'Determinística', 'Parámetro configurable', 'Rechaza nuevo track si capacidadUsada ≥ C_trk', 'js/config.js · C_track'],
    ['Prob. detección efectiva', 'P_d(z)', 'Probabilidad de detección por barrido', 'Radar', '—', '[0, 1] (P_d0 = 0,90)', 'Calculada', 'Variable derivada', 'P_d0 (1 − c_clutter exp(−z / h_c))', 'js/motor.js · pd'],
    ['Estado del track α–β', 'x̂, v̂', 'Posición y velocidad filtradas del blanco', 'Radar', 'm, m/s', 'α = 0,5; β = 0,1', 'Calculada', 'Variable de estado', 'Predicción con −g (bal.) y corrección por residuo', 'js/motor.js · tracks'],
    ['Confirmación / pérdida', 'n_conf, n_perd', 'Detecciones para evaluar / fallos para perder', 'Radar', 'barridos', '3 / 4', 'Determinística', 'Parámetro configurable', 'RAS→EVA si hits ≥ n_conf; →ND si fallos ≥ n_perd', 'js/config.js · n_conf, n_perdida'],
    ['Latencia de fuego', 'τ_fc', 'Retardo entre asignación y lanzamiento', 'Control de fuego', 's', '[0, 10] (2,0)', 'Determinística', 'Parámetro configurable', 't_lanz = t_asig + τ_fc en cola de pendientes', 'js/config.js · tau_fc'],
    ['Tiempo al impacto', 'TTI', 'Tiempo estimado hasta impacto o CPA', 'Control de fuego', 's', '[0, 600]', 'Calculada', 'Variable derivada', 'TTI = t_imp − t desde la trayectoria predicha', 'js/motor.js · pred.tImp'],
    ['Umbral mínimo TTI', 'TTI_min', 'Margen mínimo para autorizar enganche', 'Control de fuego', 's', '[0, 30] (6,0)', 'Determinística', 'Parámetro configurable', 'Descarta amenaza si TTI < TTI_min', 'js/config.js · TTI_min'],
    ['Canales e inventario', 'C_can, N_int', 'Interceptores en vuelo / inventario total', 'Control de fuego', '—', '6 / 20', 'Calculada', 'Variable de estado', 'Decrementa N_int al asignar; libera canal al terminar', 'js/motor.js · inventario, canalesOcupados()'],
    ['Radio defensa / letal', 'R_def, R_dañ', 'Umbral de evaluación / daño real al buque', 'Control de fuego', 'm', '300 / 150 (R_c = 40 m)', 'Determinística', 'Parámetro configurable', 'Letal predicha si miss ≤ R_def; daño si d ≤ R_dañ', 'js/config.js · R_eval, R_letal'],
    ['Velocidad interceptor', 'v_i', 'Rapidez constante de crucero del interceptor', 'Interceptor', 'm/s', '[100, 2000] (600)', 'Determinística', 'Parámetro configurable', '|v_int| = v_i rotado hacia el guiado hasta ω_i', 'js/config.js · v_int'],
    ['Alcance PIP máximo', 'R_PIP', 'Distancia máxima aceptada para el punto futuro', 'Interceptor', 'm', '[1000, 50000] (5000)', 'Determinística', 'Parámetro configurable', 'Acepta PIP si d_PIP ≤ R_PIP y t_L + d/v_i ≤ t_k', 'js/config.js · R_pip_max'],
    ['Radio de espoleta', 'r_cap', 'Distancia mínima de captura en el segmento Δt', 'Interceptor', 'm', '[1, 200] (20)', 'Determinística', 'Parámetro configurable', 'Captura si d_min(p_i0, p_i1, p_a0, p_a1) ≤ r_cap', 'js/config.js · r_captura'],
    ['Prob. éxito captura', 'p_ex', 'Hipótesis calibrada de captura (≠ P_k real > 90 %)', 'Interceptor', '—', '[0, 1] (0,70)', 'Estocástica*', 'Parámetro de distribución', 'Bernoulli(p_ex) en estoc.; p_ex ≥ 0,5 en determ.', 'js/motor.js · rng.bernoulli(P.p_exito)'],
    ['Rango/ruido buscador', 'R_sb, σ_sb', 'Distancia de guiado propio y ruido terminal', 'Interceptor', 'm', '2000 m / 2 m', 'Estocástica*', 'Parámetro de distribución', 'Usa posición real + N(0, σ_sb) si d ≤ R_sb', 'js/config.js · R_buscador, sigma_buscador'],
    ['Viento medio a 10 m', 'W_10', 'Escenario Weibull(k_w = 2, c_w = 8) contrastado con NDBC 42058', 'Ambiente', 'm/s', 'k_w = 2, c_w = 8 (escenario)', 'Estocástica*', 'Variable aleatoria', 'Fijo por corrida; W̄ = 7,1 m/s (media Weibull) en determ.', 'js/motor.js · vientoVel'],
    ['Ráfaga turbulenta', 'W_g(t)', 'Fluctuación horizontal de Ornstein–Uhlenbeck', 'Ambiente', 'm/s', 'σ_g = 1,5 m/s; τ_g = 10 s', 'Estocástica*', 'Proceso estocástico', 'W_g ← e W_g + σ_g √(1−e²) N(0,1); 0 en determ.', 'js/motor.js · rafaga'],
    ['Altura significativa ola', 'H_s', 'Escenario Lognormal(1,25; 0,35) contrastado con NDBC 42058', 'Ambiente', 'm', 'm = 1,25; σ_ln = 0,35 [0,05; 8]', 'Estocástica*', 'Variable aleatoria', 'Fija por corrida; arfada = 0,5 H_s sin(2πt/T_p + φ)', 'js/motor.js · Hs'],
    ['Tasa de falsas alarmas', 'λ_FA', 'Falsas alarmas de clutter por barrido', 'Ambiente', '1/barrido', 'λ₀(1 + H_s), λ₀ = 0,4', 'Estocástica*', 'Variable derivada', 'Poisson(λ_FA) por barrido; 0 en determ.', 'js/motor.js · lambdaFA'],
    ['Pérdida por clutter', 'c_clutter', 'Atenuación máxima de P_d a ras del mar', 'Ambiente', '—', 'min(c_max, k_c H_s)', 'Calculada', 'Variable derivada', 'c_max = 0,5, k_c = 0,15 m⁻¹; 0 en determ.', 'js/motor.js · cClutter'],
    ['Amenazas por oleada', 'N_a', 'Nivel de saturación del ataque', 'Monte Carlo', 'amenazas', '{5, 10, 20} (1–60)', 'Determinística', 'Factor experimental', 'Fijo por corrida; Δt_a = 3 s entre lanzamientos', 'js/config.js · N_a'],
    ['Semilla del generador', 'seed', 'Semilla entera de 32 bits para xoshiro128**', 'Monte Carlo', '—', '[0, 2³²−1]', 'Determinística', 'Parámetro numérico', 'La corrida i usa seed_base + i (números aleatorios comunes)', 'js/rng.js · semilla'],
    ['Supervivencia del buque', 'Ŝ', 'Proporción de corridas con impactos letales < n_hund', 'Monte Carlo', '—', '[0, 1]', 'Calculada', 'Indicador estadístico', 'k / N con IC de Wilson al 95 % (z = 1,96)', 'js/montecarlo.js · resumir()'],
    ['Tasa de neutralización', 'T_neu', 'Fracción de amenazas letales neutralizadas', 'Monte Carlo', '—', '[0, 1]', 'Calculada', 'Indicador estadístico', '∑ neutralizadas / ∑ (neutralizadas + imp. letales)', 'js/montecarlo.js · tasaNeutralizacion'],
  ];
  // Variables presentes en el código del motor que la Tabla 2 no enumera por separado.
  const CODIGO = [
    ['Estado de la amenaza (MEF)', 'e_a', 'Estado de la máquina de estados finita de cada amenaza', 'Máquina de estados', '—', '{ESP, ND, RAS, EVA, ENG, FAL, NEU, IMP}', 'Calculada', 'Variable de estado', 'Cambia solo mediante las reglas T1–T18 de CH.TRANSICIONES', 'js/motor.js · a.estado, _transicionar()'],
    ['Clasificación de la amenaza', 'clasif', 'Resultado de la evaluación: letal o inocua', 'Control de fuego', '—', '{letal, inocua}', 'Calculada', 'Variable de estado', 'Letal si miss ≤ R_def tras n_conf detecciones', 'js/motor.js · a.clasif'],
    ['Dirección del viento', 'ψ_w', 'Rumbo hacia el que sopla el viento medio', 'Ambiente', '°', '[0, 360)', 'Estocástica*', 'Variable aleatoria', 'U(0, 360) por corrida en estoc.; ψ_w = 270° en determ.', 'js/motor.js · vientoDir'],
    ['Arfada de la antena', 'h_r(t)', 'Altura instantánea de la antena por el oleaje', 'Radar', 'm', 'h_mástil ± H_s/2', 'Calculada', 'Variable dinámica', 'h_r(t) = h_mástil + 0,5 H_s sin(2πt/T_p + φ)', 'js/motor.js · arfada()'],
    ['Error angular de medida', 'σ_ang', 'Desviación angular efectiva con oleaje', 'Radar', '°', 'σ_θ (1 + k_θ H_s)', 'Calculada', 'Variable derivada', 'σ_ang = σ_θ (1 + k_θ H_s)', 'js/motor.js · sigmaAng'],
    ['Viento instantáneo', 'W(t)', 'Viento medio más ráfaga en el plano horizontal', 'Ambiente', 'm/s', 'W_10 + W_g(t)', 'Calculada', 'Variable dinámica', 'W = W̄ û(ψ_w) + W_g(t) en cada paso', 'js/motor.js · viento'],
    ['Intervalo de confianza', '[Ŝ_lo, Ŝ_hi]', 'Límites del IC de Wilson al 95 %', 'Monte Carlo', '—', '[0, 1]', 'Calculada', 'Indicador estadístico', 'Fórmula de Wilson con z = 1,959964', 'js/montecarlo.js · wilson()'],
    ['Impactos letales por corrida', 'n_L', 'Conteo de impactos con daño sobre el buque', 'Monte Carlo', 'impactos', '{0, 1, …, N_a}', 'Calculada', 'Variable de salida', 'Incrementa si d ≤ R_dañ (balística) o d ≤ R_c (rasante)', 'js/motor.js · est.impactosLetales'],
  ];

  // Clasificación de los 88 parámetros de configuración
  const CONSTANTES = new Set(['g', 'rho0', 'H_rho', 'R_e', 'k_ref']);
  const NUMERICOS = new Set(['modo', 'semilla', 'dt', 'integrador', 't_max', 'dt_pred']);
  const ESTOCASTICOS = new Set(['viento_c', 'viento_k', 'sigma_rafaga', 'tau_rafaga', 'Hs_mediana', 'Hs_sigma_ln', 'lambda_fa0', 'Pd0', 'sigma_r', 'sigma_ang', 'sigma_buscador', 'p_exito', 'sigma_punteria', 'sigma_v0', 'sigma_elev']);
  const CAT_C = new Set(['alfa_cizalla', 'viento_c', 'viento_k', 'viento_det', 'viento_dir_det', 'sigma_rafaga', 'tau_rafaga', 'Hs_mediana', 'Hs_sigma_ln', 'T_ola']);
  const CAT_B = new Set(['N_int']);
  const SUBSISTEMA = { 'Simulación': 'Simulación', 'Ambiente': 'Ambiente', 'Buque y radar': 'Radar', 'Control de fuego': 'Control de fuego', 'Interceptor (juego)': 'Interceptor', 'Amenaza balística': 'Ataque', 'Amenaza rasante': 'Ataque', 'Saturación': 'Ataque' };
  const PROCEDENCIA = {
    A: 'A · Dato físico o estadístico estándar',
    B: 'B · Dato técnico público (C-DOME / Tamir)',
    C: 'C · Ambiental empírico / contraste NOAA',
    D: 'D · Escenario, calibración o modelado',
    N: 'Numérico (control del experimento)',
  };
  function procedenciaParam(k) {
    if (CONSTANTES.has(k)) return 'A';
    if (CAT_B.has(k)) return 'B';
    if (CAT_C.has(k)) return 'C';
    if (NUMERICOS.has(k)) return 'N';
    return 'D';
  }
  function procedenciaDoc(nombre) {
    if (/Gravedad|Densidad del aire|Horizonte radar/.test(nombre)) return 'A';
    if (/Viento medio|Ráfaga|Altura significativa|Dirección del viento|Viento instantáneo/.test(nombre)) return 'C';
    if (/Canales e inventario/.test(nombre)) return 'B';
    if (/Tiempo simulado|Paso de integración|Semilla|Supervivencia|Tasa de neutralización|Intervalo de confianza|Impactos letales|Estado de la amenaza/.test(nombre)) return 'N';
    return 'D';
  }
  function valorActual(k) {
    const P = CH.paramsActivos;
    return P && P[k] !== undefined ? P[k] : null;
  }
  function filasVariables() {
    const s = CH.simActiva;
    const vivo = {
      'Tiempo simulado': s ? num(s.t, 2) + ' s' : '—',
      'Paso de integración': s ? num(s.P.dt, 3) + ' s' : '—',
      'Altura significativa ola': s ? num(s.Hs, 3) + ' m' : '—',
      'Viento medio a 10 m': s ? num(s.vientoVel, 2) + ' m/s' : '—',
      'Dirección del viento': s ? num(s.vientoDir, 1) + '°' : '—',
      'Tasa de falsas alarmas': s ? num(s.lambdaFA, 3) + ' /barrido' : '—',
      'Pérdida por clutter': s ? num(s.cClutter, 3) : '—',
      'Canales e inventario': s ? `${s.canalesOcupados()} / ${s.inventario}` : '—',
      'Amenazas por oleada': s ? String(s.P.N_a) : '—',
      'Semilla del generador': s ? String(s.P.semilla) : '—',
      'Error angular de medida': s ? num((s.sigmaAng * 180) / Math.PI, 3) + '°' : '—',
      'Impactos letales por corrida': s ? String(s.est.impactosLetales) : '—',
    };
    const filas = [];
    for (const d of DOC.concat(CODIGO)) {
      const p = procedenciaDoc(d[0]);
      filas.push({ origen: CODIGO.includes(d) ? 'Código del motor' : 'Tabla 2 del documento', nombre: d[0], simbolo: d[1], descripcion: d[2], subsistema: d[3], unidad: d[4], base: d[5], actual: vivo[d[0]] || '—', rango: d[5], naturaleza: d[6], clase: d[7], regla: d[8], procedencia: PROCEDENCIA[p], codigo: d[9] });
    }
    for (const p of CH.config.PARAMETROS) {
      const pr = procedenciaParam(p.k);
      const clase = CONSTANTES.has(p.k) ? 'Constante física' : NUMERICOS.has(p.k) ? 'Parámetro numérico' : ESTOCASTICOS.has(p.k) ? 'Parámetro de distribución' : 'Parámetro configurable';
      const actual = valorActual(p.k);
      filas.push({
        origen: 'Parámetro de configuración', nombre: p.n, simbolo: p.s, descripcion: p.n, subsistema: SUBSISTEMA[p.g] || p.g, unidad: p.u,
        base: p.t === 's' ? (p.op.find((o) => o[0] === p.v) || [, p.v])[1] : p.v, actual: actual === null ? '—' : p.t === 's' ? (p.op.find((o) => o[0] === actual) || [, actual])[1] : actual,
        rango: p.t === 's' ? p.op.map((o) => o[1]).join(' / ') : `[${p.min}; ${p.max}]`,
        naturaleza: ESTOCASTICOS.has(p.k) ? 'Estocástica (parámetro)' : 'Determinística', clase,
        regla: CONSTANTES.has(p.k) ? 'Constante durante toda la corrida' : 'Se lee de la configuración al crear la corrida; editable en Parámetros o config.json',
        procedencia: PROCEDENCIA[pr], codigo: 'js/config.js · ' + p.k,
      });
    }
    return filas;
  }

  function vistaVariables(cont) {
    const filas = filasVariables();
    const porClase = {};
    for (const f of filas) porClase[f.clase] = (porClase[f.clase] || 0) + 1;
    cont.append(lab.seccion('Matriz integral de variables',
      `Reúne las <b>38 variables</b> de la Tabla 2 del documento de referencia, <b>${CODIGO.length} variables adicionales</b> que existen en el código del motor y los <b>${CH.config.PARAMETROS.length} parámetros de configuración</b>. Un parámetro de configuración no es una variable independiente: casi todos son constantes de diseño que se leen al crear cada corrida. Los valores actuales salen de la corrida activa del Observatorio.`,
      lab.indicadores([
        { t: 'Filas totales', v: String(filas.length) },
        { t: 'Variables documentadas', v: String(DOC.length), s: 'Tabla 2 (D1)' },
        { t: 'Identificadas en el código', v: String(CODIGO.length) },
        { t: 'Parámetros de configuración', v: String(CH.config.PARAMETROS.length), s: 'config.js / config.json' },
      ].concat(Object.entries(porClase).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => ({ t: k, v: String(v) }))))));
    const zona = h('div', { class: 'lab-seccion' });
    cont.appendChild(zona);
    const tabla = lab.tablaInteractiva(zona, {
      nombre: 'matriz_variables', porPagina: 20, placeholder: 'Buscar por nombre, símbolo, regla o archivo…',
      filtros: ['clase', 'subsistema', 'naturaleza', 'procedencia', 'origen'], nombresFiltro: { origen: 'Origen' },
      columnas: [
        { k: 'nombre', t: 'Nombre', ancho: '15%' }, { k: 'simbolo', t: 'Símbolo' }, { k: 'subsistema', t: 'Subsistema' },
        { k: 'unidad', t: 'Unidad' }, { k: 'base', t: 'Valor base / rango nominal' }, { k: 'actual', t: 'Valor actual' },
        { k: 'naturaleza', t: 'Naturaleza' }, { k: 'clase', t: 'Clasificación' }, { k: 'regla', t: 'Regla de actualización', ancho: '18%' },
        { k: 'procedencia', t: 'Procedencia' }, { k: 'codigo', t: 'Código' },
      ],
      filas,
    });
    document.addEventListener('ch:nueva-simulacion', () => tabla.actualizar(filasVariables()));
    cont.appendChild(h('p', { class: 'lab-nota' }, '(*) Toma un valor nominal constante o cero en modo determinístico. La procedencia A–D sigue la Sección 8 del documento de referencia. Los parámetros que controlan el experimento (modo, semilla, Δt, integrador, t_max, Δt_p) se marcan como numéricos.'));
  }

  // ---------------------------------------------------------------- ecuaciones (MathML)
  const m = (s) => `<math display="block">${s}</math>`;
  const ECUACIONES = [
    { id: 'E1', grupo: 'Cinemática e integración', titulo: 'Sistema de ecuaciones de estado', mathml: m('<mfrac><mrow><mi>d</mi><mi mathvariant="bold">r</mi></mrow><mrow><mi>d</mi><mi>t</mi></mrow></mfrac><mo>=</mo><mi mathvariant="bold">v</mi><mo>,</mo><mspace width="1em"/><mfrac><mrow><mi>d</mi><mi mathvariant="bold">v</mi></mrow><mrow><mi>d</mi><mi>t</mi></mrow></mfrac><mo>=</mo><mi mathvariant="bold">a</mi><mo>(</mo><mi mathvariant="bold">r</mi><mo>,</mo><mi mathvariant="bold">v</mi><mo>,</mo><mi>t</mi><mo>)</mo>'),
      desc: 'Cada amenaza tiene el estado s = [x, y, z, v_x, v_y, v_z] en un marco local ENU (x este, y norte, z arriba).', simbolos: 'r posición [m] · v velocidad [m/s] · a aceleración [m/s²] · t tiempo [s]', supuestos: 'Masa puntual con 3 grados de libertad. Tierra localmente plana en la cinemática.', refs: '[4]', codigo: 'js/fisica.js · derivBalistica, derivRasante' },
    { id: 'E2', grupo: 'Cinemática e integración', titulo: 'Euler explícito (orden 1)', mathml: m('<msub><mi>s</mi><mrow><mi>k</mi><mo>+</mo><mn>1</mn></mrow></msub><mo>=</mo><msub><mi>s</mi><mi>k</mi></msub><mo>+</mo><mi>Δ</mi><mi>t</mi><mspace width="0.2em"/><mi>f</mi><mo>(</mo><msub><mi>s</mi><mi>k</mi></msub><mo>)</mo>'),
      desc: 'Avanza el estado con la derivada evaluada al inicio del paso. El error global es proporcional a Δt.', simbolos: 's_k estado en el paso k · f derivada del estado · Δt paso [s]', supuestos: 'Paso constante en toda la corrida.', refs: '[4]', codigo: 'js/fisica.js · F.euler' },
    { id: 'E3', grupo: 'Cinemática e integración', titulo: 'Runge–Kutta clásico de orden 4', mathml: m('<msub><mi>s</mi><mrow><mi>k</mi><mo>+</mo><mn>1</mn></mrow></msub><mo>=</mo><msub><mi>s</mi><mi>k</mi></msub><mo>+</mo><mfrac><mrow><mi>Δ</mi><mi>t</mi></mrow><mn>6</mn></mfrac><mo>(</mo><msub><mi>k</mi><mn>1</mn></msub><mo>+</mo><mn>2</mn><msub><mi>k</mi><mn>2</mn></msub><mo>+</mo><mn>2</mn><msub><mi>k</mi><mn>3</mn></msub><mo>+</mo><msub><mi>k</mi><mn>4</mn></msub><mo>)</mo>') + m('<msub><mi>k</mi><mn>1</mn></msub><mo>=</mo><mi>f</mi><mo>(</mo><msub><mi>s</mi><mi>k</mi></msub><mo>)</mo><mo>,</mo><mspace width="0.6em"/><msub><mi>k</mi><mn>2</mn></msub><mo>=</mo><mi>f</mi><mo>(</mo><msub><mi>s</mi><mi>k</mi></msub><mo>+</mo><mfrac><mrow><mi>Δ</mi><mi>t</mi></mrow><mn>2</mn></mfrac><msub><mi>k</mi><mn>1</mn></msub><mo>)</mo><mo>,</mo><mspace width="0.6em"/><msub><mi>k</mi><mn>3</mn></msub><mo>=</mo><mi>f</mi><mo>(</mo><msub><mi>s</mi><mi>k</mi></msub><mo>+</mo><mfrac><mrow><mi>Δ</mi><mi>t</mi></mrow><mn>2</mn></mfrac><msub><mi>k</mi><mn>2</mn></msub><mo>)</mo><mo>,</mo><mspace width="0.6em"/><msub><mi>k</mi><mn>4</mn></msub><mo>=</mo><mi>f</mi><mo>(</mo><msub><mi>s</mi><mi>k</mi></msub><mo>+</mo><mi>Δ</mi><mi>t</mi><mspace width="0.1em"/><msub><mi>k</mi><mn>3</mn></msub><mo>)</mo>'),
      desc: 'Método por defecto del motor con Δt = 0,02 s. Evalúa la derivada cuatro veces por paso y su error global es proporcional a Δt⁴.', simbolos: 'k₁…k₄ pendientes intermedias', supuestos: 'Paso constante.', refs: '[4]', codigo: 'js/fisica.js · F.rk4' },
    { id: 'E4', grupo: 'Atmósfera, viento y arrastre', titulo: 'Atmósfera exponencial', mathml: m('<mi>ρ</mi><mo>(</mo><mi>z</mi><mo>)</mo><mo>=</mo><msub><mi>ρ</mi><mn>0</mn></msub><mspace width="0.2em"/><mi>exp</mi><mo>(</mo><mo>−</mo><mfrac><mrow><mi>max</mi><mo>(</mo><mi>z</mi><mo>,</mo><mn>0</mn><mo>)</mo></mrow><mi>H</mi></mfrac><mo>)</mo>'),
      desc: 'Densidad del aire en función de la altura.', simbolos: 'ρ₀ = 1,225 kg/m³ · H = 8434 m · z altura [m]', supuestos: 'Atmósfera isotérmica.', refs: '[7]', codigo: 'js/fisica.js · F.densidad' },
    { id: 'E5', grupo: 'Atmósfera, viento y arrastre', titulo: 'Ley potencial del viento', mathml: m('<mi>W</mi><mo>(</mo><mi>z</mi><mo>)</mo><mo>=</mo><msub><mi>W</mi><mn>10</mn></msub><msup><mrow><mo>(</mo><mfrac><mrow><mi>min</mi><mo>(</mo><mi>max</mi><mo>(</mo><mi>z</mi><mo>,</mo><mn>10</mn><mo>)</mo><mo>,</mo><mn>10000</mn><mo>)</mo></mrow><mn>10</mn></mfrac><mo>)</mo></mrow><msub><mi>α</mi><mi>w</mi></msub></msup>'),
      desc: 'Escala el viento de referencia a 10 m hacia la altura del proyectil.', simbolos: 'W₁₀ viento a 10 m [m/s] · α_w = 0,11', supuestos: 'Estabilidad cercana a neutra sobre el mar. Tope de 10 km.', refs: '[11]', codigo: 'js/fisica.js · F.factorCizalla' },
    { id: 'E6', grupo: 'Atmósfera, viento y arrastre', titulo: 'Viento nominal determinístico', mathml: m('<mover><mi>W</mi><mo>¯</mo></mover><mo>=</mo><msub><mi>c</mi><mi>w</mi></msub><mspace width="0.2em"/><mi>Γ</mi><mo>(</mo><mn>1</mn><mo>+</mo><mfrac><mn>1</mn><msub><mi>k</mi><mi>w</mi></msub></mfrac><mo>)</mo><mo>=</mo><mn>8</mn><mfrac><msqrt><mi>π</mi></msqrt><mn>2</mn></mfrac><mo>≈</mo><mn>7,1</mn><mspace width="0.2em"/><mtext>m/s</mtext>'),
      desc: 'Media analítica de la Weibull del escenario. Es el viento fijo del modo determinístico.', simbolos: 'k_w = 2 · c_w = 8 m/s · Γ función gamma', supuestos: 'Parámetros de escenario contrastados con NDBC 42058.', refs: '[9], [12]', codigo: 'js/config.js · viento_det' },
    { id: 'E7', grupo: 'Atmósfera, viento y arrastre', titulo: 'Ráfagas de Ornstein–Uhlenbeck', mathml: m('<msub><mi>W</mi><mi>g</mi></msub><mo>(</mo><mi>t</mi><mo>+</mo><mi>Δ</mi><mi>t</mi><mo>)</mo><mo>=</mo><mi>e</mi><mspace width="0.1em"/><msub><mi>W</mi><mi>g</mi></msub><mo>(</mo><mi>t</mi><mo>)</mo><mo>+</mo><msub><mi>σ</mi><mi>g</mi></msub><msqrt><mrow><mn>1</mn><mo>−</mo><msup><mi>e</mi><mn>2</mn></msup></mrow></msqrt><mspace width="0.2em"/><mi>Z</mi><mo>,</mo><mspace width="0.8em"/><mi>e</mi><mo>=</mo><msup><mi>e</mi><mrow><mo>−</mo><mi>Δ</mi><mi>t</mi><mo>/</mo><msub><mi>τ</mi><mi>g</mi></msub></mrow></msup><mo>,</mo><mspace width="0.5em"/><mi>Z</mi><mo>∼</mo><mi>N</mi><mo>(</mo><mn>0</mn><mo>,</mo><mn>1</mn><mo>)</mo>'),
      desc: 'Discretización exacta del proceso OU en cada componente horizontal. Vale cero en modo determinístico.', simbolos: 'σ_g = 1,5 m/s · τ_g = 10 s', supuestos: 'Componentes este y norte independientes.', refs: '[5]', codigo: 'js/motor.js · rafaga' },
    { id: 'E8', grupo: 'Atmósfera, viento y arrastre', titulo: 'Proyectil balístico con arrastre cuadrático', mathml: m('<msub><mi mathvariant="bold">a</mi><mtext>bal</mtext></msub><mo>=</mo><mo>(</mo><mn>0</mn><mo>,</mo><mn>0</mn><mo>,</mo><mo>−</mo><mi>g</mi><mo>)</mo><mo>−</mo><msub><mi>k</mi><mi>d</mi></msub><mspace width="0.1em"/><mi>ρ</mi><mo>(</mo><mi>z</mi><mo>)</mo><mspace width="0.1em"/><mo>|</mo><msub><mi mathvariant="bold">v</mi><mtext>rel</mtext></msub><mo>|</mo><mspace width="0.1em"/><msub><mi mathvariant="bold">v</mi><mtext>rel</mtext></msub><mo>,</mo><mspace width="0.8em"/><msub><mi>k</mi><mi>d</mi></msub><mo>=</mo><mfrac><mrow><msub><mi>C</mi><mi>D</mi></msub><mi>π</mi><msup><mi>d</mi><mn>2</mn></msup></mrow><mrow><mn>8</mn><mi>m</mi></mrow></mfrac>'),
      desc: 'Gravedad más arrastre respecto a la velocidad relativa al aire v_rel = v − W(z).', simbolos: 'C_D = 0,40 · d = 0,12 m · m = 50 kg', supuestos: 'Sin sustentación, efecto Magnus ni variación transónica de C_D.', refs: '[4], [7]', codigo: 'js/fisica.js · derivBalistica, kArrastre' },
    { id: 'E9', grupo: 'Atmósfera, viento y arrastre', titulo: 'Amenaza rasante estabilizada', mathml: m('<msub><mi mathvariant="bold">a</mi><mrow><mtext>ras</mtext><mo>,</mo><mi>x</mi><mi>y</mi></mrow></msub><mo>=</mo><msub><mi mathvariant="bold">a</mi><mrow><mi>d</mi><mo>,</mo><mi>x</mi><mi>y</mi></mrow></msub><mo>+</mo><mo>[</mo><msub><mi>k</mi><mrow><mi>d</mi><mo>,</mo><mi>r</mi></mrow></msub><mi>ρ</mi><msubsup><mi>v</mi><mtext>rel</mtext><mn>2</mn></msubsup><mo>+</mo><mfrac><mrow><msub><mi>v</mi><mi>r</mi></msub><mo>−</mo><msub><mi>v</mi><mrow><mtext>aire</mtext><mo>,</mo><mi>h</mi></mrow></msub></mrow><mn>0,5</mn></mfrac><mo>]</mo><mover><mi mathvariant="bold">u</mi><mo>^</mo></mover><mo>+</mo><msub><mi>v</mi><mrow><mtext>aire</mtext><mo>,</mo><mi>h</mi></mrow></msub><mi>ω</mi><msub><mover><mi mathvariant="bold">u</mi><mo>^</mo></mover><mo>⊥</mo></msub>') + m('<msub><mi>a</mi><mrow><mtext>ras</mtext><mo>,</mo><mi>z</mi></mrow></msub><mo>=</mo><mo>−</mo><mi>g</mi><mo>+</mo><msub><mi>a</mi><mrow><mi>d</mi><mo>,</mo><mi>z</mi></mrow></msub><mo>+</mo><mo>[</mo><mi>g</mi><mo>+</mo><mn>4</mn><mo>(</mo><msub><mi>h</mi><mrow><mi>r</mi><mo>,</mo><mi>v</mi></mrow></msub><mo>−</mo><mi>z</mi><mo>)</mo><mo>−</mo><mn>4</mn><msub><mi>v</mi><mi>z</mi></msub><mo>]</mo>'),
      desc: 'Arrastre, empuje regulador de rapidez aérea, giro de guiado acotado y sustentación que mantiene la altitud de crucero.', simbolos: 'v_r = 220 m/s · ω ≤ ω_r = 5 °/s · h_r,v = 5 m', supuestos: 'El control interno del misil mantiene altitud y rapidez.', refs: '[4]', codigo: 'js/fisica.js · derivRasante' },
    { id: 'E10', grupo: 'Radar y detección', titulo: 'Cobertura radar y horizonte', mathml: m('<mi>R</mi><mo>≤</mo><mi>min</mi><mo>(</mo><msub><mi>R</mi><mtext>inst</mtext></msub><mo>,</mo><msub><mi>R</mi><mtext>ref</mtext></msub><msup><mi>σ</mi><mrow><mn>1</mn><mo>/</mo><mn>4</mn></mrow></msup><mo>)</mo><mspace width="0.6em"/><mo>∧</mo><mspace width="0.6em"/><msub><mi>R</mi><mi>h</mi></msub><mo>≤</mo><msqrt><mrow><mn>2</mn><mi>k</mi><msub><mi>R</mi><mi>T</mi></msub><msub><mi>h</mi><mi>r</mi></msub><mo>(</mo><mi>t</mi><mo>)</mo></mrow></msqrt><mo>+</mo><msqrt><mrow><mn>2</mn><mi>k</mi><msub><mi>R</mi><mi>T</mi></msub><mi>z</mi></mrow></msqrt>'),
      desc: 'Una amenaza entra en cobertura si cumple la ecuación radar y está sobre el horizonte con refracción estándar.', simbolos: 'R_ref = 80 km · R_inst = 100 km · σ sección radar [m²] · k = 4/3 · R_T = 6371 km', supuestos: 'Curvatura terrestre solo en el horizonte electromagnético.', refs: '[3], [8]', codigo: 'js/fisica.js · F.horizonte; js/motor.js · Rmax' },
    { id: 'E11', grupo: 'Radar y detección', titulo: 'Arfada de la antena', mathml: m('<msub><mi>h</mi><mi>r</mi></msub><mo>(</mo><mi>t</mi><mo>)</mo><mo>=</mo><msub><mi>h</mi><mtext>mástil</mtext></msub><mo>+</mo><mn>0,5</mn><mspace width="0.1em"/><msub><mi>H</mi><mi>s</mi></msub><mi>sin</mi><mo>(</mo><mfrac><mrow><mn>2</mn><mi>π</mi><mi>t</mi></mrow><msub><mi>T</mi><mi>p</mi></msub></mfrac><mo>+</mo><mi>φ</mi><mo>)</mo>'),
      desc: 'El oleaje mueve la antena y cambia el horizonte radar.', simbolos: 'h_mástil = 25 m · T_p = 6 s · φ fase aleatoria', supuestos: 'Onda regular de amplitud H_s/2.', refs: '[13]', codigo: 'js/motor.js · arfada()' },
    { id: 'E12', grupo: 'Radar y detección', titulo: 'Detección con clutter marino', mathml: m('<msub><mi>P</mi><mi>d</mi></msub><mo>(</mo><mi>z</mi><mo>)</mo><mo>=</mo><msub><mi>P</mi><mrow><mi>d</mi><mn>0</mn></mrow></msub><mo>(</mo><mn>1</mn><mo>−</mo><msub><mi>c</mi><mtext>clutter</mtext></msub><msup><mi>e</mi><mrow><mo>−</mo><mi>z</mi><mo>/</mo><msub><mi>h</mi><mi>c</mi></msub></mrow></msup><mo>)</mo><mo>,</mo><mspace width="0.6em"/><msub><mi>c</mi><mtext>clutter</mtext></msub><mo>=</mo><mi>min</mi><mo>(</mo><msub><mi>c</mi><mtext>max</mtext></msub><mo>,</mo><msub><mi>k</mi><mi>c</mi></msub><msub><mi>H</mi><mi>s</mi></msub><mo>)</mo>'),
      desc: 'Probabilidad de detección por barrido, atenuada cerca del mar. La detección es Bernoulli(P_d) en modo estocástico.', simbolos: 'P_d0 = 0,90 · c_max = 0,5 · k_c = 0,15 m⁻¹ · h_c = 15 m', supuestos: 'Clutter proporcional a H_s.', refs: '[3]', codigo: 'js/motor.js · pd, cClutter' },
    { id: 'E13', grupo: 'Radar y detección', titulo: 'Falsas alarmas y error angular', mathml: m('<msub><mi>N</mi><mtext>FA</mtext></msub><mo>∼</mo><mtext>Poisson</mtext><mo>(</mo><msub><mi>λ</mi><mn>0</mn></msub><mo>(</mo><mn>1</mn><mo>+</mo><msub><mi>H</mi><mi>s</mi></msub><mo>)</mo><mo>)</mo><mo>,</mo><mspace width="0.8em"/><msub><mi>σ</mi><mtext>ang</mtext></msub><mo>=</mo><msub><mi>σ</mi><mi>θ</mi></msub><mo>(</mo><mn>1</mn><mo>+</mo><msub><mi>k</mi><mi>θ</mi></msub><msub><mi>H</mi><mi>s</mi></msub><mo>)</mo>'),
      desc: 'Trazas falsas por barrido y degradación de la medida angular con el oleaje.', simbolos: 'λ₀ = 0,4 · σ_θ = 0,1° · k_θ = 0,3 m⁻¹', supuestos: 'Algoritmo de Poisson de Knuth.', refs: '[6]', codigo: 'js/motor.js · lambdaFA, sigmaAng' },
    { id: 'E14', grupo: 'Control de fuego e interceptor', titulo: 'Tiempo al impacto y evaluación', mathml: m('<mtext>TTI</mtext><mo>=</mo><msub><mi>t</mi><mtext>imp</mtext></msub><mo>−</mo><mi>t</mi><mo>,</mo><mspace width="0.8em"/><mtext>letal</mtext><mo>⇔</mo><mo>‖</mo><msub><mi mathvariant="bold">p</mi><mtext>imp</mtext></msub><mo>−</mo><msub><mi mathvariant="bold">p</mi><mi>b</mi></msub><mo>(</mo><msub><mi>t</mi><mtext>imp</mtext></msub><mo>)</mo><mo>‖</mo><mo>≤</mo><msub><mi>R</mi><mtext>def</mtext></msub>'),
      desc: 'Tras n_conf detecciones se predice la trayectoria y se clasifica la amenaza.', simbolos: 'R_def = 300 m · TTI_min = 6 s · Δt_p = 0,5 s', supuestos: 'Predicción rectilínea en rasantes y RK4 nominal en balísticas.', refs: '[3]', codigo: 'js/motor.js · pred, clasif' },
    { id: 'E15', grupo: 'Control de fuego e interceptor', titulo: 'Punto de intercepción predicho (PIP)', mathml: m('<msub><mi>t</mi><mi>L</mi></msub><mo>+</mo><mfrac><mrow><mo>‖</mo><msub><mi mathvariant="bold">p</mi><mi>k</mi></msub><mo>−</mo><msub><mi mathvariant="bold">p</mi><mi>b</mi></msub><mo>(</mo><msub><mi>t</mi><mi>L</mi></msub><mo>)</mo><mo>‖</mo></mrow><msub><mi>v</mi><mi>i</mi></msub></mfrac><mo>≤</mo><msub><mi>t</mi><mi>k</mi></msub><mspace width="0.5em"/><mo>∧</mo><mspace width="0.5em"/><msub><mi>d</mi><mtext>PIP</mtext></msub><mo>≤</mo><msub><mi>R</mi><mtext>PIP</mtext></msub><mo>,</mo><mspace width="0.6em"/><msub><mi>t</mi><mi>L</mi></msub><mo>=</mo><mi>t</mi><mo>+</mo><msub><mi>τ</mi><mtext>fc</mtext></msub>'),
      desc: 'Primer punto de la trayectoria predicha alcanzable por el interceptor tras la latencia de fuego.', simbolos: 'v_i = 600 m/s · τ_fc = 2 s · R_PIP = 5000 m', supuestos: 'Interceptor a rapidez constante.', refs: '[14]', codigo: 'js/motor.js · control de fuego' },
    { id: 'E16', grupo: 'Control de fuego e interceptor', titulo: 'Espoleta de proximidad', mathml: m('<msub><mi>d</mi><mtext>min</mtext></msub><mo>=</mo><munder><mi>min</mi><mrow><mi>s</mi><mo>∈</mo><mo>[</mo><mn>0</mn><mo>,</mo><mn>1</mn><mo>]</mo></mrow></munder><mo>‖</mo><mo>(</mo><msub><mi mathvariant="bold">p</mi><mrow><mi>a</mi><mn>0</mn></mrow></msub><mo>−</mo><msub><mi mathvariant="bold">p</mi><mrow><mi>i</mi><mn>0</mn></mrow></msub><mo>)</mo><mo>+</mo><mi>s</mi><mo>(</mo><mo>(</mo><msub><mi mathvariant="bold">p</mi><mrow><mi>a</mi><mn>1</mn></mrow></msub><mo>−</mo><msub><mi mathvariant="bold">p</mi><mrow><mi>a</mi><mn>0</mn></mrow></msub><mo>)</mo><mo>−</mo><mo>(</mo><msub><mi mathvariant="bold">p</mi><mrow><mi>i</mi><mn>1</mn></mrow></msub><mo>−</mo><msub><mi mathvariant="bold">p</mi><mrow><mi>i</mi><mn>0</mn></mrow></msub><mo>)</mo><mo>)</mo><mo>‖</mo><mo>≤</mo><msub><mi>r</mi><mtext>cap</mtext></msub>'),
      desc: 'Distancia mínima entre los segmentos recorridos por amenaza e interceptor en un paso. Si se cumple, la neutralización ocurre con Bernoulli(p_ex).', simbolos: 'r_cap = 20 m · p_ex = 0,70', supuestos: 'Movimiento lineal dentro del paso Δt.', refs: '[4]', codigo: 'js/motor.js · d_min, rng.bernoulli' },
    { id: 'E17', grupo: 'Estadística y Monte Carlo', titulo: 'Variables aleatorias del ambiente', mathml: m('<msub><mi>H</mi><mi>s</mi></msub><mo>∼</mo><mtext>LogN</mtext><mo>(</mo><mi>ln</mi><mi>m</mi><mo>,</mo><msub><mi>σ</mi><mtext>ln</mtext></msub><mo>)</mo><mo>∈</mo><mo>[</mo><mn>0,05</mn><mo>;</mo><mn>8</mn><mo>]</mo><mo>,</mo><mspace width="0.6em"/><msub><mi>W</mi><mn>10</mn></msub><mo>∼</mo><mtext>Weibull</mtext><mo>(</mo><msub><mi>k</mi><mi>w</mi></msub><mo>,</mo><msub><mi>c</mi><mi>w</mi></msub><mo>)</mo><mo>,</mo><mspace width="0.6em"/><msub><mi>ψ</mi><mi>w</mi></msub><mo>∼</mo><mi>U</mi><mo>(</mo><mn>0</mn><mo>,</mo><mn>360</mn><mo>)</mo>'),
      desc: 'Se muestrean una vez por corrida en modo estocástico.', simbolos: 'm = 1,25 m · σ_ln = 0,35 · k_w = 2 · c_w = 8 m/s', supuestos: 'Parámetros de escenario (procedencia C).', refs: '[1], [5], [12]', codigo: 'js/motor.js · Hs, vientoVel, vientoDir' },
    { id: 'E18', grupo: 'Estadística y Monte Carlo', titulo: 'Estimador de supervivencia', mathml: m('<mover><mi>S</mi><mo>^</mo></mover><mo>=</mo><mfrac><mi>k</mi><mi>N</mi></mfrac><mo>,</mo><mspace width="0.8em"/><msub><mi>T</mi><mtext>neu</mtext></msub><mo>=</mo><mfrac><mrow><mo>∑</mo><mtext>neutralizadas</mtext></mrow><mrow><mo>∑</mo><mo>(</mo><mtext>neutralizadas</mtext><mo>+</mo><mtext>letales</mtext><mo>)</mo></mrow></mfrac>'),
      desc: 'k es el número de corridas en que el buque sobrevive (impactos letales < n_hund).', simbolos: 'N corridas · n_hund = 1', supuestos: 'Corridas independientes con semilla base + i.', refs: '[10]', codigo: 'js/montecarlo.js · resumir()' },
    { id: 'E19', grupo: 'Estadística y Monte Carlo', titulo: 'Intervalo de confianza de Wilson', mathml: m('<mover><mi>p</mi><mo>~</mo></mover><mo>=</mo><mfrac><mrow><mover><mi>p</mi><mo>^</mo></mover><mo>+</mo><msup><mi>z</mi><mn>2</mn></msup><mo>/</mo><mn>2</mn><mi>n</mi></mrow><mrow><mn>1</mn><mo>+</mo><msup><mi>z</mi><mn>2</mn></msup><mo>/</mo><mi>n</mi></mrow></mfrac><mo>,</mo><mspace width="0.6em"/><mi>h</mi><mo>=</mo><mfrac><mi>z</mi><mrow><mn>1</mn><mo>+</mo><msup><mi>z</mi><mn>2</mn></msup><mo>/</mo><mi>n</mi></mrow></mfrac><msqrt><mrow><mfrac><mrow><mover><mi>p</mi><mo>^</mo></mover><mo>(</mo><mn>1</mn><mo>−</mo><mover><mi>p</mi><mo>^</mo></mover><mo>)</mo></mrow><mi>n</mi></mfrac><mo>+</mo><mfrac><msup><mi>z</mi><mn>2</mn></msup><mrow><mn>4</mn><msup><mi>n</mi><mn>2</mn></msup></mrow></mfrac></mrow></msqrt>'),
      desc: 'IC al 95 % = [p̃ − h, p̃ + h]. Se comporta bien incluso con proporciones cercanas a 0 o 1.', simbolos: 'z = 1,959964 · n tamaño de muestra', supuestos: 'Ensayos de Bernoulli independientes.', refs: '[2]', codigo: 'js/montecarlo.js · wilson()' },
    { id: 'E20', grupo: 'Validación', titulo: 'Caída vertical con arrastre (solución exacta)', mathml: m('<mi>z</mi><mo>(</mo><mi>t</mi><mo>)</mo><mo>=</mo><msub><mi>z</mi><mn>0</mn></msub><mo>−</mo><mfrac><msubsup><mi>v</mi><mi>t</mi><mn>2</mn></msubsup><mi>g</mi></mfrac><mi>ln</mi><mi>cosh</mi><mo>(</mo><mfrac><mrow><mi>g</mi><mi>t</mi></mrow><msub><mi>v</mi><mi>t</mi></msub></mfrac><mo>)</mo><mo>,</mo><mspace width="0.6em"/><mi>v</mi><mo>(</mo><mi>t</mi><mo>)</mo><mo>=</mo><mo>−</mo><msub><mi>v</mi><mi>t</mi></msub><mi>tanh</mi><mo>(</mo><mfrac><mrow><mi>g</mi><mi>t</mi></mrow><msub><mi>v</mi><mi>t</mi></msub></mfrac><mo>)</mo><mo>,</mo><mspace width="0.6em"/><msub><mi>v</mi><mi>t</mi></msub><mo>=</mo><msqrt><mfrac><mi>g</mi><mrow><msub><mi>k</mi><mi>d</mi></msub><msub><mi>ρ</mi><mn>0</mn></msub></mrow></mfrac></msqrt>'),
      desc: 'Caso analítico para validar el integrador. Se toma H = 10¹⁵ m para que la densidad sea constante.', simbolos: 'z₀ = 10 000 m · t_f = 30 s · v_t ≈ 420,66 m/s', supuestos: 'Sin viento ni ruido; densidad constante (artificio de validación).', refs: '[4]', codigo: 'tools/experimentos.js · validación (b)' },
    { id: 'E21', grupo: 'Validación', titulo: 'Tiro parabólico en vacío', mathml: m('<mi>y</mi><mo>(</mo><mi>t</mi><mo>)</mo><mo>=</mo><msub><mi>v</mi><mn>0</mn></msub><mi>cos</mi><mi>θ</mi><mspace width="0.1em"/><mi>t</mi><mo>,</mo><mspace width="0.5em"/><mi>z</mi><mo>(</mo><mi>t</mi><mo>)</mo><mo>=</mo><msub><mi>v</mi><mn>0</mn></msub><mi>sin</mi><mi>θ</mi><mspace width="0.1em"/><mi>t</mi><mo>−</mo><mfrac><mn>1</mn><mn>2</mn></mfrac><mi>g</mi><msup><mi>t</mi><mn>2</mn></msup><mo>,</mo><mspace width="0.5em"/><mi>R</mi><mo>=</mo><mfrac><mrow><msubsup><mi>v</mi><mn>0</mn><mn>2</mn></msubsup><mi>sin</mi><mn>2</mn><mi>θ</mi></mrow><mi>g</mi></mfrac>'),
      desc: 'Caso analítico sin arrastre. RK4 lo resuelve de forma exacta salvo redondeo porque la solución es un polinomio de grado 2.', simbolos: 'v₀ = 300 m/s · θ = 45°', supuestos: 'k_d = 0, sin viento.', refs: '[4]', codigo: 'tools/experimentos.js · validación (a)' },
    { id: 'E22', grupo: 'Validación', titulo: 'Orden de convergencia observado', mathml: m('<mi>e</mi><mo>(</mo><mi>Δ</mi><mi>t</mi><mo>)</mo><mo>≈</mo><mi>C</mi><mspace width="0.1em"/><mi>Δ</mi><msup><mi>t</mi><mi>p</mi></msup><mspace width="0.6em"/><mo>⇒</mo><mspace width="0.6em"/><mi>p</mi><mo>=</mo><mfrac><mrow><mi>d</mi><mspace width="0.1em"/><mi>ln</mi><mi>e</mi></mrow><mrow><mi>d</mi><mspace width="0.1em"/><mi>ln</mi><mi>Δ</mi><mi>t</mi></mrow></mfrac>'),
      desc: 'Pendiente de la regresión de ln(error) frente a ln(Δt). Resultado oficial: p_RK4 = 4,001 (Δt ≥ 0,2 s) y p_Euler = 1,002.', simbolos: 'e error absoluto en z(t_f) [m]', supuestos: 'Rango asintótico, antes del piso de redondeo.', refs: '[4]', codigo: 'tools/experimentos.js · orden()' },
  ];

  function vistaEcuaciones(cont) {
    const grupos = [...new Set(ECUACIONES.map((e) => e.grupo))];
    const buscador = h('input', { type: 'search', placeholder: 'Buscar ecuación, símbolo o archivo…', 'aria-label': 'Buscar ecuaciones' });
    const filtro = h('select', { 'aria-label': 'Filtrar por grupo' }, h('option', { value: '' }, 'Todos los grupos'), grupos.map((g) => h('option', { value: g }, g)));
    const lista = h('div', { class: 'lab-ecuaciones' });
    cont.append(lab.seccion('Biblioteca de ecuaciones',
      'Cada ecuación reproduce la formulación del documento de referencia (D2) y señala dónde se implementa. La notación se dibuja con MathML nativo del navegador, sin bibliotecas externas.',
      h('div', { class: 'lab-tabla-barra' }, h('label', { class: 'lab-buscar' }, buscador), filtro)), lista);
    function pintar() {
      const q = buscador.value.trim().toLowerCase();
      lista.innerHTML = '';
      for (const g of grupos) {
        if (filtro.value && filtro.value !== g) continue;
        const es = ECUACIONES.filter((e) => e.grupo === g && (!q || [e.titulo, e.desc, e.simbolos, e.codigo, e.supuestos].join(' ').toLowerCase().includes(q)));
        if (!es.length) continue;
        lista.appendChild(h('h4', { class: 'lab-grupo' }, g));
        for (const e of es) {
          lista.appendChild(h('article', { class: 'lab-ecuacion' },
            h('header', null, h('span', { class: 'lab-id' }, e.id), h('h5', null, e.titulo)),
            h('div', { class: 'lab-formula', html: e.mathml }),
            h('p', null, e.desc),
            h('dl', null,
              h('dt', null, 'Símbolos y unidades'), h('dd', null, e.simbolos),
              h('dt', null, 'Supuestos'), h('dd', null, e.supuestos),
              h('dt', null, 'Referencias'), h('dd', null, e.refs),
              h('dt', null, 'Código'), h('dd', null, h('code', null, e.codigo)))));
        }
      }
      if (!lista.children.length) lista.appendChild(lab.estadoVacio('Ninguna ecuación coincide con la búsqueda.'));
    }
    buscador.addEventListener('input', pintar);
    filtro.addEventListener('change', pintar);
    pintar();
  }

  // ---------------------------------------------------------------- visualizaciones didácticas
  function control(etiqueta, valor, min, max, paso, unidad, alCambiar) {
    const salida = h('output', null, num(valor, paso < 0.01 ? 3 : paso < 1 ? 2 : 0) + (unidad ? ' ' + unidad : ''));
    const r = h('input', { type: 'range', min, max, step: paso, value: valor, 'aria-label': etiqueta });
    r.addEventListener('input', () => { salida.textContent = num(Number(r.value), paso < 0.01 ? 3 : paso < 1 ? 2 : 0) + (unidad ? ' ' + unidad : ''); alCambiar(Number(r.value)); });
    return h('label', { class: 'lab-deslizador' }, h('span', null, etiqueta), r, salida);
  }
  function vistaDidactica(cont) {
    const F = CH.fisica, g = lab.g;
    const base = CH.config.porDefecto();
    const boya = CH.datosLab ? CH.datosLab.resultados.boya_resumen : null;
    cont.appendChild(lab.seccion('Visualizaciones didácticas',
      'Estos controles son independientes de la configuración activa: no cambian la simulación ni los experimentos. Las curvas físicas se evalúan con las funciones del motor (<code>CH.fisica</code>). ' + lab.sello('didactico', 'Didáctico').outerHTML));
    const rejilla = h('div', { class: 'lab-rejilla' });
    cont.appendChild(rejilla);

    // 1. Densidad atmosférica
    const st1 = { H: base.H_rho };
    const t1 = lab.tarjeta({
      titulo: 'Densidad del aire frente a la altura', subtitulo: 'ρ(z) = ρ₀ exp(−z/H) · F.densidad', nombre: 'densidad_altura', fuente: 'js/fisica.js con ρ₀ de la configuración base',
      interpretacion: 'A la altura de escala H la densidad cae al 37 % del valor del nivel del mar. El arrastre balístico se reduce en la misma proporción.',
      dibujar: (c) => {
        const P = Object.assign({}, base, { H_rho: st1.H });
        const pts = g.muestrear((z) => F.densidad(z, P), 0, 30000, 150);
        g.plano(c, { x: { titulo: 'Altura z [m]' }, y: { titulo: 'ρ [kg/m³]', cero: true }, capas: [
          { tipo: 'linea', nombre: `H = ${num(st1.H, 0)} m`, color: g.C.aqua, puntos: pts },
          { tipo: 'refX', x: st1.H, etiqueta: 'z = H', color: g.C.ambar },
        ] });
      },
      datos: () => g.muestrear((z) => F.densidad(z, Object.assign({}, base, { H_rho: st1.H })), 0, 30000, 150).map(([z, r]) => ({ z_m: z, rho_kg_m3: r })),
    });
    t1.appendChild(control('Altura de escala H', st1.H, 7000, 10000, 1, 'm', (v) => { st1.H = v; redibujar(t1); }));
    rejilla.appendChild(t1);

    // 2. Perfil de viento
    const st2 = { alfa: base.alfa_cizalla, W10: base.viento_det };
    const t2 = lab.tarjeta({
      titulo: 'Perfil vertical del viento', subtitulo: 'W(z) = W₁₀ (z/10)^α · F.factorCizalla', nombre: 'perfil_viento', fuente: 'js/fisica.js',
      interpretacion: 'Con α = 0,11 (Hsu et al., 1994) el viento a 1 km es un 66 % mayor que a 10 m. El motor limita el perfil a 10 km.',
      dibujar: (c) => {
        const P = Object.assign({}, base, { alfa_cizalla: st2.alfa });
        const pts = g.muestrear((z) => st2.W10 * F.factorCizalla(z, P), 0, 12000, 200);
        g.plano(c, { x: { titulo: 'Altura z [m]' }, y: { titulo: 'W(z) [m/s]', cero: true }, capas: [{ tipo: 'linea', nombre: `α = ${num(st2.alfa, 2)}`, color: g.C.azul, puntos: pts }] });
      },
    });
    t2.append(control('Exponente α', st2.alfa, 0, 0.3, 0.01, '', (v) => { st2.alfa = v; redibujar(t2); }), control('Viento a 10 m', st2.W10, 0, 25, 0.1, 'm/s', (v) => { st2.W10 = v; redibujar(t2); }));
    rejilla.appendChild(t2);

    // 3. Horizonte radar
    const st3 = { hr: base.h_mastil };
    const t3 = lab.tarjeta({
      titulo: 'Horizonte radar según la altura del blanco', subtitulo: 'd_hor = √(2kR_T h_r) + √(2kR_T z) · F.horizonte', nombre: 'horizonte_radar', fuente: 'js/fisica.js',
      interpretacion: 'Un misil rasante a 5 m solo se ve a unos 30 km aunque el alcance radar sea de 80 km. Ese límite geométrico explica su peligrosidad.',
      dibujar: (c) => {
        const P = Object.assign({}, base);
        const pts = g.muestrear((z) => F.horizonte(st3.hr, z, P) / 1000, 0, 2000, 200);
        g.plano(c, { x: { titulo: 'Altura del blanco z [m]' }, y: { titulo: 'Distancia al horizonte [km]', cero: true }, capas: [
          { tipo: 'linea', nombre: `Antena a ${num(st3.hr, 0)} m`, color: g.C.verde, puntos: pts },
          { tipo: 'refX', x: base.h_ras, etiqueta: 'Rasante (5 m)', color: g.C.rojo },
          { tipo: 'refY', y: base.R_ref / 1000, etiqueta: 'R_ref = 80 km', color: g.C.ambar },
        ] });
      },
    });
    t3.appendChild(control('Altura de la antena h_r', st3.hr, 5, 60, 1, 'm', (v) => { st3.hr = v; redibujar(t3); }));
    rejilla.appendChild(t3);

    // 4. Weibull
    const st4 = { k: base.viento_k, c: base.viento_c, cdf: false };
    const t4 = lab.tarjeta({
      titulo: 'Distribución Weibull del viento', subtitulo: 'f(w) = (k/c)(w/c)^{k−1} e^{−(w/c)^k}', nombre: 'weibull',
      fuente: 'Curvas de referencia: escenario (k = 2, c = 8) y ajuste MLE de NDBC 42058', interpretacion: 'k controla la forma y c la escala. El ajuste a la boya (k ≈ 3,19) es más concentrado que el escenario (k = 2).',
      dibujar: (c) => {
        const f = st4.cdf ? g.dist.weibullCdf : g.dist.weibullPdf;
        const capas = [{ tipo: 'linea', nombre: `Explorada k = ${num(st4.k, 1)}, c = ${num(st4.c, 1)}`, color: g.C.ambar, puntos: g.muestrear((w) => f(w, st4.k, st4.c), 0, 25, 200) },
          { tipo: 'linea', nombre: 'Escenario k = 2, c = 8', color: g.C.azul, guiones: '6 4', puntos: g.muestrear((w) => f(w, base.viento_k, base.viento_c), 0, 25, 200) }];
        if (boya) capas.push({ tipo: 'linea', nombre: 'MLE NDBC 42058', color: g.C.verde, guiones: '2 3', puntos: g.muestrear((w) => f(w, boya.viento.weibull_mle_10m.k, boya.viento.weibull_mle_10m.c_ms), 0, 25, 200) });
        g.plano(c, { x: { titulo: 'Rapidez a 10 m [m/s]' }, y: { titulo: st4.cdf ? 'F(w)' : 'f(w) [s/m]', cero: true, max: st4.cdf ? 1 : undefined }, capas });
      },
    });
    const cdf4 = h('label', { class: 'lab-check' }, h('input', { type: 'checkbox', onchange: (e) => { st4.cdf = e.target.checked; redibujar(t4); } }), ' Mostrar función de distribución acumulada');
    t4.append(control('Forma k', st4.k, 1, 4, 0.1, '', (v) => { st4.k = v; redibujar(t4); }), control('Escala c', st4.c, 1, 20, 0.1, 'm/s', (v) => { st4.c = v; redibujar(t4); }), cdf4);
    rejilla.appendChild(t4);

    // 5. Lognormal
    const st5 = { med: base.Hs_mediana, s: base.Hs_sigma_ln, cdf: false };
    const t5 = lab.tarjeta({
      titulo: 'Distribución lognormal de H_s', subtitulo: 'f(h) = exp(−(ln h − ln m)²/2σ²) / (h σ √2π)', nombre: 'lognormal',
      fuente: 'Curvas de referencia: escenario (m = 1,25 m, σ = 0,35) y ajuste MLE de NDBC 42058', interpretacion: 'La mediana m fija el centro y σ la asimetría. El motor trunca las muestras a [0,05; 8] m.',
      dibujar: (c) => {
        const f = st5.cdf ? g.dist.lognormCdf : g.dist.lognormPdf;
        const capas = [{ tipo: 'linea', nombre: `Explorada m = ${num(st5.med, 2)}, σ = ${num(st5.s, 2)}`, color: g.C.ambar, puntos: g.muestrear((x) => f(x, st5.med, st5.s), 0.01, 5, 220) },
          { tipo: 'linea', nombre: 'Escenario m = 1,25, σ = 0,35', color: g.C.azul, guiones: '6 4', puntos: g.muestrear((x) => f(x, base.Hs_mediana, base.Hs_sigma_ln), 0.01, 5, 220) }];
        if (boya) capas.push({ tipo: 'linea', nombre: 'MLE NDBC 42058', color: g.C.verde, guiones: '2 3', puntos: g.muestrear((x) => f(x, boya.oleaje.lognormal_mle.mediana_m, boya.oleaje.lognormal_mle.sigma_ln), 0.01, 5, 220) });
        g.plano(c, { x: { titulo: 'H_s [m]' }, y: { titulo: st5.cdf ? 'F(h)' : 'f(h) [1/m]', cero: true, max: st5.cdf ? 1 : undefined }, capas });
      },
    });
    const cdf5 = h('label', { class: 'lab-check' }, h('input', { type: 'checkbox', onchange: (e) => { st5.cdf = e.target.checked; redibujar(t5); } }), ' Mostrar función de distribución acumulada');
    t5.append(control('Mediana m', st5.med, 0.2, 4, 0.05, 'm', (v) => { st5.med = v; redibujar(t5); }), control('Dispersión σ_ln', st5.s, 0.05, 1, 0.01, '', (v) => { st5.s = v; redibujar(t5); }), cdf5);
    rejilla.appendChild(t5);

    // 6. Solución analítica de la caída con arrastre
    const val = CH.datosLab ? CH.datosLab.resultados.validacion.resumen.arrastre : null;
    if (val) {
      rejilla.appendChild(lab.tarjeta({
        titulo: 'Caída vertical con arrastre: solución exacta', subtitulo: 'z(t) y v(t) del caso de validación', nombre: 'caida_analitica', fuente: 'resultados/validacion_resumen.json (k_d, v_t, z₀)',
        interpretacion: `La velocidad tiende a la terminal v_t = ${num(val.v_terminal_ms, 2)} m/s. A t = 30 s vale ${num(val.v_analitica_ms, 2)} m/s.`,
        dibujar: (c) => {
          const vt = val.v_terminal_ms, gg = base.g;
          g.plano(c, { x: { titulo: 'Tiempo t [s]' }, y: { titulo: 'Velocidad vertical [m/s]' }, capas: [
            { tipo: 'linea', nombre: 'v(t) = −v_t tanh(g t / v_t)', color: g.C.aqua, puntos: g.muestrear((t) => -vt * Math.tanh((gg * t) / vt), 0, 120, 200) },
            { tipo: 'refY', y: -vt, etiqueta: '−v_t', color: g.C.ambar },
            { tipo: 'refX', x: val.tf, etiqueta: 't_f = 30 s', color: g.C.gris },
          ] });
        },
      }));
    }
  }
  function redibujar(tarjeta) {
    if (tarjeta.redibujar) tarjeta.redibujar();
  }

  // ---------------------------------------------------------------- máquina de estados
  function vistaEstados(cont) {
    const N = CH.NOMBRE_ESTADO;
    cont.appendChild(lab.seccion('Máquina de estados finita (D3)',
      'Cada amenaza recorre los estados mediante la tabla declarativa <code>CH.TRANSICIONES</code>. Esta vista lee la tabla directamente del motor, por lo que siempre coincide con el código.'));
    const fig = h('figure', { class: 'lab-figura' }, h('img', { src: 'figuras/estados.png', alt: 'Diagrama de estados finitos de cada amenaza', loading: 'lazy' }), h('figcaption', null, 'Figura 4 del documento. Flujo principal, pérdida de traza, fallo de interceptor y re-enganche.'));
    cont.appendChild(fig);
    const zona = h('div', { class: 'lab-seccion' });
    cont.appendChild(zona);
    lab.tablaInteractiva(zona, {
      nombre: 'transiciones_mef', porPagina: 18, filtros: ['de', 'evento'],
      columnas: [{ k: 'id', t: 'Regla' }, { k: 'de', t: 'Estado actual' }, { k: 'evento', t: 'Evento' }, { k: 'condicion', t: 'Condición', ancho: '30%' }, { k: 'accion', t: 'Acción', ancho: '25%' }, { k: 'a', t: 'Nuevo estado' }],
      filas: CH.TRANSICIONES.map((t) => ({ id: t.id, de: `${t.estadoActual} · ${N[t.estadoActual]}`, evento: t.evento, condicion: t.condicion, accion: t.accion, a: `${t.nuevoEstado} · ${N[t.nuevoEstado]}` })),
    });
  }

  // ---------------------------------------------------------------- fuentes
  const CATEGORIAS = [
    ['A', 'Dato físico o estadístico estándar', 'g = 9,80665 m/s², ρ₀ = 1,225 kg/m³ y H = 8434 m de la U.S. Standard Atmosphere 1976 [7]; R_T = 6 371 000 m (IUGG/NASA); k = 4/3 de ITU-R P.453/P.834 [8]; z = 1,959964 para el 95 % de Wilson [2].'],
    ['B', 'Dato técnico público (C-DOME / Tamir)', 'Defensa hemisférica de 360°, lanzadores verticales de 10 celdas por módulo (N_int = 20 equivale a dos módulos), guiado por enlace de datos y espoleta de proximidad [14]. El desempeño real publicado (P_k > 90 %) no equivale a p_ex = 0,70.'],
    ['C', 'Ambiental empírico y contraste con NOAA NDBC 42058', 'α_w = 0,11 de Hsu, Meindl y Gilhousen [11]. Los parámetros de viento y oleaje del escenario no son datos históricos directos de NOAA: son parámetros de modelado contrastados con la serie 42058 del 13/04/2023 al 31/12/2023 [12], [13].'],
    ['D', 'Escenario, calibración o modelado (no público)', 'Valores internos del radar (R_ref, R_inst, C_trk, σ_r, σ_θ, λ₀, k_c), cinemática del interceptor (v_i, ω_i, R_sb, r_cap, τ_fc) y todas las amenazas. Son supuestos de modelado o parámetros calibrados por sensibilidad [3].'],
  ];
  const SUPUESTOS = [
    ['Proyectil balístico sin sustentación ni rotación (3-GDL)', 'Masa puntual con masa y C_D constantes, sin efecto Magnus ni variación transónica de C_D.'],
    ['Misil rasante estabilizado en altitud', 'Su control interno mantiene la altitud h_r,v y la rapidez aérea v_r frente a viento y arrastre.'],
    ['Independencia de blancos y no fratricidio', 'Cada interceptor persigue solo a su amenaza asignada, sin colisiones ni interferencia entre interceptores.'],
    ['Tierra plana en cinemática, curva en horizonte radar', 'La dinámica se integra en coordenadas ENU locales. La curvatura solo interviene en el horizonte electromagnético.'],
  ];
  const REFERENCIAS = [
    '[1] D. Blackman y S. Vigna, "Scrambled linear pseudorandom number generators," ACM Trans. Math. Softw., vol. 47, n.º 4, pp. 1–32, 2021.',
    '[2] E. B. Wilson, "Probable inference, the law of succession, and statistical inference," J. Am. Stat. Assoc., vol. 22, n.º 158, pp. 209–212, 1927.',
    '[3] M. I. Skolnik, Radar Handbook, 3.ª ed. New York: McGraw-Hill, 2008.',
    '[4] J. C. Butcher, Numerical Methods for Ordinary Differential Equations, 3.ª ed. Chichester: Wiley, 2016.',
    '[5] G. E. P. Box y M. E. Muller, "A note on the generation of random normal deviates," Ann. Math. Stat., vol. 29, n.º 2, pp. 610–611, 1958.',
    '[6] D. E. Knuth, The Art of Computer Programming, Vol. 2, 3.ª ed. Reading: Addison-Wesley, 1997.',
    '[7] NOAA, NASA, USAF, U.S. Standard Atmosphere, 1976, NOAA-S/T 76-1562, 1976.',
    '[8] ITU, "The radio refractive index: its formula and refractivity data," Recommendation ITU-R P.453-14, 2019.',
    '[9] IEC, "Wind energy generation systems — Part 3-1: Design requirements for fixed offshore wind turbines," IEC 61400-3-1, 2019.',
    '[10] A. M. Law, Simulation Modeling and Analysis, 5.ª ed. New York: McGraw-Hill, 2015.',
    '[11] S. A. Hsu, E. A. Meindl y D. B. Gilhousen, "Determining the power-law wind-profile exponent under near-neutral stability conditions at sea," J. Appl. Meteorol., vol. 33, n.º 6, pp. 757–765, 1994.',
    '[12] NOAA NDBC, "Standard Meteorological Historical Data — Station 42058, 13/04/2023–31/12/2023," archivo 42058h2023.txt.gz.',
    '[13] WMO, Manual on Codes, Vol. I.1 — Code Table 3700: State of the Sea, 2019.',
    '[14] Rafael Advanced Defense Systems Ltd., "C-DOME Naval Air Defense System & Iron Dome / Tamir Family," documentación institucional.',
  ];
  const FIGURAS = [
    ['arquitectura.png', 'Figura 1. Arquitectura modular del simulador: Ambiente, Ataque, Defensa, Máquina de Estados y Presentación.'],
    ['aplicativo.png', 'Figura 2. Interfaz durante una corrida estocástica (semilla 20261120, N_a = 10). Captura de la versión documentada.'],
    ['boya_42058_ajuste.png', 'Figura 3. Contraste entre la serie NOAA NDBC 42058 y los parámetros ambientales de escenario.'],
    ['estados.png', 'Figura 4. Diagrama de estados finitos de cada amenaza.'],
    ['control_fuego.png', 'Figura 5. Flujo del subsistema de control de fuego y manejo de latencia.'],
    ['trayectoria_vacio.png', 'Figura 6. Trayectoria parabólica en vacío: analítica frente a RK4 y Euler con Δt = 2 s.'],
    ['validacion_error.png', 'Figura 7. Convergencia del error numérico de RK4 y Euler.'],
    ['montecarlo_convergencia.png', 'Figura 8. Convergencia del estimador de supervivencia e IC 95 % de Wilson de N = 10 a 1000.'],
    ['montecarlo_histograma.png', 'Figura 9. Distribución empírica de impactos letales por corrida (N = 1000).'],
    ['montecarlo_supervivencia.png', 'Figura 10. Supervivencia estocástica (IC 95 %) frente al resultado determinístico.'],
    ['curva_supervivencia.png', 'Figura 11. Curva de saturación S(N_a) entre N_a = 2 y 30 (N = 300 por punto).'],
    ['sensibilidad.png', 'Figura 12. Sensibilidad paramétrica de 6 parámetros con bandas de Wilson al 95 % (N = 300).'],
  ];
  function vistaFuentes(cont) {
    cont.appendChild(lab.seccion('Clasificación de procedencia', 'Cada constante y parámetro se clasifica en cuatro categorías explícitas para no presentar hipótesis de simulación como hechos empíricos (Sección 8 del documento).',
      h('div', { class: 'lab-categorias' }, CATEGORIAS.map(([k, t, d]) => h('article', { class: 'lab-categoria cat-' + k }, h('span', { class: 'lab-id' }, k), h('h5', null, t), h('p', null, d))))));
    cont.appendChild(lab.seccion('Supuestos estructurales del modelo', null,
      h('ul', { class: 'lab-lista' }, SUPUESTOS.map(([t, d]) => h('li', null, h('b', null, t + '. '), d)))));
    const galeria = h('div', { class: 'lab-galeria' });
    for (const [f, c] of FIGURAS) {
      const fig = h('figure', { class: 'lab-figura', tabindex: '0', role: 'button', 'aria-label': 'Ampliar ' + c },
        h('img', { src: 'figuras/' + f, alt: c, loading: 'lazy' }), h('figcaption', null, c));
      const abrir = () => fig.classList.toggle('ampliada');
      fig.addEventListener('click', abrir);
      fig.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } if (e.key === 'Escape') fig.classList.remove('ampliada'); });
      galeria.appendChild(fig);
    }
    cont.appendChild(lab.seccion('Figuras del documento de referencia', 'Evidencia documental generada por <code>tools/figuras.py</code> y <code>tools/render_diagramas.py</code> a partir de los resultados oficiales. Haz clic en una figura para ampliarla.', galeria));
    cont.appendChild(lab.seccion('Referencias (IEEE)', null, h('ol', { class: 'lab-referencias' }, REFERENCIAS.map((r) => h('li', null, r)))));
  }

  lab.vistas = lab.vistas || {};
  lab.vistas.modelo = {
    titulo: 'Modelo matemático',
    descripcion: 'Variables, ecuaciones, supuestos y fuentes del modelo implementado.',
    montar(cont) {
      lab.pestanas(cont, [
        { id: 'variables', titulo: 'Matriz de variables', render: vistaVariables },
        { id: 'ecuaciones', titulo: 'Ecuaciones', render: vistaEcuaciones },
        { id: 'didactica', titulo: 'Visualizaciones didácticas', render: vistaDidactica },
        { id: 'estados', titulo: 'Máquina de estados', render: vistaEstados },
        { id: 'fuentes', titulo: 'Fuentes y supuestos', render: vistaFuentes },
      ], 'modelo');
    },
  };
  lab.redibujarTarjeta = redibujar;
})(typeof globalThis !== 'undefined' ? globalThis : this);
