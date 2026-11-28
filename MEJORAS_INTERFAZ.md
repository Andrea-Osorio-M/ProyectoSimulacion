# Interfaz y entorno 3D de Batalla Naval

La vista inicial permite inspeccionar la fragata a nivel de cubierta y situarla en la carta del escenario. La demostración con semilla **20261120** terminó en el navegador con el mismo objeto de resultados que una ejecución directa del motor. Los **34 archivos protegidos** conservaron sus hashes SHA-256.

[Comparar la vista anterior](docs/evidencias_interfaz/antes-1920x1080.png) · [Abrir la vista actual](docs/evidencias_interfaz/despues-1920x1080.png) · [Ver el buque en marcha](docs/evidencias_interfaz/en-marcha-1920x1080.png)

## Ejecución y controles

Abrir `index.html` o hacer doble clic en `Ejecutar_Batalla_Naval.bat`. El paquete funciona desde el sistema de archivos, incluidas las texturas, las gráficas y las fuentes. Si se sirve por HTTP, la aplicación lee además el `config.json` local al arrancar.

- **Iniciar** reproduce la configuración visible. **Escenario → Modo demo** inicia la demostración reproducible. En el mismo diálogo están el modo, la semilla, el número de amenazas y el acceso al formulario de parámetros.
- **Orbital** permite rodear el buque con el ratón. La rueda acerca, el botón derecho desplaza y pulsar de nuevo una vista recupera su encuadre. **Cubierta**, **General**, **Cenital** y **Lateral** ofrecen puntos de vista complementarios. **Libre** permite desplazar la cámara con las flechas cuando el visor tiene el foco. **Seguimiento** conserva la observación de entidades que ya ofrecía el proyecto.
- **Leyenda** explica la simbología y permite ocultar la retícula y los alcances de las vistas generales. Los apartados del cuaderno son plegables. El botón junto a **Escenario** amplía el observatorio y **Esc** recupera los paneles. El botón junto a **Calidad gráfica** controla la pantalla completa del navegador.
- **Experimentos** abre Monte Carlo y sensibilidad. El selector del cuaderno da acceso a validación, parámetros, entidades y bitácora. Las tablas y gráficas se amplían al entrar en estas secciones.

## Auditoría inicial y decisiones

El punto de partida fue `main`, revisión `f9e7c69`, con el árbol limpio. La aplicación estática carga scripts locales en el espacio de nombres `CH`. Three.js r158, OrbitControls y CSS2DRenderer están en el paquete local. El inicio por archivo condicionó la elección de recursos autocontenidos.

| Componente | Responsabilidad comprobada |
|---|---|
| `js/config.js`, `config.json`, `js/rng.js` | Metadatos, valores de configuración y aleatoriedad reproducible |
| `js/fisica.js`, `js/motor.js`, `js/montecarlo.js` | Integración, evolución del estado, registro de eventos y agregación estadística |
| `js/interfaz.js` | Construcción de la simulación, reproducción, formulario, importación, exportación y ejecución de los experimentos interactivos |
| `js/escena3d.js` | Conversión de coordenadas, mallas, cámaras, etiquetas, rastros y efectos |
| `js/render.js`, `js/graficos.js` | Carta Canvas 2D, respaldo sin WebGL y gráficas SVG |
| `tools/`, `datos/`, `resultados/` | Verificación, generación de experimentos y documentos, observaciones NOAA y resultados publicados |

Las capturas originales mostraron que el escalado por distancia impedía acercarse al casco para ver más detalle. El agua usaba una textura repetida sobre un plano. Las cabeceras y la leyenda ocupaban parte del área de observación. El navegador también informó de una esfera envolvente con radio `NaN` en la geometría del horizonte original. La intervención sustituyó esa geometría, separó el entorno del buque y conservó el minimapa, el formulario de 88 parámetros, las gráficas y el registro. Al cerrar el cuaderno o pausar la simulación, la interfaz evita reconstrucciones y dibujos redundantes.

Los **58 IDs estáticos originales** siguen presentes. La prueba existente verifica los siguientes **50** por su uso directo en JavaScript. El formulario genera además sus 88 identificadores `p-<clave>` a partir del catálogo científico.

<details><summary>IDs comprobados por el verificador original</summary>

