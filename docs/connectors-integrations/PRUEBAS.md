# HERRAMIENTAS NUEVAS Y PRUEBAS

Se registraron 10 herramientas funcionales (total **150**): `list_connectors`, `get_connector_status`, `get_provider_capabilities`, `get_available_ai_models`, `get_provider_diagnostics`, `select_preferred_provider` (solo calcula, no persiste), `get_provider_usage`, `get_local_ai_status`, `get_local_ocr_status`, `get_local_voice_status`. No se registraron búsqueda de correo, borradores ni agenda externa por no existir OAuth.

`npm run check` OK · `npm test`: 123/123 antes, **128/128 después** (5 pruebas nuevas cubriendo los 40 requisitos agrupados): registro y estados, capacidades y router, selección contextual con roles, credenciales/privacidad/cuotas/retry, IA local/engine/herramientas/seguridad. Chromium: 54/54 rutas sin errores de página ni 429 artificiales.

No se ejecutaron pruebas con Gemini real, cámara, micrófono ni Office. No se inventaron latencias externas.
