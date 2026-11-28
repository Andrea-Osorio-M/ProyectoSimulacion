# Fase II — Laboratorio científico Batalla Naval

Registro técnico de la transformación del aplicativo en un laboratorio de seis vistas. La intervención es de presentación: el motor, los parámetros, las semillas, los resultados oficiales, los datos NOAA y las pruebas no cambiaron.

## 1. Organización del trabajo

| Responsable | Alcance | Archivos |
|---|---|---|
| **Codex · GPT-6.2-Astra** | Realismo visual del Observatorio: explosiones, salpicaduras y humo disparados por eventos del motor; vista **Puente** con instrumentos vivos; océano sin patrones repetitivos; materiales del buque; horizonte; etiquetas sin solapes; transiciones de cámara; FPS opcional; pantalla completa; suspensión del render 3D cuando el visor no está visible | `js/efectos_marinos.js`, `js/puente_mando.js`, `js/escena3d.js`, `js/buque.js`, `js/ambiente.js`, `css/observatorio3d.css`, sección «Ronda 3» de `MEJORAS_INTERFAZ.md` |
| **Claude · Opus 5.5** | Orquestación, navegación de seis vistas, sistema de gráficas, vistas científicas, empaquetado de datos, integración, verificación y documentación | `js/lab/*`, `js/datos_laboratorio.js`, `tools/empaquetar_laboratorio.js`, `tools/generar_leeme.py`, `css/laboratorio.css`, `index.html`, cambios mínimos en `js/interfaz.js`, `LEEME.md`, `LEEME.pdf` |

Astra trabajó en un *worktree* aislado con propiedad de archivos estricta y sus cambios se integraron después sobre la rama principal. Sus resultados están documentados en `MEJORAS_INTERFAZ.md`, sección «Ronda 3».

Del prompt de la Fase II se tomaron las recomendaciones con valor real para el proyecto. Se descartó lo que no aplicaba o no podía verificarse: no hay rúbrica oficial en el repositorio (ver sección 8), KaTeX se sustituyó por MathML nativo para no añadir dependencias, y el documento de referencia no se regeneró.

## 2. Auditoría inicial

- **Línea base:** `node tools/verificar.js` → VERIFICACION INTEGRAL OK, 88 parámetros, Monte Carlo 96,2 % / 91,1 % / 21,3 %, RK4 = 4,001, Euler = 1,002, 50 IDs. Se registraron los SHA-256 de 26 archivos protegidos.
- **Hallazgos:** Monte Carlo, sensibilidad y validación compartían un mismo cuaderno lateral; la serie NOAA no tenía vista propia; las 12 figuras científicas no se aprovechaban en el aplicativo; la bitácora era una lista con búsqueda textual; `interfaz.js` concentraba responsabilidades; los resultados oficiales no se distinguían de las ejecuciones del usuario.
- **Restricción de integración:** el verificador cuenta los identificadores que `interfaz.js` consulta con `$('#…')`. Todo el código nuevo vive en módulos aparte para conservar exactamente esos 50 identificadores.

## 3. Navegación y arquitectura

| Vista | Responsabilidad | Pestañas |
|---|---|---|
| Observatorio | Observar la corrida | Escena 3D, cuaderno (Telemetría, **Ficha de la corrida**, Entidades, Parámetros) |
| Modelo matemático | Estudiar el modelo | Matriz de variables · Ecuaciones · Visualizaciones didácticas · Máquina de estados · Fuentes y supuestos |
| Experimentos | Interpretar resultados | Monte Carlo oficial (N = 1000) · Determinístico y estocástico · Sensibilidad · Comparación ambiental (N = 300) · Ejecución interactiva |
| Validación | Verificar los métodos numéricos | Caída con arrastre · Tiro en vacío · Convergencia · Tabla y orden observado · Paso del simulador · Reejecutar validación |
| Ambiente | Contrastar con NOAA | Estación y procedencia · Series temporales · Distribuciones · Rosa de los vientos · Variabilidad mensual · Efecto en la simulación |
| Bitácora | Trazabilidad | Metadatos de la corrida, eventos por categoría, tabla filtrable, exportación y flujo en vivo |

- Cambiar de vista no pausa ni reinicia la corrida. El encabezado de cada vista informa su estado y tiempo simulado. Al ocultar el Observatorio, Astra suspende solo el render 3D.
- Cada vista se construye al abrirla por primera vez y tiene dirección propia (`#modelo`, `#experimentos`, …).
- Las hojas originales de Monte Carlo, sensibilidad, validación y bitácora se reubicaron dentro de sus vistas con sus identificadores intactos.
- `interfaz.js` solo cambió en cinco puntos: publica la corrida activa (`CH.simActiva`, `CH.paramsActivos`, evento `ch:nueva-simulacion`), emite `ch:experimento` con tiempo, semilla, N y configuración al terminar Monte Carlo o sensibilidad, limita el cuaderno lateral a sus hojas y actualiza la bitácora en vivo cuando la vista Bitácora está abierta.

