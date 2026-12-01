# CAMBIOS REALIZADOS — Smart Productivity

## Archivos nuevos (30)

16 módulos en `lib/productivity/`, `tests/smart-productivity.test.mjs`, 16 documentos en `docs/smart-productivity/` y `rendimiento.json` (más este registro).

## Archivos modificados

| Archivo | Cambio |
|---|---|
| `lib/db.mjs` | Columnas aditivas en `tasks`, seis tablas nuevas, índices |
| `lib/automation.mjs` | `zipStore` exportado para reutilización |
| `lib/intelligence/tool-registry.mjs` | 94 herramientas, 26 nuevas de productividad |
| `server.mjs` | Productivity Engine, 8 endpoints de consulta, diagnóstico ampliado |
| `public/js/views/productividad.js` | Indicadores, prioridades y sugerencias reales |
| `public/js/views/administracion.js` | Diagnóstico de productividad |
| `public/js/voice/commands.js`, `engine.js` | Comandos de productividad |
| `package.json`, `README.md`, `PERMISOS.md` | Scripts y documentación |

## Problemas corregidos

1. Los reportes Word/Excel/PPT no devolvían `base64`, por lo que las herramientas de verificación fallaban.
2. `memoriasDe`/`briefing` devolvían Promise en contextos sincrónicos; se usó `await` donde correspondía.
3. El botón «Priorizar» mostraba éxito sin Consultar datos; ahora usa `/api/productivity/priorities`.
4. `vencimientos()` excluye tareas completadas; la prueba se ajustó al contrato real.
5. El constructor del registro usaba un nombre de variable inexistente (`productivity`).

## Verificación

`npm run check` OK · `npm test` 109/109 · 54 rutas en navegador · documentos verificados estructuralmente · rendimiento medido con datos sintéticos.
