# Batalla Naval — Simulación de la Cúpula de Hierro Naval

Taller final de **Simulación por Computador** — Universidad Pedagógica y Tecnológica de Colombia (UPTC), Ingeniería de Sistemas y Computación.  
Docente: **Juan Camilo González Silva**.  
Integrantes: **Laura Malagón** y **Andrea Osorio**.

Simulador computacional en tiempo discreto-continuo con tres subsistemas integrados (**defensa, ataque y ambiente**), modo determinístico y estocástico con semilla reproducible (`xoshiro128**`), máquina de estados explícita por amenaza, visualización 3D en tiempo real, validación determinística frente a soluciones analíticas y análisis de Monte Carlo con intervalos de confianza de Wilson al 95 %.

> Los valores de las amenazas y de los interceptores son **ficticios**: corresponden a reglas y parámetros de diseño para el balance de la simulación, mientras las constantes físicas y atmosféricas siguen referencias estándar.

---

## 1. Requisitos del sistema

| Requisito | Detalle |
|---|---|
| Sistema operativo | Windows 10/11, macOS 12 o posterior, o Linux de escritorio |
| Navegador | Google Chrome, Microsoft Edge o Firefox (2022+) con WebGL activo (incluido por defecto). Si el equipo no cuenta con WebGL, la aplicación activa automáticamente el tablero 2D con exactamente el mismo motor |
| Memoria | 4 GB de RAM |
| Instalación / IDE | **Ninguna.** No requiere IDE, compilador, servidor ni conexión a internet |

Para regenerar resultados y figuras (opcional): Node.js 18+ y Python 3.10+ con `matplotlib`, `numpy` y `scipy`.

---

## 2. Ejecución (sin IDE ni compilación)

