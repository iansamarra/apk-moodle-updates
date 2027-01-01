[Reading 26 lines from start (total: 26 lines, 0 remaining)]

# Blurpp 0.9.4 — QWEN-AGENT

Actualización web generada a partir del bundle 0.9.1 original. No modifica ni recompila la APK Android.

## Cambios
- Añade una sección de conexión HTTPS privada con QWEN-AGENT.
- Permite seleccionar Claude Desktop, ChatGPT y Gemini; las tres sesiones deben estar abiertas en el PC.
- Envía el prompt y texto extraído de PDF/Office/texto al ordenador.
- Crea una tarea multi-IA y consulta su estado hasta recibir las respuestas.
- Muestra las respuestas separadas por proveedor y añade una síntesis final elaborada por Qwen local, que compara acuerdos y discrepancias.
- Permite listar y descargar archivos preparados en el PC, incluidos archivos .pka clasificados en su carpeta especial.
- El token se mantiene en SecureStorage y nunca se devuelve al JavaScript de la página.

## Requisitos
- QWEN-AGENT API en el PC.
- HTTPS privado mediante Tailscale Serve; o USB con `adb reverse tcp:8765 tcp:8765` usando exclusivamente `http://127.0.0.1:8765`.
- La API del PC continúa ligada a `127.0.0.1`; el modo USB no abre el firewall ni expone el servicio a la LAN.
- Token de conexión generado en el PC.
- Sesiones gratuitas abiertas de Claude Desktop y Firefox (ChatGPT/Gemini).

## Límites actuales
- No envía el contenido de imágenes ni archivos binarios al modelo; solo texto extraído.
- La captura automática de descargas de las IA y la distribución a Google Drive todavía están pendientes.
- Las tareas se guardan en `data/tasks.json`; al reiniciar se recuperan las completadas y las que estaban en curso se marcan como interrumpidas.
- La entrega automática en Moodle no está habilitada; debe implementarse por tipo de actividad y con confirmación explícita.

ZIP SHA256: a2f7f854cf5298982cd64928142b197f2cf8cd596eeea7d89540aec57beb40e8

[executed on device: ian (b41b84c8-bdf4-419e-ae06-7562d313d633)]