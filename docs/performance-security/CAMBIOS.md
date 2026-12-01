# Cambios

## Control de versiones (Fase 12.1)

Repositorio Git **solo local**, sin remoto. Configuración solo del repositorio (`core.autocrlf false`); la identidad global
ya existía y no se modificó. `.gitignore` ampliado con `*.db`, `*.db-wal`, `*.db-shm`, `*.sqlite*`, `.backup-*/`,
`selah-backup-*.json`, `selah-cifrado-*.json`, `*.tmp` (ya excluía `.env`, `.env.*` salvo `.env.example`, `selah.db*`,
`capturas/`, `logs/`, `node_modules/`). Antes del commit inicial se revisó qué entraba: ningún `.env`, base, respaldo ni
token, y `.env.example` solo tiene valores vacíos y `SELAH_DEV=0`.

Commits: `d74cee4` estado inicial (3.1.0 + Fase 12.0), y uno por bloque de la 12.1 (B, C, D, E, F, G, H, I, J y dos
continuaciones). `git log --oneline` los lista.

### Revertir un cambio

```
git log --oneline                    # localizar el commit
git show <commit> --stat             # ver qué archivos tocó
git diff <commit>~1 <commit>         # ver el cambio exacto
git revert <commit>                  # deshacerlo creando un commit nuevo (conserva el historial)
git checkout <commit>~1 -- <archivo> # recuperar solo un archivo como estaba antes de ese commit
```

`git revert` no toca `selah.db` ni `.env` (no están versionados). Revertir el bloque B reabre el defecto A1.

## Fase 12.2 — commits y archivos

Un commit por bloque: `f600fd7` A, `d4fa98f` B, `ec8602f` C, `9ddc9be` D, `22ec4d2` E, `c33d6ae` F, `1ed76e4` G,
`4126c21` y `1e0ac53` H, más el de esta documentación. Revertir uno con `git revert <commit>` reabre su hallazgo
(SEGURIDAD.md); D y E cambian `server.mjs` en las mismas zonas, conviene revertirlos juntos.

| Archivo | Bloques | Cambio |
|---|---|---|
| `lib/intelligence/orchestrator.mjs`, `executor.mjs`, `provider-adapter.mjs`, `config.mjs`, `tool-registry.mjs` | A, B | Aprobaciones de un uso, autorización de escrituras del modelo, revalidación, dependencias, paralelismo; señal por paso, tiempo global, TIMEOUT/UNKNOWN_OUTCOME/PARTIAL |
| `lib/cancelacion.mjs` (nuevo) | B | Señal del paso en `AsyncLocalStorage` |
| `lib/providers.mjs` | A, B | `systemInstruction`; `pedir()` usa la señal del paso |
| `lib/system/engine.mjs`, `windows-adapter.mjs` | B | `execFile` con señal; opción `execImpl` |
| `lib/restore.mjs` | C | `validarFilas`, `RespaldoInvalido` |
| `supervisor.mjs` | D | Reescrito: bloqueo de instancia, IPC, backoff, apagado ordenado |
| `lib/intelligence/events.mjs` | E | Sin conjuntos vacíos; `suscritos()` |
| `lib/security.mjs` | G | `Limitador.espera()` |
| `server.mjs` | C, D, E, G, H | 400/422 en restore; `instancia` y `sse` en salud, salida 3, `cerrar()`; registro y límites SSE, revocación; `Retry-After`; login sin enumeración; teselas 403 en solo local |
| `public/js/intel-plan.js` | E | Reconexión con backoff y `?desde` |
| `public/js/vision/camera.js`, `screen.js`, `views/bienestar.js`, `views/vision.js`, `app.js`, `voice.js` | F, H | Liberación de streams, blobs, listeners y PiP; sin doble montaje del panel; solo local en voz |
| `public/js/core.js` | G, H | Deduplicación de GET y 429; `pedirPin()` |
| `public/js/views/administracion.js` | H | Diálogo de PIN |
| `lib/connectors/local-ai.mjs` | H | Ruta de Ollama desde `LOCALAPPDATA` |
| `package.json` | A–G | 5 archivos de prueba nuevos en `test` |
| `tests/` | A–H | Ver PRUEBAS.md |

## Archivos modificados en la Fase 12.1

