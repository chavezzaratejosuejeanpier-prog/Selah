# CAMBIOS REALIZADOS — System Control

## Archivos nuevos (31)

11 módulos en `lib/system/`, 1 suite (`tests/system-control.test.mjs`), 20 documentos en `docs/system-control/` y 3 documentos en `docs/validacion-real/` (más el JSON de resultados).

## Archivos modificados

| Archivo | Cambio |
|---|---|
| `server.mjs` | System Engine, 10 endpoints de consulta, diagnóstico ampliado |
| `lib/automation.mjs` | `abrirAplicacion()` devuelve PID para verificación |
| `lib/intelligence/tool-registry.mjs` | 68 herramientas, 17 nuevas de sistema |
| `public/js/views/control.js` | Resumen real de CPU/RAM/disco y lista de perfiles |
| `public/js/views/administracion.js` | Diagnóstico del sistema |
| `public/js/voice/commands.js`, `engine.js` | Comandos de sistema y perfiles |
| `package.json`, `README.md`, `PERMISOS.md` | Scripts y documentación |
| `docs/{intelligence-core,voice-engine,vision-engine}/PENDIENTES.md` | Nota de Gemini no ejecutado |

## Problemas corregidos

1. `abrirAplicacion` no exponía PID verificable.
2. El analizador de GPU convertía valores no numéricos en 0; ahora son `NO_DISPONIBLE`.
3. `systemEngine` se construía después del registro de herramientas; se reordenó la inicialización.
4. Los comandos de voz de sistema podían confundirse con comandos de visión; se separaron.
5. La vista de Control no mostraba telemetría real; ahora consulta los endpoints.

## Verificación

`npm run check` OK · `npm test` 101/101 · 54 rutas · validaciones reales documentadas.
