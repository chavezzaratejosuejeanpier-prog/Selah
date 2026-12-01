# Migraciones, respaldo y recuerdos eliminados

## Respaldo cifrado (`lib/backup.mjs`) — sin cambios

AES-256-GCM, clave derivada con scrypt + sal aleatoria por archivo, IV de 12 bytes, tag GCM.
Verificado por pruebas existentes y nuevas: contraseña incorrecta → 400; archivo modificado → rechazado por GCM;
formato/versión desconocidos → rechazados. La contraseña no se guarda. No se probó escritura atómica en disco
porque el respaldo se entrega al navegador y no se escribe en el servidor.

## Recuerdos eliminados (sección 12) — corregido

Cambios:
1. `construirRespaldo` (server.mjs) ya **no exporta** filas `memory` con `status='DELETED'`.
2. `restaurarDatos` (lib/restore.mjs) restaura las columnas del Memory Engine (`status`, `category`, `content`,
   `sensitivity`, `importance`, `tags`, vigencia…) en vez de solo `clave/valor`: un recuerdo ARCHIVED sigue ARCHIVED.
3. Al restaurar, se **omite** cualquier recuerdo que (a) venga marcado DELETED en el respaldo o (b) cuyo hash
   coincida con un tombstone del usuario. `memory_tombstones` no se borra al restaurar.
4. La respuesta de `/api/admin/restore` incluye `recuerdosOmitidos` y `aviso`; Administración muestra el aviso.
   `filas` ya no cuenta los omitidos.

Qué ocurre si también se pierde el registro de eliminaciones (base nueva sin tombstones):
- Respaldos creados **antes** de este cambio contienen las filas DELETED con su contenido: se omiten por (a).
- Un respaldo tomado **antes** de que el usuario borrara un recuerdo lo contiene como ACTIVE; sin tombstone
  **no hay forma de saber que fue borrado** y se restaurará. Limitación inherente: no se promete eliminación
  irreversible mientras existan respaldos antiguos. Recomendación al usuario: tras borrar algo sensible,
  generar un respaldo nuevo y destruir los anteriores.
- `supersedes_id` no se restaura (los ids cambian al reinsertar).

Probado solo sobre bases temporales (`tests/fase12.test.mjs`, `tests/http.test.mjs`). La base real no se tocó.

## Migraciones acumuladas — NO completado

No se construyó la matriz de migraciones ni se probaron los 7 escenarios (base vacía, versión anterior,
parcialmente migrada, reejecución, fallo intermedio, datos históricos, aislamiento). Lo único observado:
`abrirDb` usa `CREATE TABLE/INDEX IF NOT EXISTS` y `asegurarColumna(...)`, lo que hace la reejecución idempotente
en principio, y activa `journal_mode = WAL`. No se evaluó una copia de la base real (requiere autorización
expresa y `VACUUM INTO` o la API de backup de SQLite, nunca copiar `selah.db` sin sus `-wal/-shm`).
