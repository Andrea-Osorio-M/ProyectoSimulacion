# Guía de Sustentación en Vivo (≤ 15 min) — Batalla Naval

**Integrantes:** Laura Malagón y Andrea Osorio  
**Docente:** Juan Camilo González Silva  
**Asignatura:** Simulación por Computador — UPTC

---

## 1. Lista de verificación previa

- Abrir `Ejecutar_Batalla_Naval.bat` (o `index.html` directo en Edge/Chrome).
- Tener abiertos los PDF: `Documento_Referencia_Batalla_Naval.pdf` y `LEEME.pdf`.
- Verificar que la pantalla esté al 100 % de zoom para visualizar los indicadores superiores, la escena 3D y el panel lateral simultáneamente.

---

## 2. Guión cronometrado (14 minutos)

| Tiempo | Qué demostrar | Cómo hacerlo en vivo |
|---|---|---|
| **0:00 – 1:30** | **Inicio independiente y Escenario 3D** | Abrir `index.html` sin IDE. Explicar cuadrícula `A–J × 1–10`, buque al centro, haz del radar, anillos (`R_eval`, `R_PIP = 5 km`, horizonte rasante `29,9 km`, radar balístico `37,8 km`) y la leyenda de estados. |
| **1:30 – 3:30** | **Modo Determinístico** | En cabecera elegir `Modo → Determinístico`, `Amenazas = 10` y pulsar **Iniciar** (`×10`). Mostrar que no hay clutter ni ráfagas, `p_ex = 0,70 ≥ 0,5` siempre acierta, y el buque sobrevive con **9 neutralizadas y 1 impacto inocuo**. |
| **3:30 – 7:00** | **Modo Demo / Estocástico, FSM, Fallo y Re-enganche** | Pulsar **Modo Demo** (`Estocástico`, semilla `20261120`, `N_a = 10`). Seleccionar la amenaza **6** (o usar **Avanzar 1 s**) y abrir la pestaña **Amenazas**: mostrar `ESP → ND → RAS` (marcador azul de detección) `→ EVA` (trayectoria predicha y `TTI`) `→ ENG` (línea de guiado y PIP) `→ FAL` (destello/marcador naranja `↺` por captura fallida) `→ ENG` (re-enganche) `→ NEU` (marcador verde). Mostrar diferencia entre balísticas (arco con gravedad y arrastre) y rasantes (a 5 m sobre el agua). |
| **7:00 – 9:00** | **Cambio de parámetros sin recompilar** | Ir a **Parámetros**, cambiar *Latencia del control de fuego* (`τ_fc = 5 s`) o *Inventario* (`N_int = 12`), pulsar **Aplicar y reiniciar** y observar el impacto en el veredicto. Mostrar `config.json`. |
| **9:00 – 11:30** | **Validación Analítica y Monte Carlo** | Ir a **Validación → Ejecutar validación analítica** (mostrar error RK4 orden ~4,00 vs Euler orden ~1,00 y justificar `Δt = 0,02 s`). Ir a **Monte Carlo**, correr `200` corridas para `5, 10, 20`, mostrar IC 95 % de Wilson, tasa de neutralización y comparación frente al resultado determinístico. |
| **11:30 – 14:00** | **Resultados `N = 1000` y Sensibilidad** | Mostrar las cifras finales del documento (`N_a=5: 96,2 %`, `N_a=10: 91,1 %`, `N_a=20: 21,3 %`) y explicar por qué `N_int` y `p_ex` dominan bajo saturación extrema (`N_a=20`). |

---

## 3. Preguntas frecuentes del docente y respuestas exactas

1. **Ecuaciones, arrastre y variables:** Ambas amenazas integran `dr/dt = v, dv/dt = a` en `js/fisica.js`. Las balísticas usan gravedad `-g` y arrastre cuadrático `½ ρ(z) C_D A |v_rel| v_rel`; las rasantes integran arrastre, gravedad `-g`, empuje regulador de `v_ras = 220 m/s`, sustentación estabilizadora de `h_ras = 5 m` y giro acotado `ω_r = 5 °/s`. La matriz D1 documenta **38 variables** trazadas 1:1 al código.
2. **RK4 vs. Euler y Δt:** RK4 alcanza orden observado `4,001` frente a `1,002` de Euler en caída con arrastre. Con `Δt = 0,02 s` el error absoluto en caída es `< 3×10⁻⁹ m` y la supervivencia Monte Carlo ya converge frente a `Δt = 0,01 s`.
3. **Radar y TTI:** Verifica cobertura por ecuación radar (`R ≤ min(R_inst, R_ref σ^{1/4})`) y horizonte 4/3 (`√(2k R_T h_r) + √(2k R_T z)`). Tras `n_conf = 3` detecciones del filtro `α–β`, calcula `TTI = t_imp − t`; si `TTI < TTI_min (6 s)` descarta el enganche.
4. **Máquina de estados, FAL y re-enganche:** `CH.TRANSICIONES` define **18 reglas explícitas (`T1–T18`)**. Si un interceptor falla (`captura_fallida`, `pasada` o `autodestruccion`) con track activo, transiciona `ENG → FAL (T7)` y el control de fuego re-engancha `FAL → ENG (T9)` en el siguiente ciclo `T_fc = 0,1 s`.
5. **RNG, semilla y distribuciones:** `xoshiro128**` sembrado con `splitmix32` (`js/rng.js`). Los parámetros ambientales de escenario (`Weibull(k=2, c=8)`, `W̄ = 7,1 m/s` media analítica, dirección `270°` = hacia el oeste; oleaje `H_s` ~ `Lognormal(1,25 m; σ_ln=0,35)`, `T_p = 6 s`, cizalladura `α = 0,11` de Hsu et al., 1994) no son datos directos de NOAA, sino parámetros de modelado contrastados y calibrados frente a la serie histórica disponible **NOAA NDBC 42058** (`13/04/2023–31/12/2023`, **37 703** registros de viento y **12 551** de ola en `42058h2023.txt.gz`); falsas alarmas ~ `Poisson(λ_0(1+H_s))` (`Knuth`); detección y espoleta ~ `Bernoulli` (`p_ex = 0,70` hipótesis conservadora de juego ≠ `>90 %` publicado por Rafael).
6. **Monte Carlo, IC de Wilson y supervivencia:** La métrica **supervivencia** representa **`P(buque sobrevive) = P(impactosLetales < n_hund)`** (no supervivencia de amenazas). Se calcula intervalo de confianza de **Wilson al 95 %** usando números aleatorios comunes (`seedBase + i`).
7. **Sensibilidad:** En saturación alta (`N_a = 20`), el inventario `N_int` (`0 % → >80 %` al pasar de 10 a 30) y `p_ex` (`0,5 → 0,9`) dominan la supervivencia, seguidos por la tasa de falsas alarmas `λ_0`, capacidad `C_trk` y radio `r_cap`; para `N_a = 10`, `τ_fc` degrada el margen de intercepción.
