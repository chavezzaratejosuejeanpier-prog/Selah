# Cambios

## Archivos modificados en esta sesión

| Archivo | Cambio |
|---|---|
| `server.mjs` | Respaldo sin recuerdos DELETED; respuesta de restore con `recuerdosOmitidos`/`aviso`; `uncaughtException` sale con código 1 |
| `lib/restore.mjs` | Columnas completas del Memory Engine; omite DELETED y tombstones; cuenta omitidos |
| `lib/scheduler.mjs` | Reclamo atómico de `last_run` antes del `await` |
| `public/js/views/administracion.js` | El toast de restauración muestra el aviso de recuerdos omitidos |
| `tests/http.test.mjs` | Prueba de respaldo ajustada al contrato correcto (ver PRUEBAS.md) |
| `package.json` | Añade `tests/fase12.test.mjs` a `test` y `tests/medir-rendimiento.mjs` a `check` |

Archivos nuevos: `tests/fase12.test.mjs`, `tests/medir-rendimiento.mjs`, `docs/performance-security/*`.

Cambios de la sesión anterior (solo `server.mjs`, sin documentar hasta ahora): ver BASELINE.md.

## Recuperación

`.backup-fase12/` contiene la versión **anterior a la Fase 12** de: `server.mjs`, `supervisor.mjs`, `lib/{db,backup,restore,security,scheduler}.mjs`,
`public/js/{app,sphere}.js`, `public/js/views/administracion.js`, `public/{style.css,sw.js}`, `tests/http.test.mjs`, `package.json`.
Sin `.env`, credenciales ni bases de datos.

Nota: las copias de `scheduler.mjs`, `http.test.mjs` y `package.json` se tomaron por error después de editarlas
y se reconstruyeron invirtiendo exactamente esas ediciones (verificado: `package.json` válido; la lógica original de
`last_run` y las aserciones originales están presentes).

Restaurar un archivo: `copy ".backup-fase12\restore.mjs" "lib\restore.mjs"` (ajustar la ruta destino).

## Propuesta de control de versiones (no ejecutada, requiere autorización)

`git init` local, sin remoto. El `.gitignore` actual ya excluye `.env`, `.env.*` (salvo `.env.example`), `selah.db*`,
`capturas/`, `logs/`, `node_modules/`. Antes de inicializar hay que añadir `.backup-fase115/` y `.backup-fase12/`.
Tras el commit inicial, las carpetas `.backup-*` sobran y pueden archivarse.
