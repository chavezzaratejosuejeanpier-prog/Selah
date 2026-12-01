# MIGRACIONES

**No se ejecutaron migraciones ni se modificó la base de datos real.**

El Intelligence Core no añade tablas: planes, pasos, eventos, resultados e idempotencia viven en memoria con límites explícitos (200 eventos por usuario; planes se eliminan al terminar). La bitácora existente `audit` ya tiene columnas `action`, `meta` e `ip`, suficientes para registrar planes y decisiones.

## Datos persistentes utilizados

Solo tablas existentes de `lib/db.mjs`: `messages`, `memory`, `notes`, `tasks`, `schedules`, `flashcards`, `biblioteca`, `readings`, `moods`, `routines`, `audit`. Todas las consultas filtran por `user_id`.

## Si en el futuro se requiere persistencia de planes

Propuesta (no implementada): tablas `plans`, `plan_steps`, `tool_runs` con `user_id`, identificadores, estados, tiempos y resúmenes sanitizados. Requisitos: migración versionada y no destructiva, prueba con copia temporal, procedimiento de recuperación, sin secretos ni imágenes, y sin cadenas de razonamiento del proveedor. Requiere autorización explícita.

## Verificación en esta fase

- `tests/http.test.mjs`, `tests/roles.test.mjs`, `tests/intelligence-http.test.mjs` usan copias del proyecto y bases SQLite temporales.
- El archivo `selah.db` de este workspace no existe todavía (se crea al iniciar); la copia antigua en `Downloads\SELAH\SELAH\selah.db` conserva su fecha del 25/11/2026.
