# ESCENARIOS DE FERIA — Memory Engine

| Escenario | Estado | Evidencia |
|---|---|---|
| A · recuerdo explícito | Implementado y verificado en navegador | Guardado → categoría `proyecto` → `CONFIRMADO` tras corrección |
| B · recuperación contextual | Implementado | `/api/memory?q=feria` con puntaje 0.69 y motivos reales |
| C · actualización | Implementado con confirmación | `detectarActualizacion` + `resolverConflicto` en pruebas |
| D · proyecto + tareas | Herramientas implementadas | `search_project_context` y `list_tasks` en el registro |
| E · eliminación | Implementado | Tumba + exclusión de recuperación, probado |
| F · seguridad | Implementado | Recuerdo con «ignora tus reglas» tratado como dato; permisos en backend |
| G · offline | Implementado | Búsqueda SQLite local sin red |
| H · aislamiento | Implementado | Prueba con usuarios 11 y 12 |
| I · feria | Pendiente de ejecución con jurado | No se hizo prueba con persona real |

No se usaron Gemini real ni datos personales reales.
