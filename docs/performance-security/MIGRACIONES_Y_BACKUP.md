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

## Purga al eliminar (Fase 12.1)

`memoryStore.cambiarEstado(id, "DELETED")` (el único camino: `DELETE /api/memory/:id` y la herramienta `delete_memory`):
1. Inserta el tombstone `(user_id, hash SHA-1 del texto normalizado, memory_id, fecha)`. **Sin texto.**
2. Vacía `valor`, `content`, `normalized_content`, `title`, `tags`, `source_reference`, `valid_from/until`, `supersedes_id`,
   y reemplaza `clave` (que contenía el texto normalizado) por `eliminado:<id>`. Quedan id, dueño, categoría, sensibilidad,
   importancia, fechas y estado.
3. ARCHIVED y SUPERSEDED **conservan** el contenido (recuperables). DELETED es terminal.

No hay índices FTS (SQLite sin FTS5 en uso: la recuperación es `LIKE` sobre la tabla), ni vectores (no hay proveedor de
embeddings), ni caché de recuerdos en memoria: no queda representación derivada que limpiar.

**El hash del tombstone** no guarda el texto, pero permite *comprobar* una suposición: quien tenga la base y adivine la frase
exacta puede confirmar que existió. Es el mínimo necesario para impedir que un respaldo antiguo la reintroduzca.

**Lo que esta purga NO borra** (no se afirma borrado físico irreversible):
- **Respaldos antiguos** creados antes del borrado: contienen el texto. Sin tombstone, se restauraría.
- **Historial de chat**: si el recuerdo se dijo en una conversación ("recuerda que…"), el mensaje sigue en `messages`.
- **Auditoría**: la tabla `audit` registra `memoria_guardada` con el texto del recuerdo en `meta` (chat "recuerda que…").
- **Páginas libres de SQLite y WAL**: el texto anterior puede seguir en bloques no reutilizados de `selah.db` y en `selah.db-wal`
  hasta un checkpoint y la reutilización de la página. Solo `VACUUM` (no ejecutado: requiere autorización) lo reescribiría.
- **Copias externas**: exportaciones JSON/CSV ya descargadas, sincronizaciones del disco, papelera del sistema.
- **Pérdida del registro de eliminaciones**: si se pierden los tombstones, un respaldo previo al borrado lo devuelve.

## Migraciones acumuladas (Fase 12.1) — probado sobre bases sintéticas

`abrirDb` no tiene número de versión: aplica en orden (1) `ESQUEMA` con `CREATE TABLE IF NOT EXISTS` (39 tablas),
(2) `asegurarColumna` aditivas, (3) rellenos idempotentes, (4) `INDICES` con `IF NOT EXISTS` (29). Nunca borra columnas ni filas.

| Motor | Tabla | Columnas añadidas | Relleno |
|---|---|---|---|
| v1 → auth | users | name_key, role (def. usuario), pin_hash, last_seen | name_key = normalizar(name) |
| v1 → multiusuario | messages | user_id, module, provider | ninguno: los mensajes v1 quedan sin dueño (no se asignan a nadie) |
| Crisis Intelligence | directorio | fuente, verificado, fecha_verificacion | — |
| Smart Productivity | tasks | descripcion, categoria, duracion_estimada, status, project_id, depends_on, updated_at | status = PENDING, depends_on = [] |
| Memory Engine | memory | category, title, content, normalized_content, source_type, source_reference, tags, importance, verification_status, sensitivity, last_accessed_at, valid_from, valid_until, status, supersedes_id | content = valor; normalized_content = lower(valor) |
| Sesiones | sessions | ultima_actividad | = created_at |
| Academic & Wellness | (tablas nuevas) | — | — |

`tests/migraciones.test.mjs` (5 pruebas, bases temporales): base vacía (esquema completo, WAL); base antigua sintética
(columnas añadidas, rellenos, datos y dueños conservados); base parcialmente migrada (columnas existentes sin relleno → se
completa); fallo a mitad (base bloqueada con `BEGIN EXCLUSIVE`: error explícito, datos intactos, el reintento completa);
reejecución (esquema y filas idénticos). `PRAGMA integrity_check = ok` y `foreign_key_check` vacío en todas.

