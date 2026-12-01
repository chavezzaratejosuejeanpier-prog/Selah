# MIGRACIONES

Cambios aplicados (todos aditivos, probados en bases temporales):

1. Columnas nuevas en `memory` mediante `asegurarColumna()`; las filas antiguas conservan `clave`/`valor` y reciben `content = valor` y `normalized_content` cuando faltan.
2. Tablas `memory_tombstones` y `memory_settings` con `CREATE TABLE IF NOT EXISTS`.
3. Índices `idx_memory_user_status`, `idx_memory_normalized` e `idx_tombstones_user`.

Compatibilidad: el facade `lib/memory.mjs` mantiene `extraerRecuerdo`, `claveDe` y `formatearMemoria`; las 76 pruebas anteriores siguen pasando.

Procedimiento de recuperación: no hay borrado destructivo; basta con conservar el archivo SQLite original. Si una columna nueva no existe, la migración la añade en el próximo arranque. No se ejecutó sobre una base real: en este workspace `selah.db` todavía no existe.

Respaldo/restauración: `backup.mjs` y `restore.mjs` no cambiaron; la restauración sigue reemplazando solo datos del usuario actual y respeta la lista blanca de columnas. Las tumbas se restauran con el usuario.
