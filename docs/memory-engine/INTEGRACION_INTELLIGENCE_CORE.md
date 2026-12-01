# INTEGRACIÓN CON INTELLIGENCE CORE

- `lib/intelligence/context.mjs` usa `ordenarPorRelevancia()` y `construirBloqueMemoria()` en lugar de la selección textual anterior. El bloque sigue siendo un dato no confiable en el mensaje del usuario.
- `server.mjs` usa `memoriasDe(userId, mensaje)` con ranking por relevancia para chat y orquestador.
- El registro de herramientas pasó de 38 a **44**: se añadieron `update_memory`, `archive_memory`, `delete_memory`, `search_project_context`, `get_memory_preferences` y `get_memory_summary`. En el servidor hay 40 disponibles sin clave de Gemini (41 con ella).
- `delete_memory` es `SENSITIVE` y requiere aprobación; `update_memory`/`archive_memory` son `WRITE`.
- Las herramientas de memoria verifican persistencia real en SQLite; no confían en el texto del modelo.
- Ninguna herramienta permite actuar sobre otro `user_id`: la sesión lo fija el servidor.

La memoria no puede modificar reglas ni conceder permisos: las decisiones siguen en `capacidades.mjs` y `aprobaciones.mjs`.