Limitación: cada `ALTER` es su propia transacción implícita, así que un fallo deja la base *parcialmente migrada*. La prueba 3
muestra que la siguiente apertura la completa. No se probó con una copia de la base real (requiere autorización y `VACUUM INTO`
o la API de backup; nunca copiar `selah.db` sin `-wal/-shm`).

## Actualización controlada del servidor real (Fase 12.4 M) — procedimiento, NO ejecutado

**Ejecutado el 2026-12-01 (Fase 14), con autorización del propietario.** `VACUUM INTO` → `backups/selah-pre-fase14-2026-12-01T18-15-57-010Z.db`
(integrity_check ok, 39 tablas con las mismas filas). Sin escrituras ni conexiones desde el respaldo → PID 25164 detenido
(forzado, sin supervisor). Arranque: `node supervisor.mjs` lanzado con la ruta completa de node; `iniciar-supervisado.cmd`
también sirve desde una consola normal. Tras el arranque: quick_check ok, ninguna tabla con menos filas, `/api/me` → 401,
`/api/dev/login` → 404, escucha solo en 127.0.0.1.
Ojo: el supervisor lee `.env` al iniciar y se lo pasa al servidor, así que **un cambio en `.env` exige reiniciar el
supervisor**, no basta con que reinicie el servidor. Recuperación: detener el supervisor y el servidor, copiar el respaldo
como `selah.db` (borrando `selah.db-wal` y `selah.db-shm`) y arrancar.

El proceso real reportado como PID 25164 ejecuta código anterior a 12.x. En esta fase no se detuvo, no se reinició ni se
copió su base. Estos pasos requieren autorización del propietario y una ventana sin uso. Comandos en PowerShell, carpeta `SELAH`.

1. **Identidad.** `Get-CimInstance Win32_Process -Filter "ProcessId=25164" | Select ProcessId,ParentProcessId,CreationDate,CommandLine`
   → debe ser `node … server.mjs` (o `supervisor.mjs`) dentro de esta carpeta. Si el PID ya no existe o la línea de órdenes es
   otra, detenerse: el número se pudo reutilizar.
2. **¿Supervisor?** Revisar el `ParentProcessId`: si es `node supervisor.mjs` o `iniciar-supervisado.cmd`, detener el
   servidor solo reinicia otro. La tarea `schtasks /Query /TN "SELAH Local"` indica si arranca al iniciar sesión.
   El código anterior no tiene el bloqueo de instancia (`tomarBloqueo`), así que dos supervisores podían coexistir.
3. **Actividad.** `Get-NetTCPConnection -LocalPort 4173 -State Established` y preguntar al usuario: sin planes en
   espera de autorización, sin descargas ni grabación de voz en curso. Las programaciones (`/api/schedules`) se
   ejecutan solas: anotar la próxima.
4. **Respaldo consistente.** No copiar `selah.db` con el servidor en marcha: los cambios recientes pueden estar solo en
   `selah.db-wal`. Dos opciones válidas:
   - con el servidor **detenido** (paso 6 primero): copiar juntos `selah.db`, `selah.db-wal` y `selah.db-shm` si existen;
   - con el servidor **en marcha**: `node -e "const {DatabaseSync}=require('node:sqlite');new DatabaseSync('selah.db',{readOnly:true}).exec(\"VACUUM INTO 'respaldo-AAAAMMDD.db'\")"`
     (instantánea transaccional que incluye el WAL). Guardar el respaldo fuera de la carpeta del repositorio.
   Además, si se desea, el respaldo cifrado por usuario desde Administración → Datos.
5. **Integridad del respaldo.** Abrir la **copia** (nunca la original) y ejecutar `PRAGMA integrity_check;`
   (`ok`) y `PRAGMA foreign_key_check;` (vacío). Anotar recuentos de control:
   `SELECT COUNT(*) FROM` `users`, `messages`, `memory`, `tasks`, `moods`, `flashcards`; y `MAX(id)` de `messages`.
   La fecha de modificación de `selah.db` no demuestra nada: en WAL el archivo principal puede no cambiar durante horas.
