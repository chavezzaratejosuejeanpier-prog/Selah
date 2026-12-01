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
