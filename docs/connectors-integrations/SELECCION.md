# SELECCIÓN CONTEXTUAL DE HERRAMIENTAS

Con 150 herramientas registradas, enviar el catálogo completo en cada solicitud sería innecesario. `tool-selector.mjs` filtra por objetivo, palabras clave, módulo activo, categoría, disponibilidad y rol. Devuelve `{ objetivo, categorias, candidatas, enviadas, totales, longitudContexto, bytesEsquemas, ms }`.

La selección **no sustituye** al control de permisos: el executor vuelve a validar cada herramienta. En la prueba, «consulta el clima» seleccionó `get_weather` y excluyó `mcp_tool` (no disponible); un invitado no recibió `open_application` (rol admin). No se publican porcentajes de ahorro: solo se miden candidatas, enviadas, bytes y milisegundos.