| Archivo | Cambio |
|---|---|
| `server.mjs` | Login sin autorregistro, `PIN_NO_CONFIGURADO`, PIN nuevo 6–8; `POST /api/admin/users`, `PUT /api/admin/users/:id/pin`, `tiene_pin`; dev login exige PIN; CSV con `aCSV` y tipo cerrado; `memoriasDe` con `memoriaParaPrompt`; `soloLocalDe` en chat, TTS y visión; preferencias tipadas |
| `lib/memory/store.mjs` | Purga del contenido al eliminar |
| `lib/memory/privacy.mjs` | `memoriaParaPrompt`, `MODOS_SIN_IA_EXTERNA` |
| `lib/providers.mjs` | `pedir` exportado, redirecciones mismo origen, límite 5 MB; `responderIA({soloLocal})` |
| `lib/intelligence/orchestrator.mjs` | Sin Gemini en SOLO_LOCAL/SIN_IA_EXTERNA |
| `lib/intelligence/tool-registry.mjs` | Herramientas de lectura de memoria solo `ACTIVE` |
| `lib/system/files.mjs` | Ruta real frente a junctions intermedias, nombres reservados, `:`, `.env.*`, `COPYFILE_EXCL` |
| `lib/system/hardware.mjs` | Almacenamiento informa solo la unidad |
| `lib/productivity/documents.mjs`, `lib/automation.mjs` | `protegerCelda` ampliado; `esc` XML sin caracteres de control |
| `public/js/app.js` | Login reconoce `PIN_NO_CONFIGURADO`; enlaces del buscador con `urlExterna` |
| `public/js/core.js` | `urlExterna()` |
| `public/js/views/administracion.js` | Formulario de alta, botón PIN por cuenta, chip "sin PIN", textos de ayuda |
| `public/js/views/seguridad.js` | PIN propio 6–8; versión CISA escapada |
| `public/js/views/territorio.js`, `actualidad.js` | `urlExterna` en enlaces externos |
| `public/index.html` | Texto del pie del login |
| `package.json` | 6 archivos de prueba nuevos en `test` |
| `.gitignore` | Bases, WAL, respaldos y temporales |

Pruebas: ver PRUEBAS.md.

## Fase 12.0

| Archivo | Cambio |
|---|---|
| `server.mjs` | Respaldo sin recuerdos DELETED; `recuerdosOmitidos`/`aviso` en restore; `uncaughtException` sale con 1 |
| `lib/restore.mjs` | Columnas completas del Memory Engine; omite DELETED y tombstones |
| `lib/scheduler.mjs` | Reclamo atómico de `last_run` |
| `public/js/views/administracion.js` | Aviso de recuerdos omitidos |

`.backup-fase12/` conserva la versión anterior a la Fase 12 (sin `.env` ni bases). Con Git ya no hace falta: el commit
`d74cee4` contiene el estado de partida de la 12.1, y `.backup-*/` está excluido del repositorio.

## Fase 12.3 — commits

| Commit | Bloque |
|---|---|
| a623498 | A (G2) límite propio para estáticos, 304 |
| cf466e9 | B bloqueo del chat (bucle MutationObserver ↔ `setEstado`) |
| 15fe89e | Historial: conservación, «¿Confirmas?» tras navegar, origen auditado |
| a12e55d | C1 tarjeta de plan; Autorizar/Cancelar en todas las copias |
| a3ab0d8 | D modales (focus trap, nombre, foco) y logout unificado |
| 15679c8 | E animación de la Sala de Crisis |
| a9ffff3 | C2/C3 invitado y logout; selectores de capacidades |
| 46a662e | G indicadores del panel por su origen |
| b50a7f0 | PWA: versión de caché y prueba de precarga |
| c5eaf4b | Pruebas sin credenciales reales |
| 4a341ec | CSS `.enlace`, accesibilidad, objetivos táctiles |

Archivos: `server.mjs`, `public/sw.js`, `public/style.css`, `public/index.html`, `public/js/{app,core,sphere,intel-plan,capacidades-ui}.js`,
`public/js/views/{feria,memoria,administracion,seguridad,panel,nucleo}.js`, `package.json`,
`tests/{peticiones,frontend,sse,estabilizacion}.test.mjs`, `tests/{sin-claves,sse-prolongada,medir-rendimiento}.mjs`.