## 4. Sistema de gráficas

`js/lab/graficas.js` amplía `js/graficos.js` (que se conserva) con un plano cartesiano reutilizable y una rosa polar, sin dependencias externas.

| Componente | Uso |
|---|---|
| Líneas y series temporales | Convergencia de Monte Carlo, viento, H_s y periodo horarios, curvas analíticas y numéricas |
| Bandas | IC 95 % de Wilson en convergencia, curva de saturación y sensibilidad |
| Barras de error | Supervivencia por nivel, comparación ambiental, paso del simulador |
| Histogramas | Impactos letales, viento, H_s, muestras del generador |
| Diagramas de caja | Interceptores y neutralizadas por nivel, viento y H_s por mes |
| Distribuciones acumuladas | Viento y H_s empíricos frente a Weibull, lognormal y escenario |
| Log-log | Convergencia del error frente a Δt |
| Rosa polar | Rosa de los vientos NDBC 42058 |
| Tablas interactivas | Búsqueda, filtros, orden, paginación y exportación CSV y JSON |

Cada gráfica muestra título, unidades, procedencia, tamaño muestral, interpretación, tooltip, ampliación y exportación SVG y CSV. Se dibuja con el ancho real en píxeles para conservar el tamaño del texto en cualquier resolución.

**Inventario:** 37 gráficas visibles al abrir las 26 pestañas (la sensibilidad dibuja además una curva por cada uno de sus seis parámetros) y 13 tablas interactivas.

## 5. Procedencia de los datos

| Origen | Uso | Tratamiento |
|---|---|---|
| `resultados/*.csv` y `*.json` | Todas las gráficas y tablas oficiales | Transcripción sin recalcular, vía `tools/empaquetar_laboratorio.js` |
| `datos/42058h2023.txt.gz` | Vista Ambiente | Misma limpieza que `analizar_boya.py`; el script comprueba conteos y medias contra `boya_42058_resumen.json` antes de escribir |
| Ajustes MLE de la boya | Curvas Weibull y lognormal | Se transcriben de `boya_42058_resumen.json`; no se vuelven a estimar |
| Motor (`CH.fisica`) | Curvas de validación en el tiempo y visualizaciones didácticas | Mismo código de integración que el motor; reproduce `validacion_arrastre.csv` con diferencia cero |
| Corrida activa | Ficha de la corrida, matriz de variables y bitácora | Lectura de `sim.est`, `sim.eventos` y parámetros activos |
| Ejecuciones del usuario | Registro de la sesión | Marcadas como «Resultados del usuario», separadas de los oficiales |

`js/datos_laboratorio.js` (243 KiB) existe porque el navegador no puede leer archivos con `fetch()` al abrir `index.html` con doble clic. Para regenerarlo: `node tools/empaquetar_laboratorio.js`.

La matriz de variables reúne 38 variables de la Tabla 2, 8 variables adicionales que existen en el código del motor (estado de la amenaza, clasificación, dirección del viento, arfada, error angular, viento instantáneo, IC de Wilson e impactos letales por corrida) y los 88 parámetros de configuración. No se inventaron variables.

## 6. Verificación

| Comprobación | Resultado |
|---|---|
| SHA-256 de los 26 archivos protegidos | 26 de 26 idénticos |
| `git diff` de motor, configuración, resultados, datos, figuras, documento de referencia, sustentación y herramientas originales | Sin cambios |
| `node tools/verificar.js` | VERIFICACION INTEGRAL OK · 88 · 96,2 % / 91,1 % / 21,3 % · RK4 4,001 · Euler 1,002 · 50 IDs |
| Empaquetado NOAA frente al resumen oficial | Conteos, mediana, P5 y P95 coinciden |
| Curvas de validación del navegador frente a `validacion_arrastre.csv` | Diferencia relativa máxima 0 |
| Esquema del Monte Carlo interactivo (N_a = 5, semillas 1000–1999) | 962 sobrevivientes, igual al oficial |
| Navegador automatizado (Edge, `file://`) a 1366 × 768, 1920 × 1080 y 2560 × 1440 | 0 errores de consola, 0 peticiones de red, sin desbordamiento horizontal, 26 pestañas con contenido |
| Servido por HTTP (equivalente a Vercel) | Sin errores; único 404 = `favicon.ico`, que el proyecto nunca tuvo |
| Corrida en segundo plano | La demo avanzó hasta su final (t = 171,04 s) mientras se recorrían las cinco vistas científicas |
| Registro de ejecuciones del usuario | Guarda id, fecha, corridas, semilla, huella de configuración, tiempo medido y resultado |

