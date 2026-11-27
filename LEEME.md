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

Para regenerar resultados y documentos técnicos (opcional): Node.js 18+ y Python 3.10+ con `matplotlib`, `numpy`, `pillow` y `reportlab`.

---

## 2. Ejecución (sin IDE ni compilación)

1. Descomprimir o copiar la carpeta del proyecto en cualquier ubicación de una máquina limpia.
2. En Windows, hacer doble clic en **`Ejecutar_Batalla_Naval.bat`**, o hacer doble clic directamente sobre **`index.html`** en cualquier sistema operativo.
3. Pulsar **Modo Demo** (para cargar el escenario curado de sustentación) o **Iniciar**.

No requiere servidor ni compilación: `three.bundle.js` y las tipografías (`fonts/`) están empaquetados localmente.

---

## 3. Configuración externa (sin recompilar)

Todos los parámetros de simulación, ambiente, buque/radar, control de fuego, interceptor, amenazas balísticas/rasantes y saturación se pueden modificar **sin recompilar** de dos formas:

1. **Desde la interfaz (pestaña `Parámetros`)**: editar cualquier valor, pulsar **Aplicar y reiniciar**, o usar **Exportar JSON** / **Importar JSON**.
2. **Archivo externo [`config.json`](config.json)**: contiene la configuración nominal completa. Lo leen automáticamente los scripts de experimentos (`tools/experimentos.js`) y la aplicación web cuando se sirve vía HTTP (`http://`); en apertura directa `file://` se carga con **Importar JSON** seleccionando `config.json`.

---

## 4. Modos de ejecución

| Modo | Ubicación en la interfaz | Propósito |
|---|---|---|
| **Demo (Sustentación)** | Botón `Modo Demo` en cabecera | Escenario reproducible (`estocastico`, semilla `20261120`, `N_a = 10`, velocidad `×10`) que muestra detección, evaluación, interceptación, fallo y re-enganche |
| **Determinístico** | Selector `Modo → Determinístico` | Apaga ruido radar, clutter, ráfagas y aleatoriedad ambiental; resultados 100 % fijos por corrida |
| **Estocástico** | Selector `Modo → Estocástico` | Activa viento Weibull + ráfagas Ornstein–Uhlenbeck, oleaje lognormal y clutter Poisson con semilla reproducible |
| **Monte Carlo y Sensibilidad** | Pestaña `Monte Carlo` | Ejecuta `N ≥ 100` (hasta `1000+`) corridas para `N_a = 5, 10, 20`, calcula IC 95 % de Wilson, tasa de neutralización, comparación determinística y curvas de sensibilidad |
| **Validación Analítica** | Pestaña `Validación` | Compara en vivo RK4 vs. Euler frente a soluciones analíticas (tiro parabólico en vacío y caída con arrastre cuadrático) |

---

## 5. Corrida de ejemplo

1. Abrir `index.html` (o `Ejecutar_Batalla_Naval.bat`) y pulsar **Modo Demo** (semilla `20261120`, `N_a = 10`, modo Estocástico, velocidad `×10`).
2. En la escena 3D (cuadrícula naval `A–J × 1–10`, buque al centro, anillos de zona defendida, intercepción 5 km, horizonte rasante ~29,9 km y cobertura balística ~37,8 km) aparecen las amenazas desde `t = 5 s`.
3. Se distinguen visualmente amenazas balísticas (conos en arco) y rasantes (misiles horizontales a `5 m` sobre el mar), marcadores azules de **detección**, trayectoria predicha, **PIP** y línea de guiado del interceptor, destello y marcador naranja `↺` de **fallo**, **re-enganche** y marcadores finales de neutralización/impacto.
4. **Resultado esperado con la semilla `20261120`:** el buque sobrevive con **8** amenazas neutralizadas, **2** impactos inocuos en el mar, **0** impactos letales, **10** interceptores lanzados y **2** fallos de captura seguidos de **2** re-enganches exitosos.
5. Al cambiar a modo **Determinístico** (`N_a = 10`), el buque sobrevive con **9** neutralizadas y **1** impacto inocuo.
6. En la pestaña **Monte Carlo** (`N = 1000` corridas), los resultados de referencia del documento son: `N_a = 5 → 96,2 %`, `N_a = 10 → 91,1 %` y `N_a = 20 → 21,3 %` de supervivencia.

---

## 6. Arquitectura y estructura del código fuente