```text
b-aplicar b-defecto b-demo b-exportar b-mc b-mc-csv b-paso b-play
b-reiniciar b-semilla b-sen b-val bit-filtro bitacora c-modo c-na
c-semilla c-vel detalle e-can e-fal e-fin e-hs e-inv e-inv-barra
e-let e-neu e-seed e-t escena f-importar form-param lienzo-2d
mc-grafico mc-n mc-niveles mc-semilla mc-tabla minimapa resumen-estados
sen-grafico sen-n sen-na sen-param sen-valores val-grafico val-resumen
val-tabla-arr val-tabla-vacio val-tit-arr
```

</details>

## Buque, mar y fidelidad al modelo

El casco se construye por cuadernas con secciones variables de proa a popa. La cubierta sigue el arrufo del casco. El modelo incluye un puente con cristales y alerones, dos mástiles, antenas, domos, hangar, helipuerto, escotillas conceptuales, barandillas, escalas y equipos de salvamento. Las piezas fijas se agrupan por material en mallas estáticas. La antena conserva el ángulo del estado original. Las superficies distinguen pintura, vidrio, metal, zonas húmedas y cubierta antideslizante.

La superficie marina usa anillos de geometría con mayor densidad cerca del buque, una textura periódica de normales, reflexión del cielo, espuma de contacto y estela. El horizonte y la iluminación comparten una panorámica de cielo. La dirección de la luz es una decisión de presentación. La fotografía no representa una observación de la estación NOAA.

| Entrada del motor | Representación |
|---|---|
| `posBuque(t)`, `rumbo_buque`, `arfada(t)` | Traslación, orientación y desplazamiento vertical del buque. Una unidad de escena equivale a un kilómetro |
| `Hs`, `T_ola`, viento medio y dirección | Intensidad, fase y orientación del dibujo del mar. La telemetría presenta los valores originales con unidades |
| Distancia ya recorrida por el buque | Longitud visual de la estela. En reposo sigue siendo posible ver espuma de contacto |
| Posiciones, velocidades, rastros, predicciones y eventos existentes | Símbolos y anotaciones del visor académico y de la carta |

El detalle geométrico del buque es conceptual. El relieve y las normales del agua son efectos de dibujo. No se suman a la posición del casco ni se devuelven al motor. La animación del mar utiliza el tiempo simulado y se detiene en pausa. En vistas lejanas, el casco se amplía y los símbolos conservan tamaño aparente para facilitar la lectura. Las distancias de la carta y los valores del cuaderno proceden de las coordenadas científicas.

La reproducción acumula fracciones de tiempo entre cuadros y llama al método original `paso()` por pasos completos de `P.dt`. Si un cuadro agota el presupuesto de trabajo, el saldo pasa al siguiente. Los efectos y las texturas usan datos visuales independientes del generador científico. Cambiar de cámara, ocultar capas o elegir otro perfil gráfico deja intacto el estado simulado.

## Dependencias, recursos y archivos

La aplicación mantiene sus dependencias de ejecución originales. El modelo naval, el mapa de normales y los sombreadores son desarrollos de esta intervención. El ruido del agua es repetible. Las dos imágenes se distribuyen dentro de `js/texturas_marinas.js` para que el modo `file://` pueda subirlas a WebGL. Este archivo ocupa 932.484 bytes.

