# Mejoras de interfaz 3D — Batalla Naval

## Alcance
Esta actualización modifica exclusivamente la presentación visual del escenario 3D y sus estilos superpuestos. No modifica el motor físico, los parámetros, la generación aleatoria, la lógica de amenazas, los experimentos ni los resultados.

## Archivos modificados
- `js/escena3d.js`: nuevo acabado del entorno marítimo, textura de agua procedural con desplazamiento visual, iluminación y atmósfera de horizonte; reconstrucción del buque como fragata estilizada con casco, cubierta, puente, ventanas, mástil, radar, antenas, celdas VLS representativas, cañón y helipuerto.
- `css/estilos.css`: HUD táctico oscuro, etiquetas de amenazas y buque con mayor contraste, controles de cámara y minimapa con acabado de consola naval.

## Elementos que permanecen intactos
- `config.json` y `js/config.js`
- `js/fisica.js`, `js/motor.js`, `js/rng.js`, `js/montecarlo.js`
- `tools/`, `resultados/`, datos NOAA, documentos y figuras académicas.

## Verificación ejecutada
- `node --check js/escena3d.js`: correcto.
- `node tools/verificar.js`: `VERIFICACION INTEGRAL OK`.

La geometría de VLS, cañón, radar y helipuerto es ilustrativa. No representa una especificación técnica real ni altera la capacidad o el comportamiento del sistema simulado.
