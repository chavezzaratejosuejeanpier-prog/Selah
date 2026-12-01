# MODELO DE DATOS

La tabla `memory` ya existía con `id, user_id, clave, valor, created_at, updated_at`. La migración incremental añadió (sin borrar nada):

`category, title, content, normalized_content, source_type, source_reference, tags, importance, verification_status, sensitivity, last_accessed_at, valid_from, valid_until, status, supersedes_id`.

Tablas nuevas: `memory_tombstones` (user_id, hash, memory_id, creado) y `memory_settings` (user_id, mode, use_in_chat, updated_at). Índices: `(user_id, status, category)`, `(user_id, normalized_content)` y tombstone.

## Correspondencia solicitada

| Campo | Implementación |
|---|---|
| id / user_id | existentes |
| category / title / content | nuevos; `content` se sincroniza con `valor` |
| normalized_content | nuevo; `claveDe`/normalizarContenido |
| source_type / source_reference | nuevos (`usuario`, `chat`, `panel`, etc.) |
| tags / importance | nuevos (JSON y REAL 0..1) |
| verification_status | `CONFIRMADO` / `NO_CONFIRMADO` |
| sensitivity | `normal` / `sensible` |
| created_at / updated_at / last_accessed_at | nuevos/actualizados en cada lectura |
| valid_from / valid_until | nuevos; la vigencia decide `EXPIRED` |
| status / supersedes_id | nuevos; `ACTIVE`, `SUPERSEDED`, `ARCHIVED`, `EXPIRED`, `DELETED` |

`DELETED` se usa: el borrado es lógico para conservar auditoría y tumba. No se eliminan filas físicamente ni se tocan respaldos existentes.

## Migración

Versionada de forma implícita por `asegurarColumna`: si la columna no existe se añade; si existe, se conserva.Se probó con la estructura actual y con inserciones sintéticas de 10 000 recuerdos.
