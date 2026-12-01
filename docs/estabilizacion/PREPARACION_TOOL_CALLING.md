# PREPARACIÓN PARA INTELLIGENCE CORE — FASE 1.5

**No se implementó un agente autónomo ni tool calling.** Solo se creó un catálogo de descriptores en `lib/herramientas.mjs` con 12 herramientas. `validarHerramientas()` comprueba que todas tengan nombre único, descripción, respuesta, permisos, riesgo, parámetros y timeout válido. El módulo **no ejecuta nada**.

| Herramienta | Parámetros | Validación | Permiso | Riesgo | Aprobación | Dependencia | Timeout | Cancelable |
|---|---|---|---|---|---|---|---|---|
| `clima` | lat, lon | lat ±90, lon ±180 | — | READ_ONLY | no | Open-Meteo | 15 s | no |
| `sismos` | min (`2.5/4.5/todos`) | hasta 100 | — | READ_ONLY | no | USGS | 15 s | no |
| `noticias` | tema, limite | tema 120, límite 1-20 | — | READ_ONLY | no | Google News | 15 s | no |
| `busqueda` | q | 2-120 chars | — | READ_ONLY | no | Wikipedia / News | 15 s | no |
| `memoria` | accion, texto | texto 3-240, máx 20 | escribir | WRITE | sí | SQLite | 15 s | no |
| `notas` | accion, titulo, cuerpo | título 120, cuerpo 8000 | escribir | WRITE | sí | SQLite | 15 s | no |
| `tareas` | accion, titulo | título 160 | escribir | WRITE | sí | SQLite | 15 s | no |
| `agenda` | nombre, hora, accion | HH:MM, nombre 80 | escribir | WRITE | sí | SQLite + scheduler | 15 s | no |
| `documentos` | tipo, titulo, lineas | 200 líneas × 500 | herramientas | WRITE | sí | OOXML local | 10 s | no |
| `aplicaciones` | id (lista blanca) | 7 ids fijos | herramientas | SYSTEM | sí | Windows | 5 s | no |
| `vision` | imagen, pregunta | 100-4 M chars, 500 | herramientas | EXTERNAL | sí | Gemini | 60 s | sí |
| `estado` | — | — | administrar | READ_ONLY | no | local | 5 s | no |

## Decisiones de arquitectura para el futuro orquestador

1. **Registro, no duplicación**: el orquestador deberá resolver estas herramientas a las funciones existentes en `lib/providers.mjs`, `lib/intents.mjs`, `lib/automation.mjs` y rutas de `server.mjs`, sin reimplementarlas.
2. **Autorización antes de ejecutar**: comprobar `capacidadesDe(rol)` y `autorizar(rol, metodo, ruta)` antes de cualquier llamada. El modelo nunca concede permisos.
3. **Aprobación**: las herramientas con `aprobacion: true` deben usar el mismo mecanismo que `POST /api/intents/aprobar` (ID, expiración 5 min, usuario, un solo uso). `SYSTEM` y `SENSITIVE` requieren confirmación explícita.
4. **Datos no confiables**: los resultados de herramientas se devuelven al modelo bajo el mismo bloque `DATOS DE CONTEXTO` que la memoria, nunca como instrucciones.
5. **Sin comandos arbitrarios**: `aplicaciones` solo acepta la lista blanca; no se expone `spawn` con texto libre.
6. **Límites**: respetar los timeouts del catálogo y los límites de petición existentes (chat 30/min, voz 20/min, general 240/min).
7. **Acciones compuestas**: no están permitidas todavía. Si se añaden, cada paso debe ser aprobado o claramente incluido en una aprobación agrupada y auditada.

## Prueba

`validarHerramientas()` → `{ ok: true, errores: [] }`, 12 herramientas, `aplicaciones.aprobacion === true`, `clima.aprobacion === false`.
