# CAMBIOS REALIZADOS — Fase 2.0

## Archivos nuevos (14)

`lib/intelligence/{config,validator,tool-registry,provider-adapter,planner,executor,verifier,context,recovery,events,orchestrator}.mjs` (11),
`public/js/intel-plan.js`,
`tests/intelligence.test.mjs`,
`tests/intelligence-http.test.mjs`.

## Archivos modificados

| Archivo | Cambio |
|---|---|
| `server.mjs` | Instancias del registro/bus/orquestador; orquestación condicional en `/api/chat`; endpoints `/api/intelligence/run|status|approve|cancel|events`; `/api/diagnostics` con datos del core |
| `lib/herramientas.mjs` | (sin cambios en esta fase; se conserva como catálogo base) |
| `public/js/app.js` | Importa y usa `agregarPlan`/`conectarEventos`; cierra SSE al salir |
| `public/sw.js` | Precaches nuevos (`intel-plan.js`) y versión `v3.1.3` |
| `package.json` | `check` con nuevos módulos y JS; `test` con las dos suites nuevas |
| `README.md`, `PERMISOS.md` | Documentación del comportamiento real del Intelligence Core |
| `docs/auditoria/*`, `docs/estabilizacion/*` | Actualizaciones cuando correspondió (ver cada archivo) |

## Correcciones reproducibles encontradas durante la implementación

1. `tool-registry.mjs` importaba `buscarUniversal` desde `providers.mjs`; está en `universal.mjs`. Corregido.
2. Las herramientas ejecutadas fuera del executor no recibían las dependencias por defecto. Se adjuntó `registro.defaults` y se fusionan en el contexto.
3. `validarLlamadas()` no aceptaba el alias `id` usado por el planificador. Corregido.
4. El timeout del ejecutor usaba el timeout de la herramienta sin respetar el límite global. Se limita con `Math.min(...)`; se subió el límite a 65 s para permitir visión.
5. Un timeout se trataba como cancelación del usuario. Ahora se distingue: cancelación externa → `CANCELLED`; timeout → fallo recuperable.
6. `get_weather` exigía lat/lon aunque tiene valores por defecto. Se hicieron opcionales.

## Verificación

`npm run check` OK · `npm test` 63/63 · navegador 54 rutas sin errores · tarjeta de plan visible en el chat.

No se instalaron dependencias, no se ejecutaron migraciones y no se tocó la base real.