La panorámica **Kloofendal 48d Partly Cloudy (Pure Sky)** es de Greg Zaal, con edición del cielo de Jarod Guest. Se redujo el JPG tonemapeado a 3072 × 1536. Poly Haven distribuye el recurso bajo **CC0**. Three.js conserva su licencia MIT local. IBM Plex Sans y Saira Stencil One conservan sus licencias SIL OFL incluidas en `fonts/`. [Ficha del cielo](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) · [Licencia de Poly Haven](https://polyhaven.com/license)

| Cambio | Archivos |
|---|---|
| Creados | `js/buque.js`, `js/ambiente.js`, `js/texturas_marinas.js`, `MEJORAS_INTERFAZ.md` y las ocho capturas de `docs/evidencias_interfaz/` |
| Modificados | `index.html`, `css/estilos.css`, `js/escena3d.js`, `js/interfaz.js`, `js/render.js`, `js/graficos.js` |

Chrome for Testing, Playwright y el formateador se utilizaron desde un directorio temporal de pruebas. Abrir la aplicación no requiere instalarlos.

## Pruebas funcionales y visuales

El complemento de navegador no obtuvo acceso a la ventana personal de Edge. La verificación se realizó en sesiones aisladas de **Chrome for Testing 158.0.8127.88**, con Playwright, consola y WebGL reales. Las capturas comparables se obtuvieron con el motor NVIDIA Direct3D 11. La versión anterior se cargó desde una copia temporal de la revisión inicial.

| Resolución | Antes | Después |
|---|---|---|
| 1366 × 768 | [Abrir](docs/evidencias_interfaz/antes-1366x768.png) | [Abrir](docs/evidencias_interfaz/despues-1366x768.png) |
| 1920 × 1080 | [Abrir](docs/evidencias_interfaz/antes-1920x1080.png) | [Abrir](docs/evidencias_interfaz/despues-1920x1080.png) |
| 2560 × 1440 | [Abrir](docs/evidencias_interfaz/antes-2560x1440.png) | [Abrir](docs/evidencias_interfaz/despues-2560x1440.png) |

Las tres resoluciones conservaron el visor y los controles dentro del documento. Se inspeccionaron las imágenes y se corrigieron el patrón del agua a distancia y el encuadre al ampliar el cuaderno. También se capturaron la reproducción y la validación analítica. [Escena en marcha](docs/evidencias_interfaz/en-marcha-1920x1080.png) · [Validación con gráfica y tablas](docs/evidencias_interfaz/validacion-1366x768.png)

- Carga directa, inicio, pausa, avance de un segundo, reinicio, modo demo y cambio de modo. El recorrido de reproducción completo coincidió con el resultado directo del motor.
- Cambio de cámaras, desplazamiento por teclado, seguimiento existente, leyenda y capas, paneles plegables, inmersión y entrada y salida de pantalla completa.
- Importación y exportación de JSON, aplicación de parámetros, restauración de valores, selección en tabla y filtro de eventos.
- Monte Carlo interactivo de prueba con tres niveles y diez corridas por nivel, descarga de CSV, sensibilidad con dos valores y validación analítica con sus tablas y gráficas.
- Cuatro reinicios consecutivos tras una corrida. Los cuatro dejaron cero entidades gráficas dinámicas, cero interceptores y cero efectos pendientes. El contador de Three.js permaneció en **32 geometrías y 7 texturas** después de cada reinicio.
- Cero errores de página o consola en la aplicación final durante la prueba, `gl.getError() = 0` y cero solicitudes de recursos externos en apertura directa. Se probó además el avance en el tablero 2D iniciando el navegador con WebGL deshabilitado.

## Rendimiento observado

PERFIL_MEDIDO

Las mediciones corresponden a intervalos entre callbacks de animación durante la reproducción. El percentil 95 describe el tiempo que no superó el 95 % de los cuadros de la muestra. El límite del navegador de pruebas fue de aproximadamente 60 cuadros por segundo. Equipos, controladores, escalado de pantalla y cargas diferentes pueden producir resultados distintos.

Los perfiles limitan el DPR a 0,75 / 1 / 1,5 / 2 y usan mapas de sombra de 1024 / 1536 / 2048 en medio / alto / ultra. Bajo desactiva sombras, reduce la malla del agua y simplifica la lectura de normales. La vista en pausa vuelve a dibujarse cuando cambian la cámara, el tamaño, los recursos o los efectos.

## Integridad científica

| Comprobación | Antes | Después |
|---|---:|---:|
| Parámetros | 88 | 88 |
| Semilla de la demostración | 20261120 | 20261120 |
| Monte Carlo principal, 1000 corridas por nivel, Nₐ = 5 | 96,2 % | 96,2 % |
| Monte Carlo principal, Nₐ = 10 | 91,1 % | 91,1 % |
| Monte Carlo principal, Nₐ = 20 | 21,3 % | 21,3 % |
| Orden RK4 / Euler | 4,001 / 1,002 | 4,001 / 1,002 |
| Transición ENG → FAL → ENG | Observada | Observada |
| IDs del verificador | 50 presentes | 50 presentes |

`node tools/verificar.js` devolvió **VERIFICACION INTEGRAL OK** antes y después. En este entorno de Windows se suministraron las opciones de Node `--preserve-symlinks --preserve-symlinks-main` para resolver la ruta de entrada dentro del espacio de trabajo. Las pruebas permanecieron intactas.

El verificador comprueba la reproducibilidad de la demo y lee los resúmenes publicados de Monte Carlo y de convergencia. Como contraste adicional, se repitieron **3000 corridas** del Monte Carlo principal en memoria, con la base de semillas original 1000. Las tres proporciones coincidieron exactamente. La demo mantuvo ocho neutralizaciones, dos fallos, dos reenganches y supervivencia.

Se contrastaron por SHA-256 las 54 filas de sensibilidad de seis parámetros, la comparación ambiental auxiliar de 300 corridas, el archivo histórico NDBC 42058 y el resto de los archivos protegidos. La serie de sensibilidad completa y la comparación ambiental se verificaron por integridad de archivos. La ejecución de sensibilidad en el navegador fue una prueba funcional más pequeña.

<details><summary>Manifiesto SHA-256 inicial y final · 34 coincidencias</summary>

| Archivo | SHA-256 idéntico en ambas lecturas |
|---|---|
| `config.json` | `93a5a7be7997e4e9afb5c6e8447d307f1c285c51846df802522f35f4571a1d1f` |
| `js/config.js` | `c0b450c11eff6437827d3db493e0ad378bd55e4688093704a0a2088b53985391` |
| `js/fisica.js` | `22dfdabbe2d4a2878de0e364cc1b41eca53df2a7fb11146728b4049ecab37d42` |
| `js/motor.js` | `12a7942cf5ae0de492f3f966450b08cea36257f1cf59690ba0ebcab1098f04d8` |
| `js/montecarlo.js` | `54ac5de9568ecaff565489473beb0c02b40aa5701cb18787602df1b0104681c1` |
| `js/rng.js` | `5c30485174270ebddff6bf9975ff937aa13603a4b6e84ae35f58f7525c3fa774` |
| `LEEME.md` | `26bb8cd7c4fe0d188e8992abe2fe18d4a6f191f233f70560299f603de411473a` |
| `LEEME.pdf` | `ed7883826fd6822884259ec402e6aad31acbaad6fd193cfcb84e701165969212` |
| `SUSTENTACION.md` | `b21bb19eddebbe3ff7f5b54a38ceae8560bee115fb02d0ed781674bd51a8e02c` |
| `SUSTENTACION.pdf` | `2671881d77b0b4fc3e6191748cba9fe01c5d18ad6bf2939a0e9bcd0b34c1a681` |
| `Documento_Referencia_Batalla_Naval.pdf` | `29b0d0b13e3abfb9485b7fd74ff05d61b5263c61c58019142939f190caf429d4` |
| `tools/analizar_boya.py` | `b049a5b81d95901b0a7425a97cc70aae623fca3210d5692a69a80603daa7dd48` |
| `tools/cargar.js` | `96749d063712ca86aa0cc17d6589e64afe56889778218418fc4fb0334415ddf7` |
| `tools/experimentos.js` | `46cc9782757ebe64caf6ca7a8a6122c5f1c1991484f50519f2eef5124820ab47` |
| `tools/figuras.py` | `07c316afd549283cb961573ec7642d29e9ee284b4d1110a6d141eeb20a4f8489` |
| `tools/generar_documentos.py` | `e566f5a5534ad4f02617b7f2633681616afecfd60d2ea432c1e774c912c14f0d` |
| `tools/render_diagramas.py` | `0e4a6e3f0d251b67ca880dc2e566c23d861acc4f6ad2a4d46b7b4e2658536c62` |
| `tools/verificar.js` | `5d769319a1e9389c33a4aa71be1c57e279ba377328bb33cfe858b7a21b0ed298` |
| `tools/diagramas/arquitectura.dot` | `497307d30aa09ae436e5ff9ec73fff0eb7ac82164efc869145425f0b8e04621b` |
| `tools/diagramas/control_fuego.dot` | `7ac285ecb80510ec1307d1bd77cdd86250a03e375400c7ec6f0d30646eae620c` |
| `tools/diagramas/estados.dot` | `0510283d18e3337060f48b93834dfa79649ce244e15fa467de16defee0189435` |
| `datos/42058h2023.txt.gz` | `dbf3daa393c4abd19161f4dc472a1f5b7690f01040eba288ef08b5f6540a6c02` |
| `resultados/boya_42058_resumen.json` | `297e06c8daa19bcf30ae93e8731abb432f0ce84e13340144bea8b9d33176549f` |
| `resultados/comparacion_boya.csv` | `80fb7a46d1438231fca1c8e5b9e068ee4621344ffa868400eaea04a799d8a66b` |
| `resultados/curva_supervivencia.csv` | `345481008ad3e21f2a94e8bcad64d3ab0615446b5cdd70a95a51084fa24f6b16` |
| `resultados/deterministico.csv` | `297d41216b134caad5554453a7e15d7ade2700515342721ef7371f3890141450` |
| `resultados/deterministico_trazas.json` | `03a7c68bb86ddfc27c96737f2aa0712f9f40bed8e1c853a6985f0a7e6ec91293` |
| `resultados/montecarlo_corridas.csv` | `d86cba5d846c1655623ffb8bbeb971b94738f2265af9d0cd60582afb64505a46` |
| `resultados/montecarlo_resumen.json` | `69996b66ff603619ecb7f582e28dbe70d6a00a5aa1eb9b55e976a2f68f258df4` |
| `resultados/sensibilidad.csv` | `d8271086ec2786b0e44dacb0d19e6860b8b4eceab520b615def1f6cd33b27095` |
| `resultados/validacion_arrastre.csv` | `98910ed9f866830f97fca4affd99f2bc3e501f7151da4dabe648b386f3663051` |
| `resultados/validacion_dt_simulacion.csv` | `b6acccc8ac41d8817d20f710072dc72c955011a16bb66c5be6006b10e0c95bf4` |
| `resultados/validacion_resumen.json` | `643394f0565fcc422831e8737e7103201a4bceae7e373b7d19fde75199f32118` |
| `resultados/validacion_vacio.csv` | `b989910162dc320bb97184900c1243a0fb86b80b5b58fa362880888dda68516e` |

</details>

## Alcance visual y limitaciones

La estela y la espuma son aproximaciones de superficie. El agua refleja el entorno fotográfico y oscurece el contacto con el casco. Una reflexión completa del buque exigiría un paso de renderizado adicional. La panorámica representa una iluminación diurna fija. Las pruebas de navegador cubren Chromium, apertura local y respaldo 2D. La duración de los ensayos de rendimiento se limita a los intervalos indicados en la tabla.

## Ronda 2

La cámara orbital abre por la aleta de babor. Desde ahí se ven la forma del espejo de popa, las marcas del helipuerto y la estela cuando avanza el buque. El grupo de instrumentos del visor muestra el rumbo, la velocidad en nudos y la altura significativa de ola. **Capas y leyenda** permite ocultarlo. En **General** o **Cenital** se puede activar la rosa graduada con anillos de 5, 10, 15 y 20 km, independientemente de la retícula anterior.

| Ventana | Reposo | En marcha |
|---|---|---|
| 1366 × 768 | [Fragata en reposo](docs/evidencias_interfaz/ronda2-reposo-1366x768.png) | [Estela en navegación](docs/evidencias_interfaz/ronda2-en-marcha-1366x768.png) |
| 1920 × 1080 | [Fragata en reposo](docs/evidencias_interfaz/ronda2-reposo-1920x1080.png) | [Estela en navegación](docs/evidencias_interfaz/ronda2-en-marcha-1920x1080.png) |
| 2560 × 1440 | [Fragata en reposo](docs/evidencias_interfaz/ronda2-reposo-2560x1440.png) | [Estela en navegación](docs/evidencias_interfaz/ronda2-en-marcha-2560x1440.png) |

Las seis capturas usan el perfil alto y la misma cámara. La séptima muestra la escala horizontal y las fichas durante una pausa de la corrida. [Vista general con las capas activas](docs/evidencias_interfaz/ronda2-capas-1920x1080.png)

### Lectura de las referencias

| Referencia | Geometría, materiales y luz | Composición y adaptación |
|---|---|---|
| Puente de navegación | La luz baja perfila el mástil y recorta la silueta oscura sobre el agua. Los instrumentos se leen sobre superficies translúcidas. | El buque domina el encuadre. Los tres instrumentos comparten una placa pequeña en el borde inferior. La carta y los experimentos siguen accesibles en el cuaderno. |
| Océano | El oleaje largo deforma el horizonte cercano del agua. Las facetas finas fragmentan el reflejo solar. El color de las nubes reaparece en la superficie. | La cámara deja espacio de mar alrededor de la popa. La panorámica, el sol y el reflejo comparten orientación. La bruma aumenta con la distancia y con el ángulo rasante de observación. |
| Fragata | El arrufo, el pantoque y la popa de espejo definen el volumen. Las juntas, las rejillas y las redes aportan escala. El vidrio, la pintura húmeda y la cubierta antideslizante responden de forma distinta a la luz. | La vista de tres cuartos descubre el helipuerto y separa visualmente los dos bloques de superestructura. Las marcas de cubierta siguen la curvatura local. |
| Visualización 3D | Las líneas horizontales expresan distancia. Los volúmenes verticales translúcidos conectan cada símbolo con su proyección en el agua. | La escala se centra en la posición del buque. Las fichas identifican las entidades de la corrida y se desplazan en pantalla para reducir solapamientos. Un control permite ocultar las fichas y las columnas. |

### Construcción y datos

- **Buque.** Se interpolaron las cuadernas por una curva Catmull–Rom. El espejo conserva las franjas de pintura del costado hasta la quilla. Se añadieron bulbo, ejes, hélices, timones, alerones con luces de navegación, botes con flotadores y consola, ventilación del hangar y redes laterales. La cubierta de vuelo combina pavimento oscuro, puntos de amarre, franja de precaución, marcas y balizas. Las juntas de chapa y el escurrido se calculan en las coordenadas locales de la pieza.
- **Agua.** Tres trenes de ondas comparten una función de altura y pendiente. La escala vertical parte de `Hs / 2`, la fase de `2πt / T_ola` y la orientación del viento del motor. Dos escalas de normales, con una tercera desde el perfil medio, aportan el detalle fino. El dibujo combina Fresnel, transmisión de color en la cresta, destellos y espuma. La estela usa el rumbo, la velocidad y la distancia recorrida. Con velocidad cero desaparece el rastro propulsivo. La espuma de contacto y el oleaje dependen del mar.
- **Reflejos y acabado.** Desde el perfil medio, una segunda cámara dibuja la fragata reflejada en un plano, recortada en la superficie y deformada por las pendientes del agua. Se usa en un entorno de 600 m alrededor del casco. La exposición ACES y la luz rasante se comparten entre perfiles. Alto y ultra añaden filtrado de bordes FXAA y un halo tenue calculado a un cuarto de resolución por eje.
- **Instrumentos y escala.** La velocidad en nudos se obtiene del módulo de `velBuque`. La rosa usa norte y este en los ejes originales de la escena. La altura de cada columna se toma de la coordenada vertical de su entidad y la ficha usa su identificador, tipo y estado. El desplazamiento de un rótulo para que quepa en pantalla afecta solo a su caja de texto. El reloj de animación marina es el tiempo simulado.

### Archivos y licencias

| Archivo | Intervención de esta ronda |
|---|---|
| `js/buque.js` | Geometría, materiales, luces y marcas de cubierta |
| `js/ambiente.js` | Ondas, espuma, iluminación del agua y reflexión planar |
| `js/acabado_marino.js` | Nuevo paso de posprocesado local y liberación de sus búferes al bajar de perfil |
| `js/texturas_marinas.js` | Sustitución de la panorámica y conservación del mapa local de normales |
| `js/escena3d.js` | Encuadre orbital, luz, perfiles, rosa, columnas y disposición de fichas |
| `index.html`, `css/estilos.css`, `js/interfaz.js` | Instrumentos, controles de capas y presentación adaptable |
| `MEJORAS_INTERFAZ.md`, `docs/evidencias_interfaz/ronda2-*.png` | Informe y siete capturas nuevas |

La panorámica **Kloppenheim 06 (Pure Sky)** es de Greg Zaal, con edición del cielo de Jarod Guest. Poly Haven la distribuye bajo CC0 y autoriza su redistribución. El JPG tonemapeado se redujo a 3072 × 1536 y se desplazó horizontalmente para orientar el resplandor. El archivo local con las dos texturas embebidas ocupa 761.136 bytes, frente a los aproximadamente 932 kB de la ronda anterior. La geometría y los nuevos sombreadores son procedurales. Three.js y las fuentes siguen utilizando sus licencias locales. [Ficha de la panorámica](https://polyhaven.com/a/kloppenheim_06_puresky) · [Licencia de los recursos](https://polyhaven.com/license)

### Verificación científica y funcional

La referencia de partida fue `main` en `ff4e6b0`. Se calculó SHA-256 para los 34 archivos protegidos antes de editar y se repitió la lectura al finalizar. Coincidieron los 34. El HTML conserva los 60 identificadores estáticos de esta revisión, todos únicos.

| Prueba del verificador original | Antes | Después |
|---|---|---|
| Resultado | VERIFICACION INTEGRAL OK | VERIFICACION INTEGRAL OK |
| Parámetros | 88 | 88 |
| Monte Carlo publicado, N = 1000 por nivel, Nₐ = 5 / 10 / 20 | 96,2 % / 91,1 % / 21,3 % | 96,2 % / 91,1 % / 21,3 % |
| Orden de RK4 / Euler | 4,001 / 1,002 | 4,001 / 1,002 |
| IDs usados por el verificador | 50, cero faltantes | 50, cero faltantes |

Se ejecutó `node tools/verificar.js` con las opciones de resolución de rutas de Windows indicadas en la primera ronda. El verificador lee los resúmenes publicados de Monte Carlo y de convergencia. En una prueba adicional, la demo con semilla 20261120 llegó al final desde los controles del navegador y su objeto de resultados coincidió con una corrida directa del motor.

Playwright abrió `index.html` por `file://` en Chrome for Testing 158.0.8127.88 desde un directorio temporal. Se probaron reproducción, pausa, avance, reinicio, cámaras, capas, cambio de perfil, pantalla completa, formulario, importación, exportación, Monte Carlo interactivo, sensibilidad, validación y respaldo 2D sin WebGL. Las tres resoluciones conservaron el contenido dentro del ancho de la ventana. La consola de la aplicación quedó sin errores, WebGL devolvió cero y la apertura local registró cero solicitudes HTTP o HTTPS.

### Limitaciones

El casco representa una fragata conceptual. Las luces de navegación y de cubierta son emisivas. El cielo es una fotografía fija y las nubes carecen de volumen navegable. El color de la columna de agua se aproxima ópticamente. El motor carece de batimetría. El oleaje superficial, la espuma y el espejo planar se utilizan exclusivamente para dibujo. La arfada y la traslación del buque proceden directamente del motor. El perfil bajo utiliza la reflexión del cielo y el sombreado de contacto para ahorrar el paso de espejo del casco.

## Ronda 3

**Puente** sitúa el ojo a la altura de los cristales de la fragata, mirando a proa. Arrastrar dentro del visor permite mirar a ambos lados y hacia las consolas. Volver a pulsar el botón centra la mirada. La carta polar, orientada al norte y con radio de 40 km, representa el buque y las amenazas en vuelo dentro del encuadre. Las pantallas muestran rumbo, velocidad en nudos, viento instantáneo, altura significativa y periodo de ola, tiempo simulado e interceptores disponibles. El interior acompaña la posición, el rumbo y la arfada del motor.

### Evidencias

| Vista | 1920 × 1080 | 1366 × 768 |
|---|---|---|
| Puente en la demo | [Puente y consolas](docs/evidencias_interfaz/ronda3-puente-1920x1080.png) | [Puente y consolas](docs/evidencias_interfaz/ronda3-puente-1366x768.png) |
| Fragata y superficie del mar | [Vista orbital](docs/evidencias_interfaz/ronda3-exterior-1920x1080.png) | |
| Interceptación en altura | [Destello, fuego y humo](docs/evidencias_interfaz/ronda3-interceptacion-1920x1080.png) | |
| Impacto inocuo en el mar | [Columna de agua y onda superficial](docs/evidencias_interfaz/ronda3-salpicadura-1920x1080.png) | |
| Impacto letal | [Luz sobre el casco y el agua](docs/evidencias_interfaz/ronda3-casco-1920x1080.png) | [Primer instante](docs/evidencias_interfaz/ronda3-casco-1366x768.png) · [Humo posterior](docs/evidencias_interfaz/ronda3-humo-1366x768.png) |

Las capturas de la demo usan **semilla 20261120, diez amenazas y reproducción ×10**. El motor registró la primera interceptación a los 66,54 s y el primer impacto inocuo a los 83,92 s. La demo terminó con ocho neutralizaciones, dos impactos inocuos y supervivencia del buque. Para fotografiar la tercera clase de efecto se usó la misma configuración con **semilla 20261136**. El impacto letal ocurrió a los 93,24 s. En esa corrida el motor sitúa el contacto en el agua cerca de la proa, dentro de su radio de letalidad. Las cámaras de detalle se encuadraron alrededor de las coordenadas registradas.

### Representación y controles

- Los efectos se anclan en `pInterceptacion` o `impacto`, con edad `sim.t - tFin`. Dos lotes de partículas reutilizan los búferes de GPU. El atlas procedural aporta relieve al humo, al fuego y al agua pulverizada. El fuego combina color de base y emisión aditiva. El humo se enfría y deriva según la integral visual de las muestras de `sim.viento`, incluidas sus ráfagas. El impacto letal activa una luz puntual en los materiales del buque y un reflejo en el sombreador del agua. La escala aparente a distancia y las duraciones son recursos de dibujo.
- El mar mezcla normales rotadas con variaciones locales de fase y pierde detalle según la huella del píxel. La bruma toma el color del cielo en la misma dirección de observación. En el casco aumentó la separación tonal entre la pintura, las juntas, la banda húmeda, los cristales y el pavimento.
- Las cámaras exteriores interpolan orientación, distancia y centro de observación. Al entrar o salir del puente, un fundido entre fotogramas evita pasar visualmente por el techo. Las transiciones respetan la preferencia de movimiento reducido. Las fichas dan prioridad a la selección y ocultan las etiquetas sin espacio disponible.
- La opción **Mostrar FPS del visor** está en **Capas y leyenda** y arranca apagada. Cuenta cuadros 3D dibujados. En pausa puede marcar cero. En pantalla completa el lienzo ocupa toda la ventana. **Reproducción** da acceso a los controles originales y **Salir de pantalla completa** recupera el cuaderno.
- Los módulos nuevos son `js/puente_mando.js`, `js/efectos_marinos.js` y `css/observatorio3d.css`. La geometría, los instrumentos y el atlas se generan localmente. Las texturas y licencias externas proceden de la ronda 2. Los ocho PNG de evidencia suman 7,32 MB.

### Verificación

Playwright abrió el worktree por `file://` en Chrome for Testing 158.0.8127.88. La apertura local produjo cero solicitudes HTTP o HTTPS. También se comprobó el puente por HTTP local. La consola quedó sin errores y WebGL devolvió `gl.getError() = 0`, incluidos los cuatro perfiles con una interceptación visible. Después de pausar y forzar otro dibujo, ambos fotogramas del visor coincidieron píxel por píxel. El respaldo Canvas 2D reprodujo la simulación con WebGL desactivado.

Los FPS se midieron contando los dibujos de la cámara principal durante cinco segundos por perfil, con la cámara orbital, reproducción ×10, ventana de 1920 × 1080, DPR 1 y una NVIDIA GeForce RTX 5070 Laptop mediante ANGLE Direct3D 11.

| Perfil | Resolución de dibujo | Cuadros | FPS medios |
|---|---:|---:|---:|
| Bajo | 1012 × 540 | 298 | 59,6 |
| Medio | 1350 × 720 | 300 | 60,0 |
| Alto | 1350 × 720 | 300 | 59,9 |
| Ultra | 1350 × 720 | 300 | 59,9 |

Con el visor oculto dentro de la aplicación, el tiempo avanzó de 12,08 s a 77,90 s y el contador interno de cuadros WebGL permaneció en 4226. El dibujo se reanudó al volver. También se comprobó la suspensión fuera de pantalla con dimensiones positivas. La demo completada a ×50 coincidió evento por evento y en su resultado final con una ejecución directa del motor. En General, Cenital, Lateral y Seguimiento se midieron entre 19 y 27 etiquetas visibles sin cruces entre sus cajas. En pantalla completa se comprobó un lienzo de 1920 × 1080 y se probó iniciar y pausar desde los controles de reproducción.

`node tools/verificar.js` devolvió **VERIFICACION INTEGRAL OK**. Verificó 88 parámetros, Monte Carlo N = 1000 con 96,2 %, 91,1 % y 21,3 % para Nₐ = 5, 10 y 20, órdenes RK4 = 4,001 y Euler = 1,002, y 50 IDs con cero faltantes. Los 60 IDs estáticos siguen siendo únicos. Los archivos científicos protegidos coinciden con la revisión de partida `ccc21cd`.

**Integración con las seis vistas.** Ocultar el Observatorio mediante el diseño normal de la página activa su suspensión automática. En una pestaña del navegador en segundo plano, el controlador preexistente condiciona el avance científico a `!document.hidden` en `js/interfaz.js:126` y programa el siguiente paso con `requestAnimationFrame` en la línea 141. Si se requiere avance científico continuo con la pestaña oculta, el orquestador debe resolver esa política de reloj en el controlador común.

