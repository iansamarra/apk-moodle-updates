# Blurpp 0.10.0 — beta

Incluye Qwen como tercera pestaña de Blurpp, gestor local de archivos con aprobaciones, respuestas originales de Claude/ChatGPT/Gemini sin síntesis y OCR local de imágenes/PDF.

## OCR local
- PNG, JPEG, BMP, GIF, TIFF y PDF (primeras 8 páginas).
- Windows.Media.Ocr (idioma es-ES) extrae texto visible localmente; no se usa un servicio externo.
- No interpreta diagramas ni contenido visual completo.

## Entrega Moodle
- Exporta la versión más reciente de un Google Doc a DOCX.
- Sube el archivo al área de borradores de Moodle, guarda, solicita el envío y verifica el estado.
- Solo actúa desde las cinco horas anteriores al vencimiento.
- Bloquea tareas grupales, tareas sin envío de archivos y declaraciones que requieran aceptación manual.
- La opción está desactivada por defecto. Activarla solo después de una prueba controlada.

La app debe permanecer abierta o volver a abrirse para ejecutar las comprobaciones; no hay un servicio Android de segundo plano garantizado.

## Archivos
- app.js — SHA-256: 4365614ff449acd2a7746422616ba9d23d4ad4f23bb34e371e5638f086c21e18
- index.html — SHA-256: 7c54876bea0dfbac783f03788612b0d4ba180768daef9eda1725972663196b08
- qwen-bridge.js — SHA-256: 7cc9463555d57dad9431e1b567a021c51a423c02e8dc0beea8c7c2ebfb35a2f9
- moodle-auto-submit.js — SHA-256: f48177f49620cb767738b5966b52cf67638ea0edf7c4082d215b6d2d1c832716
- drive-moodle-io.js — SHA-256: 3442e358352fb54fb111e832c6912657235f96a6fd2c4c230b51545cfb97238d

ZIP SHA256: 3370bc955468b48ac2ffea97e06779f3704ae49cc0ca99eb1b8126ded83ffeaa
