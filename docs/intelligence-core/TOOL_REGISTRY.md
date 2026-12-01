# TOOL REGISTRY — 38 herramientas

`lib/intelligence/tool-registry.mjs` construye un `Map` ejecutable a partir de descriptores con: `nombre`, `descripcion`, `categoria`, `parametros` (JSON Schema: `type`, `properties`, `required`, `enum`, `min/max`, `pattern`), `resultado`, `roles`, `riesgo`, `aprobacion`, `dependencia`, `timeoutMs`, `offline`, `cancelable`, `efectos`, `disponible`, `ejecutar` y `verificar`.

`lib/herramientas.mjs` conserva el catálogo preparatorio de 12 entradas de la fase anterior; el registro ejecutable lo amplía sin duplicar la lógica de negocio.

| Categoría | Herramientas |
|---|---|
| Información (7) | `get_weather`, `get_earthquakes`, `get_tsunami_alerts`, `get_news`, `search_information`, `search_offline_library`, `search_universal` |
| Memoria (5) | `list_memory`, `search_memory`, `save_memory`, `search_notes`, `create_note` |
| Productividad (7) | `list_tasks`, `create_task`, `update_task`, `list_schedules`, `create_schedule`, `get_daily_briefing`, `get_calendar_events`* , `create_calendar_event`* |
| Documentos (3) | `generate_word`, `generate_excel`, `generate_powerpoint` |
| Sistema (3) | `list_available_apps`, `open_application`, `get_system_status` |
| Visión (2) | `analyze_authorized_image`*, `analyze_authorized_screen`* |
| Aprendizaje (4) | `list_study_cards`, `create_study_card`, `get_study_progress`, `analyze_text_similarity` |
| Bienestar (3) | `get_wellness_summary`, `get_user_goals`, `get_user_routines` |
| Seguridad (3) | `get_security_alerts`, `get_provider_status`, `get_assistant_status` |

\* No disponibles sin configuración: calendario (OAuth), visión (clave Gemini en el entorno de pruebas) y captura de pantalla (siempre requiere imagen autorizada; el reservado de cámara/pantalla no se activa automáticamente).

Con la clave de Gemini configurada, `analyze_authorized_image` pasa a estar disponible: 35 de 38. Sin clave: 34 de 38.

## Reglas

- `validarLlamadas()` solo acepta nombres del registro, disponibles y autorizados para el rol. Los campos desconocidos se descartan.
- No se aceptan rutas, comandos ni nombres de función arbitrarios.
- `open_application` usa la lista blanca de `automation.mjs` y no acepta `spawn` libre.
- Las herramientas de visión exigen un parámetro `imagen` base64; nunca activan cámara o pantalla por decisión del modelo.
- Cada herramienta declara una función `verificar()` que revisa evidencia (fuente, fila persistida, MIME del documento, etc.).

## Extensión

Para añadir una herramienta: agregar el descriptor en `crearRegistro()` con un `id` único, esquema de parámetros, `ejecutar` y `verificar`. El orquestador y el validador no necesitan cambios. `GET /api/intelligence/status` expone el registro resultante para diagnóstico.