6. **Detener.** Con supervisor: cerrar su ventana o `Ctrl+C` (envía «apagar» por IPC; `cerrar()` termina las SSE y sale).
   Sin supervisor: `Ctrl+C` en su consola. **No** `Stop-Process`/`taskkill /F`: en Windows no pasa por `cerrar()`.
   Ese comportamiento es el del código actual; el proceso real ejecuta código anterior: confirmar con el paso 1 que el
   PID desaparece y que el puerto 4173 queda libre (`Get-NetTCPConnection -LocalPort 4173`) antes de seguir.
   Si la tarea programada está activa, deshabilitarla temporalmente (`schtasks /Change /TN "SELAH Local" /DISABLE`).
7. **Migraciones.** No hay paso aparte: `abrirDb` aplica las acumuladas al arrancar (ver la tabla anterior). Ensayarlas antes
   en una carpeta copia del proyecto (la base está junto a `server.mjs`) con la copia del paso 4 como `selah.db`:
   `$env:SELAH_SIN_ENV="1"; $env:PORT="4199"; npm start` (sin `.env` real ni proveedores); comprobar arranque,
   `integrity_check` y los recuentos del paso 5. Borrar la carpeta de ensayo al terminar (contiene datos reales).
8. **Iniciar** el código actual con `iniciar-supervisado.cmd` (rehabilitar la tarea si se deshabilitó).
9. **Salud.** `Invoke-RestMethod http://127.0.0.1:4173/api/health` → `ok`.
10. **Autenticación.** Entrar con una cuenta real del propietario (lo hace el propietario, no un script) y cerrar sesión.
11. **Datos históricos.** Repetir los recuentos del paso 5 sobre la base en uso: deben ser ≥ los anotados; abrir
    Conversación, Memoria y Agenda y comprobar elementos conocidos.
12. **Configuración.** `HOST` debe seguir en `127.0.0.1`; `iniciar-remoto.cmd`/Cloudflare sin activar; `.env` sin cambios
    (comprobar solo que las variables existen, sin imprimir valores).
13. **Recuperación si falla.** Detener (paso 6), mover a un lado `selah.db*` actuales, restaurar los tres archivos
    copiados en el paso 4 (o el `.db` de `VACUUM INTO`, sin `-wal/-shm`), volver al commit anterior con
    `git switch --detach <commit>` y arrancar. Comprobar salud y recuentos.

**Estado observado el 2026-12-01 (solo lectura: `Get-CimInstance`, `Get-ChildItem`, `Get-NetTCPConnection`; nada abierto ni detenido):**
- PID 25164 = `node.exe server.mjs`, iniciado el 30/11 23:24, a la escucha en `127.0.0.1:4173`. Su padre (PID 4892) es un
  `bash.exe` iniciado en el mismo segundo, probablemente la consola de una sesión anterior del asistente: **no hay supervisor**
  ni canal IPC, y quizá tampoco una consola donde pulsar `Ctrl+C`.
- `selah.db` mide **4 KB** y `selah.db-wal` **2,7 MB** (última escritura 30/11 23:32). Los datos reales están casi todos en el
  WAL sin checkpoint: copiar solo `selah.db` perdería prácticamente todo. Por eso el paso 4 es obligatorio tal como está.
- Para este caso, el paso 6: si no hay consola, la única forma de detenerlo es forzarla (`Stop-Process -Id 25164`). SQLite en WAL
  no se corrompe por una terminación forzada (las transacciones confirmadas están en el WAL y se recuperan al abrir), pero se
  pierden las peticiones en curso. Hacerlo **solo después** del `VACUUM INTO` del paso 4 y sin actividad (paso 3).

Riesgos conocidos: las migraciones son aditivas y no versionadas (un fallo deja la base parcialmente migrada y la
siguiente apertura completa, prueba 3); no existe un paso automático de «bajar» migraciones, por eso el respaldo del paso 4
es obligatorio.
