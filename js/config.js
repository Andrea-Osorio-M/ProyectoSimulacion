/* ==========================================================================
 * config.js — Parámetros del juego de simulación "Batalla Naval"
 * --------------------------------------------------------------------------
 * Cada parámetro declara grupo, nombre, símbolo, unidad, valor por defecto
 * y rango. La interfaz construye el panel de parámetros a partir de esta
 * lista, de modo que todo se cambia sin recompilar.
 * Las constantes físicas provienen de fuentes estándar; los valores de las
 * unidades del juego (amenazas e interceptores) son FICTICIOS, elegidos por
 * diseño y balance del juego (ver documento de referencia).
 * ========================================================================== */
(function (G) {
  'use strict';
  const CH = (G.CH = G.CH || {});

  // t: 'n' número (por defecto) | 's' selección
  const PARAMETROS = [
    // ---------------- Simulación ----------------
    { k: 'modo', g: 'Simulación', n: 'Modo de simulación', s: '—', u: '—', v: 'estocastico', t: 's',
      op: [['estocastico', 'Estocástico'], ['deterministico', 'Determinístico']] },
    { k: 'semilla', g: 'Simulación', n: 'Semilla del generador', s: 'seed', u: '—', v: 20261120, min: 0, max: 4294967295, p: 1 },
    { k: 'dt', g: 'Simulación', n: 'Paso de integración', s: 'Δt', u: 's', v: 0.02, min: 0.002, max: 0.1, p: 0.002 },
    { k: 'integrador', g: 'Simulación', n: 'Método de integración', s: '—', u: '—', v: 'rk4', t: 's',
      op: [['rk4', 'Runge–Kutta 4'], ['euler', 'Euler explícito']] },
    { k: 't_max', g: 'Simulación', n: 'Tiempo máximo simulado', s: 't_max', u: 's', v: 400, min: 60, max: 1200, p: 10 },
    { k: 'dt_pred', g: 'Simulación', n: 'Paso de la predicción de trayectoria', s: 'Δt_p', u: 's', v: 0.5, min: 0.05, max: 2, p: 0.05 },

    // ---------------- Ambiente ----------------
    { k: 'g', g: 'Ambiente', n: 'Aceleración de la gravedad', s: 'g', u: 'm/s²', v: 9.80665, min: 9.7, max: 9.9, p: 0.00001 },
    { k: 'rho0', g: 'Ambiente', n: 'Densidad del aire al nivel del mar', s: 'ρ₀', u: 'kg/m³', v: 1.225, min: 1.1, max: 1.3, p: 0.001 },
    { k: 'H_rho', g: 'Ambiente', n: 'Altura de escala de la atmósfera', s: 'H', u: 'm', v: 8434, min: 7000, max: 10000, p: 1 },
    { k: 'R_e', g: 'Ambiente', n: 'Radio terrestre medio', s: 'R_T', u: 'm', v: 6371000, min: 6350000, max: 6400000, p: 1000 },
    { k: 'k_ref', g: 'Ambiente', n: 'Factor de tierra efectiva (refracción)', s: 'k', u: '—', v: 1.3333, min: 1, max: 2, p: 0.0001 },
    { k: 'viento_c', g: 'Ambiente', n: 'Escala Weibull del viento', s: 'c_w', u: 'm/s', v: 8, min: 0, max: 25, p: 0.1 },
    { k: 'viento_k', g: 'Ambiente', n: 'Forma Weibull del viento', s: 'k_w', u: '—', v: 2, min: 1, max: 4, p: 0.1 },
    { k: 'viento_det', g: 'Ambiente', n: 'Viento nominal (modo determinístico)', s: 'W̄', u: 'm/s', v: 7.1, min: 0, max: 25, p: 0.1 },
    { k: 'viento_dir_det', g: 'Ambiente', n: 'Rumbo nominal del viento (hacia)', s: 'ψ_w', u: '°', v: 270, min: 0, max: 360, p: 1 },
    { k: 'alfa_cizalla', g: 'Ambiente', n: 'Exponente de cizalladura del viento', s: 'α_w', u: '—', v: 0.11, min: 0, max: 0.3, p: 0.01 },
    { k: 'sigma_rafaga', g: 'Ambiente', n: 'Desviación de las ráfagas', s: 'σ_g', u: 'm/s', v: 1.5, min: 0, max: 6, p: 0.1 },
    { k: 'tau_rafaga', g: 'Ambiente', n: 'Tiempo de correlación de ráfagas', s: 'τ_g', u: 's', v: 10, min: 1, max: 60, p: 1 },
    { k: 'Hs_mediana', g: 'Ambiente', n: 'Altura significativa de ola (mediana)', s: 'H_s', u: 'm', v: 1.25, min: 0, max: 6, p: 0.05 },
    { k: 'Hs_sigma_ln', g: 'Ambiente', n: 'Dispersión lognormal de H_s', s: 'σ_ln', u: '—', v: 0.35, min: 0, max: 1, p: 0.01 },
    { k: 'T_ola', g: 'Ambiente', n: 'Periodo de ola', s: 'T_p', u: 's', v: 6, min: 2, max: 15, p: 0.5 },
    { k: 'lambda_fa0', g: 'Ambiente', n: 'Tasa base de falsas alarmas', s: 'λ₀', u: '1/barrido', v: 0.4, min: 0, max: 5, p: 0.05 },
    { k: 't_falsa', g: 'Ambiente', n: 'Permanencia de un track falso', s: 't_fa', u: 's', v: 2, min: 0.5, max: 10, p: 0.5 },
    { k: 'k_clutter', g: 'Ambiente', n: 'Severidad del clutter por metro de ola', s: 'k_c', u: '1/m', v: 0.15, min: 0, max: 0.5, p: 0.01 },
    { k: 'c_clutter_max', g: 'Ambiente', n: 'Pérdida máxima de P_d por clutter', s: 'c_max', u: '—', v: 0.5, min: 0, max: 0.9, p: 0.05 },
    { k: 'h_clutter', g: 'Ambiente', n: 'Altura de decaimiento del clutter', s: 'h_c', u: 'm', v: 15, min: 1, max: 100, p: 1 },

    // ---------------- Buque y radar ----------------
    { k: 'v_buque', g: 'Buque y radar', n: 'Velocidad del buque', s: 'v_b', u: 'm/s', v: 5, min: 0, max: 15, p: 0.5 },
    { k: 'rumbo_buque', g: 'Buque y radar', n: 'Rumbo del buque', s: 'ψ_b', u: '°', v: 0, min: 0, max: 360, p: 1 },
    { k: 'h_mastil', g: 'Buque y radar', n: 'Altura de la antena del radar', s: 'h_r', u: 'm', v: 25, min: 5, max: 50, p: 1 },
    { k: 'R_ref', g: 'Buque y radar', n: 'Alcance de referencia (σ = 1 m²)', s: 'R_ref', u: 'm', v: 80000, min: 10000, max: 250000, p: 1000 },
    { k: 'R_inst', g: 'Buque y radar', n: 'Alcance instrumentado máximo', s: 'R_inst', u: 'm', v: 100000, min: 10000, max: 300000, p: 1000 },
    { k: 'T_barrido', g: 'Buque y radar', n: 'Periodo de barrido de la antena', s: 'T_s', u: 's', v: 1, min: 0.25, max: 5, p: 0.05 },
    { k: 'Pd0', g: 'Buque y radar', n: 'Probabilidad de detección nominal', s: 'P_d0', u: '—', v: 0.9, min: 0.1, max: 1, p: 0.01 },
    { k: 'sigma_r', g: 'Buque y radar', n: 'Error de medida en distancia', s: 'σ_r', u: 'm', v: 15, min: 0, max: 100, p: 1 },
    { k: 'sigma_ang', g: 'Buque y radar', n: 'Error de medida angular', s: 'σ_θ', u: '°', v: 0.1, min: 0, max: 2, p: 0.01 },
    { k: 'k_ola_ang', g: 'Buque y radar', n: 'Aumento del error angular por metro de ola', s: 'k_θ', u: '1/m', v: 0.3, min: 0, max: 2, p: 0.05 },
    { k: 'C_track', g: 'Buque y radar', n: 'Capacidad de tracks simultáneos', s: 'C_trk', u: 'tracks', v: 20, min: 1, max: 100, p: 1 },
    { k: 'n_conf', g: 'Buque y radar', n: 'Detecciones necesarias para evaluar', s: 'n_conf', u: '—', v: 3, min: 2, max: 10, p: 1 },
    { k: 'n_perdida', g: 'Buque y radar', n: 'Barridos fallidos para perder el track', s: 'n_perd', u: '—', v: 4, min: 1, max: 20, p: 1 },
    { k: 'alfa_f', g: 'Buque y radar', n: 'Ganancia α del filtro de seguimiento', s: 'α', u: '—', v: 0.5, min: 0.05, max: 1, p: 0.05 },
    { k: 'beta_f', g: 'Buque y radar', n: 'Ganancia β del filtro de seguimiento', s: 'β', u: '—', v: 0.1, min: 0.01, max: 1, p: 0.01 },
    { k: 'h_umbral_ras', g: 'Buque y radar', n: 'Altura máxima del perfil rasante', s: 'h_ras*', u: 'm', v: 100, min: 10, max: 500, p: 10 },

    // ---------------- Control de fuego ----------------
    { k: 'R_eval', g: 'Control de fuego', n: 'Radio de la zona defendida (evaluación)', s: 'R_def', u: 'm', v: 300, min: 50, max: 2000, p: 10 },
    { k: 'R_letal', g: 'Control de fuego', n: 'Radio de daño sobre el buque', s: 'R_dañ', u: 'm', v: 150, min: 20, max: 1000, p: 10 },
    { k: 'tau_fc', g: 'Control de fuego', n: 'Latencia del control de fuego', s: 'τ_fc', u: 's', v: 2, min: 0, max: 10, p: 0.1 },
    { k: 'TTI_min', g: 'Control de fuego', n: 'Umbral mínimo de tiempo al impacto', s: 'TTI_min', u: 's', v: 6, min: 0, max: 30, p: 0.5 },
    { k: 'T_fc', g: 'Control de fuego', n: 'Periodo del ciclo de decisión', s: 'T_fc', u: 's', v: 0.1, min: 0.02, max: 1, p: 0.02 },
    { k: 'R_pip_max', g: 'Control de fuego', n: 'Alcance máximo del punto de intercepción', s: 'R_PIP', u: 'm', v: 5000, min: 1000, max: 50000, p: 500 },
    { k: 'C_canal', g: 'Control de fuego', n: 'Interceptores en vuelo simultáneos', s: 'C_can', u: '—', v: 6, min: 1, max: 40, p: 1 },
    { k: 'N_int', g: 'Control de fuego', n: 'Inventario de interceptores', s: 'N_int', u: '—', v: 20, min: 0, max: 200, p: 1 },
    { k: 'n_lanz', g: 'Control de fuego', n: 'Número de lanzadores', s: 'n_L', u: '—', v: 2, min: 1, max: 10, p: 1 },
    { k: 't_recarga', g: 'Control de fuego', n: 'Tiempo entre disparos de un lanzador', s: 't_rec', u: 's', v: 1.5, min: 0.1, max: 10, p: 0.1 },

    // ---------------- Interceptor (regla de juego, valores ficticios) ----------------
    { k: 'v_int', g: 'Interceptor (juego)', n: 'Velocidad del interceptor', s: 'v_i', u: 'm/s', v: 600, min: 100, max: 2000, p: 10 },
    { k: 'giro_int', g: 'Interceptor (juego)', n: 'Giro máximo del interceptor', s: 'ω_i', u: '°/s', v: 60, min: 5, max: 360, p: 5 },
    { k: 'R_buscador', g: 'Interceptor (juego)', n: 'Distancia de seguimiento propio', s: 'R_sb', u: 'm', v: 2000, min: 0, max: 10000, p: 100 },
    { k: 'sigma_buscador', g: 'Interceptor (juego)', n: 'Ruido del seguimiento propio', s: 'σ_sb', u: 'm', v: 2, min: 0, max: 50, p: 0.5 },
    { k: 'r_captura', g: 'Interceptor (juego)', n: 'Radio de captura', s: 'r_cap', u: 'm', v: 20, min: 1, max: 200, p: 1 },
    { k: 'p_exito', g: 'Interceptor (juego)', n: 'Probabilidad de éxito al capturar', s: 'p_ex', u: '—', v: 0.7, min: 0, max: 1, p: 0.01 },
    { k: 't_vida', g: 'Interceptor (juego)', n: 'Tiempo máximo de vuelo', s: 't_vida', u: 's', v: 40, min: 5, max: 120, p: 1 },
    { k: 'h_lanz', g: 'Interceptor (juego)', n: 'Altura del lanzador sobre el agua', s: 'h_L', u: 'm', v: 5, min: 0, max: 30, p: 1 },

    // ---------------- Amenazas balísticas (ficticias) ----------------
    { k: 'm_bal', g: 'Amenaza balística', n: 'Masa del proyectil', s: 'm_b', u: 'kg', v: 50, min: 1, max: 2000, p: 1 },
    { k: 'd_bal', g: 'Amenaza balística', n: 'Diámetro del proyectil', s: 'd_b', u: 'm', v: 0.12, min: 0.02, max: 1, p: 0.01 },
    { k: 'Cd_bal', g: 'Amenaza balística', n: 'Coeficiente de arrastre', s: 'C_D', u: '—', v: 0.4, min: 0, max: 1.5, p: 0.01 },
    { k: 'rcs_bal', g: 'Amenaza balística', n: 'Sección radar equivalente', s: 'σ_b', u: 'm²', v: 0.05, min: 0.001, max: 10, p: 0.005 },
    { k: 'elev_bal', g: 'Amenaza balística', n: 'Ángulo de lanzamiento', s: 'θ_0', u: '°', v: 45, min: 15, max: 75, p: 1 },
    { k: 'R_bal_min', g: 'Amenaza balística', n: 'Distancia mínima de lanzamiento', s: 'R_b,min', u: 'm', v: 15000, min: 3000, max: 60000, p: 500 },
    { k: 'R_bal_max', g: 'Amenaza balística', n: 'Distancia máxima de lanzamiento', s: 'R_b,max', u: 'm', v: 30000, min: 3000, max: 60000, p: 500 },
    { k: 'sigma_punteria', g: 'Amenaza balística', n: 'Dispersión de puntería por eje', s: 'σ_a', u: 'm', v: 150, min: 0, max: 2000, p: 10 },
    { k: 'desvio_det', g: 'Amenaza balística', n: 'Desvío de las inocuas (modo determinístico)', s: 'δ_det', u: 'm', v: 750, min: 0, max: 5000, p: 50 },
    { k: 'sigma_v0', g: 'Amenaza balística', n: 'Dispersión relativa de la velocidad inicial', s: 'σ_v0', u: '—', v: 0.005, min: 0, max: 0.05, p: 0.001 },
    { k: 'sigma_elev', g: 'Amenaza balística', n: 'Dispersión del ángulo de lanzamiento', s: 'σ_θ0', u: '°', v: 0.3, min: 0, max: 3, p: 0.05 },

    // ---------------- Amenazas rasantes (ficticias) ----------------
    { k: 'm_ras', g: 'Amenaza rasante', n: 'Masa de la amenaza rasante', s: 'm_r', u: 'kg', v: 120, min: 10, max: 2000, p: 5 },
    { k: 'd_ras', g: 'Amenaza rasante', n: 'Diámetro de la amenaza rasante', s: 'd_r', u: 'm', v: 0.25, min: 0.05, max: 1.5, p: 0.01 },
    { k: 'Cd_ras', g: 'Amenaza rasante', n: 'Coeficiente de arrastre rasante', s: 'C_D,r', u: '—', v: 0.35, min: 0, max: 1.5, p: 0.01 },
    { k: 'v_ras', g: 'Amenaza rasante', n: 'Velocidad respecto al aire', s: 'v_r', u: 'm/s', v: 220, min: 50, max: 700, p: 5 },
    { k: 'h_ras', g: 'Amenaza rasante', n: 'Altura de vuelo', s: 'h_r,v', u: 'm', v: 5, min: 1, max: 100, p: 1 },
    { k: 'rcs_ras', g: 'Amenaza rasante', n: 'Sección radar equivalente', s: 'σ_r', u: 'm²', v: 0.1, min: 0.001, max: 10, p: 0.005 },
    { k: 'R_ras_min', g: 'Amenaza rasante', n: 'Distancia mínima de lanzamiento', s: 'R_r,min', u: 'm', v: 30000, min: 3000, max: 80000, p: 500 },
    { k: 'R_ras_max', g: 'Amenaza rasante', n: 'Distancia máxima de lanzamiento', s: 'R_r,max', u: 'm', v: 40000, min: 3000, max: 80000, p: 500 },
    { k: 'giro_ras', g: 'Amenaza rasante', n: 'Giro máximo de la amenaza rasante', s: 'ω_r', u: '°/s', v: 5, min: 0, max: 60, p: 0.5 },
    { k: 'R_casco', g: 'Amenaza rasante', n: 'Distancia de impacto con el casco', s: 'R_c', u: 'm', v: 40, min: 5, max: 300, p: 5 },

    // ---------------- Saturación del ataque ----------------
    { k: 'N_a', g: 'Saturación', n: 'Número de amenazas por oleada', s: 'N_a', u: '—', v: 10, min: 1, max: 60, p: 1 },
    { k: 'dt_a', g: 'Saturación', n: 'Intervalo entre lanzamientos', s: 'Δt_a', u: 's', v: 3, min: 0, max: 60, p: 0.5 },
    { k: 'f_rasante', g: 'Saturación', n: 'Fracción de amenazas rasantes', s: 'f_r', u: '—', v: 0.3, min: 0, max: 1, p: 0.05 },
    { k: 't_inicio', g: 'Saturación', n: 'Instante del primer lanzamiento', s: 't_0', u: 's', v: 5, min: 0, max: 60, p: 1 },
    { k: 'sector_centro', g: 'Saturación', n: 'Rumbo central del sector de ataque', s: 'ψ_a', u: '°', v: 90, min: 0, max: 360, p: 1 },
    { k: 'sector_ancho', g: 'Saturación', n: 'Ancho del sector de ataque', s: 'Δψ_a', u: '°', v: 60, min: 0, max: 360, p: 1 },
    { k: 'impactos_hundimiento', g: 'Saturación', n: 'Impactos que dejan fuera de combate al buque', s: 'n_hund', u: '—', v: 1, min: 1, max: 10, p: 1 },
  ];

  function porDefecto() {
    const o = {};
    for (const p of PARAMETROS) o[p.k] = p.v;
    return o;
  }

  CH.config = { PARAMETROS, porDefecto };
})(typeof globalThis !== 'undefined' ? globalThis : this);