1. Descomprimir o copiar la carpeta del proyecto en cualquier ubicación de una máquina limpia.
2. Hacer doble clic sobre **`index.html`** en cualquier sistema operativo, o abrir la versión publicada en [proyectosimulacion-seven.vercel.app](https://proyectosimulacion-seven.vercel.app/).
3. Pulsar **Iniciar** en la barra de reproducción, o abrir **Escenario → Modo demo** para cargar el escenario curado de sustentación.
4. Recorrer las seis vistas de la barra superior (sección 5).

No requiere servidor ni compilación: `three.bundle.js` y las tipografías (`fonts/`) están empaquetados localmente.

---

## 3. Configuración externa (sin recompilar)

Todos los parámetros de simulación, ambiente, buque/radar, control de fuego, interceptor, amenazas balísticas/rasantes y saturación se pueden modificar **sin recompilar** de dos formas:

1. **Desde la interfaz (Observatorio → Cuaderno de simulación → `Parámetros`)**: editar cualquier valor, pulsar **Aplicar y reiniciar**, o usar **Exportar JSON** / **Importar JSON**.
2. **Archivo externo [`config.json`](config.json)**: contiene la configuración nominal completa. Lo leen automáticamente los scripts de experimentos (`tools/experimentos.js`) y la aplicación web cuando se sirve vía HTTP (`http://`); en apertura directa `file://` se carga con **Importar JSON** seleccionando `config.json`.

---

## 4. Modos de ejecución

| Modo | Ubicación en la interfaz | Propósito |
|---|---|---|
| **Demo (Sustentación)** | `Escenario → Modo demo` | Escenario reproducible (`estocastico`, semilla `20261120`, `N_a = 10`, velocidad `×10`) que muestra detección, evaluación, interceptación, fallo y re-enganche |
| **Determinístico** | `Escenario → Modo → Determinístico` | Apaga ruido radar, clutter, ráfagas y aleatoriedad ambiental; resultados 100 % fijos por corrida |
| **Estocástico** | `Escenario → Modo → Estocástico` | Activa viento Weibull + ráfagas Ornstein–Uhlenbeck, oleaje lognormal y clutter Poisson con semilla reproducible |
| **Monte Carlo y Sensibilidad** | Vista `Experimentos → Ejecución interactiva` | Ejecuta `N ≥ 10` (hasta `5000`) corridas para `N_a = 5, 10, 20`, calcula IC 95 % de Wilson, tasa de neutralización, comparación determinística y curvas de sensibilidad |
| **Validación Analítica** | Vista `Validación → Reejecutar validación` | Compara en vivo RK4 vs. Euler frente a soluciones analíticas (tiro parabólico en vacío y caída con arrastre cuadrático) |

---

## 5. Navegación del laboratorio (seis vistas)

| Vista | Responsabilidad científica | Contenido principal |
|---|---|---|
| **Observatorio** | Observar la corrida en tiempo real | Escena 3D con siete cámaras más la vista **Puente** (interior del puente de mando con instrumentos alimentados por el motor), explosiones y salpicaduras disparadas por eventos reales, capa táctica opcional, contador de FPS opcional y cuaderno con Telemetría, **Ficha de la corrida** (exportable en JSON y CSV), Entidades y Parámetros |
| **Modelo matemático** | Estudiar el modelo | Matriz integral de variables (38 de la Tabla 2, 8 adicionales del código y 88 parámetros) con búsqueda, filtros, orden, paginación y exportación; 22 ecuaciones en notación matemática con símbolos, supuestos, referencias y ubicación en el código; visualizaciones didácticas independientes de la configuración activa; máquina de estados T1–T18; procedencia A–D, supuestos, figuras y referencias |
| **Experimentos** | Interpretar resultados | Monte Carlo oficial N = 1000 con su registro (semillas, configuración, método y archivos), barras con IC de Wilson, convergencia, histograma de impactos y diagramas de caja; comparación determinística frente a estocástica; sensibilidad oficial; comparación ambiental auxiliar N = 300; ejecución interactiva con un registro de sesión **separado** de los resultados oficiales |
| **Validación** | Verificar los métodos numéricos | Curvas analíticas y numéricas superpuestas de posición y velocidad, errores en el tiempo, convergencia log-log con los puntos reales, tabla con error absoluto, relativo, orden local y orden observado con interpretación automática, costo computacional y estudio del paso del simulador |
| **Ambiente** | Contrastar con datos históricos | Estación NOAA NDBC 42058 (13/04/2023–31/12/2023), comparación de procedencia, series horarias, histogramas y distribuciones acumuladas con ajustes MLE y de escenario, rosa de los vientos, diagramas de caja mensuales y efecto en la simulación |
| **Bitácora** | Trazabilidad | Eventos reales del motor clasificados por categoría y regla T1–T18, filtros, búsqueda, metadatos de la corrida y exportación CSV y JSON |

Cambiar de vista no pausa ni reinicia la corrida: el encabezado de cada vista muestra su estado. Cada vista tiene una dirección propia (`index.html#modelo`, `#experimentos`, `#validacion`, `#ambiente`, `#bitacora`).

---

## 6. Corrida de ejemplo

1. Abrir `index.html` y pulsar **Modo Demo** (semilla `20261120`, `N_a = 10`, modo Estocástico, velocidad `×10`).
2. En la escena 3D (cuadrícula naval `A–J × 1–10`, buque al centro, anillos de zona defendida, intercepción 5 km, horizonte rasante ~29,9 km y cobertura balística ~37,8 km) aparecen las amenazas desde `t = 5 s`.
3. Se distinguen visualmente amenazas balísticas (conos en arco) y rasantes (misiles horizontales a `5 m` sobre el mar), marcadores azules de **detección**, trayectoria predicha, **PIP** y línea de guiado del interceptor, destello y marcador naranja `↺` de **fallo**, **re-enganche** y marcadores finales de neutralización/impacto.
4. **Resultado esperado con la semilla `20261120`:** el buque sobrevive con **8** amenazas neutralizadas, **2** impactos inocuos en el mar, **0** impactos letales, **10** interceptores lanzados y **2** fallos de captura seguidos de **2** re-enganches exitosos.
5. Al cambiar a modo **Determinístico** (`N_a = 10`), el buque sobrevive con **9** neutralizadas y **1** impacto inocuo.
6. En la vista **Experimentos → Monte Carlo oficial** (`N = 1000` corridas por nivel), los resultados de referencia son: `N_a = 5 → 96,2 %`, `N_a = 10 → 91,1 %` y `N_a = 20 → 21,3 %` de supervivencia.

---

## 7. Arquitectura y estructura del código fuente

```text
index.html                         Interfaz web principal (escena 3D + panel de control)
config.json                        Configuración externa editable en JSON
LEEME.md                           Manual de ejecución y solución de problemas
css/estilos.css                    Estilos de la interfaz
css/observatorio3d.css             Estilos del visor 3D (puente, FPS, pantalla completa)
css/laboratorio.css                Estilos de las vistas científicas
fonts/                             Tipografías incluidas localmente (OFL)
js/
├── rng.js                         Generador xoshiro128** (splitmix32) y distribuciones
├── config.js                      Catálogo declarativo de parámetros, rangos y unidades
├── fisica.js                      Atmósfera ρ(z), cizalladura, horizonte, derivBalistica, derivRasante, RK4 y Euler
├── motor.js                       Motor de simulación + tabla formal CH.TRANSICIONES (FSM)
├── montecarlo.js                  Corridas por lotes e intervalo de confianza de Wilson
├── escena3d.js                    Presentación 3D en Three.js (solo lectura del motor)
├── buque.js, ambiente.js          Fragata procedural, océano, cielo e iluminación
├── acabado_marino.js              Materiales y acabado del océano y del casco
├── texturas_marinas.js            Cielo CC0 (Poly Haven) y normales del agua embebidos
├── efectos_marinos.js             Explosiones, humo y salpicaduras disparadas por eventos del motor
├── puente_mando.js                Interior del puente de mando con instrumentos del motor
├── datos_laboratorio.js           Resultados oficiales y serie NOAA empaquetados (generado)
├── lab/                           Vistas científicas: nucleo, graficas, vista_modelo, vista_experimentos,
│                                  vista_validacion, vista_ambiente, vista_bitacora y navegacion
├── render.js                      Minimapa y respaldo 2D sin WebGL
├── graficos.js                    Gráficos SVG (Monte Carlo, sensibilidad, validación)
├── interfaz.js                    Controlador de eventos, estadísticas en tiempo real y validación
└── vendor/three.bundle.js         Three.js 0.158 empaquetado localmente (MIT)
tools/
├── cargar.js                      Cargador de módulos para Node.js + config.json
├── analizar_boya.py               Procesa serie histórica real NOAA NDBC 42058
├── experimentos.js                Generación reproducible de resultados CSV/JSON
├── empaquetar_laboratorio.js      Empaqueta resultados/ y la serie NOAA en js/datos_laboratorio.js
├── figuras.py                     Generación de figuras estadísticas (matplotlib)
└── render_diagramas.py            Diagramas vectoriales de arquitectura, estados y control de fuego
datos/                             Serie histórica oficial NOAA NDBC 42058 (42058h2023.txt.gz, 13/04/2023–31/12/2023)
resultados/                        Datos reales CSV y JSON producidos por experimentos.js
figuras/                           Figuras y diagramas científicos (también en la vista Modelo matemático)
```

---

## 8. Reproducción de validación, Monte Carlo y figuras

```bash
python tools/analizar_boya.py       # procesa datos/42058h2023.txt.gz → resultados/boya_42058_resumen.json
node tools/experimentos.js todo     # validación, determinístico, Monte Carlo (N=1000), curva y sensibilidad
node tools/experimentos.js boya     # comparación escenario base vs ajuste Boya NDBC 42058
python tools/render_diagramas.py    # diagramas de arquitectura, máquina de estados y control de fuego
python tools/figuras.py             # figuras científicas desde resultados/
node tools/empaquetar_laboratorio.js # actualiza js/datos_laboratorio.js para las vistas científicas
```

---

## 9. Solución de problemas comunes

| Problema | Causa probable | Solución |
|---|---|---|
| No aparece la vista 3D y se muestra el tablero 2D | WebGL desactivado o GPU no disponible | La simulación funciona de forma idéntica en el tablero 2D; para activar 3D habilitar aceleración por hardware en el navegador |
| Editar `config.json` no se refleja al abrir `index.html` con doble clic | Restricción CORS del navegador sobre protocolo `file://` | Ir a la pestaña **Parámetros → Importar JSON** y seleccionar `config.json` (o abrir mediante un servidor HTTP local) |
| El lote de Monte Carlo con `1000` corridas demora varios segundos | Ejecución por bloques de 40 ms para mantener fluida la interfaz | Esperar a que la barra de progreso complete el 100 %; para pruebas rápidas usar `100` o `200` corridas |
| El botón `Seguimiento` no mueve la cámara | No hay una amenaza en vuelo seleccionada | Hacer clic sobre una amenaza en la escena 3D, en la carta o en la tabla de Entidades antes de activar `Seguimiento` |
| Las vistas científicas no muestran gráficas | Falta `js/datos_laboratorio.js` | Ejecutar `node tools/empaquetar_laboratorio.js` y recargar la página |
| Una ejecución interactiva no coincide con el resultado oficial | Diseño distinto (N, semillas o parámetros) | Usar `Cargar diseño del estudio oficial` con la configuración por defecto; el registro indica si coincide exactamente |
| La corrida se detiene al cambiar de pestaña del navegador | El controlador pausa el avance cuando la pestaña está oculta | Comportamiento previsto. Cambiar entre las vistas internas no detiene la corrida |

---

## 10. Recursos y licencias

| Recurso | Origen | Licencia |
|---|---|---|
| Cielo panorámico *Kloppenheim 06 (Pure Sky)* (`js/texturas_marinas.js`) | Greg Zaal, edición del cielo de Jarod Guest, [Poly Haven](https://polyhaven.com/a/kloppenheim_06_puresky) | [CC0](https://polyhaven.com/license) |
| Three.js 0.158 (`js/vendor/three.bundle.js`) | three.js authors | MIT (`js/vendor/LICENSE-three.txt`) |
| IBM Plex Sans y Saira Stencil One (`fonts/`) | IBM; The Saira Stencil Project Authors (Omnibus-Type) | SIL Open Font License (`fonts/OFL-*.txt`) |
| Serie histórica NOAA NDBC 42058 (`datos/`) | NOAA National Data Buoy Center | Datos públicos del gobierno de EE. UU. |

El buque, el océano, los efectos y los instrumentos del puente se generan por código; no usan modelos ni texturas externas adicionales.

---

## 11. Declaración de transparencia sobre uso de IA

Este proyecto contó con apoyo de herramientas de inteligencia artificial generativa para la auditoría del código, la formalización de la tabla de transiciones (`FAL` / re-enganche), la extensión de la dinámica ODE para trayectorias rasantes, mejoras en la visualización 3D y la automatización de tablas/documentos PDF a partir de los resultados ejecutados.

En la fase de interfaz se usaron dos asistentes con responsabilidades separadas. **Codex (modelo GPT-6.2-Astra)** generó la capa visual del Observatorio: fragata procedural, océano, iluminación, explosiones, salpicaduras, vista Puente y cámaras (`js/buque.js`, `js/ambiente.js`, `js/acabado_marino.js`, `js/efectos_marinos.js`, `js/puente_mando.js`, `js/escena3d.js`, `css/observatorio3d.css`). **Claude (modelo Claude Opus 5.5)** orquestó el trabajo y generó las vistas científicas, el sistema de gráficas y el empaquetado de datos (`js/lab/`, `tools/empaquetar_laboratorio.js`, `css/laboratorio.css`). Ninguno modificó el motor ni los resultados. La verificación consistió en: (1) comparar los SHA-256 de los archivos científicos antes y después; (2) ejecutar `node tools/verificar.js` tras cada fase, con salida idéntica a la línea base; (3) comprobar que `tools/empaquetar_laboratorio.js` reproduce exactamente los conteos y medias de `resultados/boya_42058_resumen.json`; (4) comprobar que las curvas de validación del navegador reproducen los errores de `resultados/validacion_arrastre.csv` con diferencia cero y que el esquema del Monte Carlo interactivo reproduce 962 de 1000 sobrevivientes en N_a = 5; y (5) abrir la aplicación en un navegador automatizado a 1366 × 768, 1920 × 1080 y 2560 × 1440 sin errores de consola. Las interpretaciones escritas junto a las gráficas se contrastaron con los datos y se corrigieron cuando no coincidían. Todo el código y los resultados experimentales fueron verificados mediante pruebas de validación analítica (`RK4` vs. `Euler`), corridas determinísticas y ejecuciones reales de Monte Carlo por las integrantes **Laura Malagón** y **Andrea Osorio**, quienes comprenden y pueden defender técnicamente cada componente del sistema.