```text
index.html                         Interfaz web principal (escena 3D + panel de control)
Ejecutar_Batalla_Naval.bat         Lanzador directo en Windows (sin IDE)
config.json                        Configuración externa editable en JSON
LEEME.md / LEEME.pdf               Manual de ejecución y solución de problemas
Documento_Referencia_Batalla_Naval.pdf  Documento técnico completo (D1–D6, formato IEEE)
SUSTENTACION.md / SUSTENTACION.pdf Guión de sustentación (≤ 15 min) y preguntas clave
css/estilos.css                    Estilos de la interfaz
fonts/                             Tipografías incluidas localmente (OFL)
js/
├── rng.js                         Generador xoshiro128** (splitmix32) y distribuciones
├── config.js                      Catálogo declarativo de parámetros, rangos y unidades
├── fisica.js                      Atmósfera ρ(z), cizalladura, horizonte, derivBalistica, derivRasante, RK4 y Euler
├── motor.js                       Motor de simulación + tabla formal CH.TRANSICIONES (FSM)
├── montecarlo.js                  Corridas por lotes e intervalo de confianza de Wilson
├── escena3d.js                    Presentación 3D en Three.js (solo lectura del motor)
├── render.js                      Minimapa y respaldo 2D sin WebGL
├── graficos.js                    Gráficos SVG (Monte Carlo, sensibilidad, validación)
├── interfaz.js                    Controlador de eventos, estadísticas en tiempo real y validación
└── vendor/three.bundle.js         Three.js 0.158 empaquetado localmente (MIT)
tools/
├── cargar.js                      Cargador de módulos para Node.js + config.json
├── analizar_boya.py               Procesa serie histórica real NOAA NDBC 42058
├── experimentos.js                Generación reproducible de resultados CSV/JSON
├── figuras.py                     Generación de figuras estadísticas (matplotlib)
├── render_diagramas.py            Diagramas vectoriales de arquitectura, estados y control de fuego
└── generar_documentos.py          Generador de los PDF técnicos desde resultados reales
datos/                             Serie histórica oficial NOAA NDBC 42058 (42058h2023.txt.gz, 13/04/2023–31/12/2023)
resultados/                        Datos reales CSV y JSON producidos por experimentos.js
figuras/                           Figuras y diagramas del documento de referencia
```

---

## 7. Reproducción de validación, Monte Carlo y documento PDF

```bash
python tools/analizar_boya.py       # procesa datos/42058h2023.txt.gz → resultados/boya_42058_resumen.json
node tools/experimentos.js todo     # validación, determinístico, Monte Carlo (N=1000), curva y sensibilidad
node tools/experimentos.js boya     # comparación escenario base vs ajuste Boya NDBC 42058
python tools/render_diagramas.py    # diagramas de arquitectura, máquina de estados y control de fuego
python tools/figuras.py             # figuras científicas desde resultados/
python tools/generar_documentos.py  # genera Documento_Referencia_Batalla_Naval.pdf, LEEME.pdf y SUSTENTACION.pdf
```

---

## 8. Solución de problemas comunes

| Problema | Causa probable | Solución |
|---|---|---|
| No aparece la vista 3D y se muestra el tablero 2D | WebGL desactivado o GPU no disponible | La simulación funciona de forma idéntica en el tablero 2D; para activar 3D habilitar aceleración por hardware en el navegador |
| Editar `config.json` no se refleja al abrir `index.html` con doble clic | Restricción CORS del navegador sobre protocolo `file://` | Ir a la pestaña **Parámetros → Importar JSON** y seleccionar `config.json` (o abrir mediante un servidor HTTP local) |
| El lote de Monte Carlo con `1000` corridas demora varios segundos | Ejecución por bloques de 40 ms para mantener fluida la interfaz | Esperar a que la barra de progreso complete el 100 %; para pruebas rápidas usar `100` o `200` corridas |
| El botón `Seguir amenaza` no mueve la cámara | No hay una amenaza en vuelo seleccionada | Hacer clic sobre una amenaza en la escena 3D, en el minimapa o en la tabla antes de activar `Seguir amenaza` |

---

## 9. Declaración de transparencia sobre uso de IA

Este proyecto contó con apoyo de herramientas de inteligencia artificial generativa para la auditoría del código, la formalización de la tabla de transiciones (`FAL` / re-enganche), la extensión de la dinámica ODE para trayectorias rasantes, mejoras en la visualización 3D y la automatización de tablas/documentos PDF a partir de los resultados ejecutados. Todo el código y los resultados experimentales fueron verificados mediante pruebas de validación analítica (`RK4` vs. `Euler`), corridas determinísticas y ejecuciones reales de Monte Carlo por las integrantes **Laura Malagón** y **Andrea Osorio**, quienes comprenden y pueden defender técnicamente cada componente del sistema.