Durante la integración se corrigieron cuatro defectos encontrados en estas pruebas:
- Un nombre de atributo de la navegación coincidía con el rótulo de cámara del visor, y al cambiar de cámara se borraba la página.
- Dos tablas filtraban por campos que no eran columnas.
- Las gráficas anchas escalaban el texto.
- El humo de las interceptaciones mostraba bordes cuadrados porque el alfa del atlas no llegaba a cero en el borde.

También se corrigieron siete interpretaciones escritas que no coincidían con los datos, entre ellas el umbral de fallo determinístico, el solapamiento de la comparación ambiental y el mes más calmado.

## 7. Rendimiento medido

| Medición | Valor | Fuente |
|---|---|---|
| FPS del Observatorio a 1920 × 1080, RTX 5070 Laptop | 59,6 (bajo) · 60,0 (medio) · 59,9 (alto) · 59,9 (ultra) | Astra, `MEJORAS_INTERFAZ.md` |
| Render 3D con el Observatorio oculto | 0 cuadros adicionales mientras el motor avanzó de 12,08 a 77,90 s | Astra |
| 1000 corridas del motor en Node.js | 18,9 s (≈ 19 ms por corrida) | Verificación de esta fase |
| Monte Carlo interactivo de 80 corridas en Edge | 1,4 s | Registro de la sesión de prueba |

No se midió el uso de CPU, GPU ni memoria por vista.

## 8. Cobertura de criterios

No hay una rúbrica oficial en el repositorio. Esta matriz usa solo los criterios que el documento de referencia nombra explícitamente. El resto queda pendiente de evaluación humana con la rúbrica real.

| Criterio | Apoyo en el aplicativo | Estado |
|---|---|---|
| A1 · Manual de ejecución | `LEEME.md` y `LEEME.pdf` actualizados con la navegación y capturas vigentes | Verificado |
| D1 · Matriz de variables | Vista Modelo → Matriz de variables (134 filas, filtros, exportación) | Verificado |
| D2 · Modelo matemático | Vista Modelo → Ecuaciones (22 ecuaciones con código y referencias) | Verificado |
| D3 · Máquina de estados | Vista Modelo → Máquina de estados (T1–T18 leída del motor) y bitácora por regla | Verificado |
| D4 · Validación del integrador | Vista Validación completa | Verificado |
| D5 · Monte Carlo y sensibilidad | Vista Experimentos completa | Verificado |
| D6, A2–A7 | Sin descripción disponible en el repositorio | Pendiente de evaluación humana |
| S1–S4 · Sustentación | Vistas con dirección propia, ficha exportable, demo reproducible | Parcial: depende de la presentación en vivo |

## 9. Archivos

- **Creados (Claude):** `js/lab/nucleo.js`, `js/lab/graficas.js`, `js/lab/vista_modelo.js`, `js/lab/vista_experimentos.js`, `js/lab/vista_validacion.js`, `js/lab/vista_ambiente.js`, `js/lab/vista_bitacora.js`, `js/lab/navegacion.js`, `js/datos_laboratorio.js`, `css/laboratorio.css`, `tools/empaquetar_laboratorio.js`, `tools/generar_leeme.py`, `docs/evidencias_laboratorio/*.png`, este documento.
- **Creados (Astra):** `js/efectos_marinos.js`, `js/puente_mando.js`, `css/observatorio3d.css`, `docs/evidencias_interfaz/ronda3-*.png`.
- **Modificados:** `index.html`, `js/interfaz.js` (cinco puntos), `js/escena3d.js`, `js/buque.js`, `js/ambiente.js`, `MEJORAS_INTERFAZ.md`, `LEEME.md`, `LEEME.pdf`.
- **Dependencias nuevas:** ninguna en ejecución. Las pruebas usaron `playwright-core` fuera del repositorio.

## 10. Limitaciones pendientes

- `Documento_Referencia_Batalla_Naval.pdf` y su Figura 2 (`figuras/aplicativo.png`) muestran la interfaz anterior. Actualizarlos exige regenerar el documento científico, lo que queda a decisión de las autoras.
- `SUSTENTACION.md` y su PDF aún mencionan la navegación anterior en el guion.
- El Monte Carlo interactivo conserva N = 200 por defecto. El botón «Cargar diseño del estudio oficial» prepara N = 1000, que tarda varios minutos en el navegador.
- La fecha y el tiempo de ejecución de los experimentos oficiales no quedaron registrados en `resultados/`, y así se indica en cada registro.
- El avance científico se pausa cuando la pestaña del navegador queda oculta. Es el comportamiento original del controlador.
- No se verificó el despliegue en Vercel. La prueba HTTP local reproduce un sitio estático equivalente.

## 11. Ejecución

Abrir `index.html` o `Ejecutar_Batalla_Naval.bat`. Para regenerar los datos de las vistas y el manual:

```bash
node tools/empaquetar_laboratorio.js
python tools/generar_leeme.py
node tools/verificar.js
```
