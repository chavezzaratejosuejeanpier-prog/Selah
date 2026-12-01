# Seguridad — hallazgos con evidencia

No se afirma que SELAH sea completamente seguro. Solo se lista lo revisado en esta sesión.

## Corregidos

| ID | Prioridad | Hallazgo | Evidencia | Corrección |
|---|---|---|---|---|
| S1 | **P0** (datos privados) | Restaurar un respaldo **reintroducía como ACTIVE los recuerdos eliminados**, incluso los borrados *antes* de crear el respaldo. El borrado es lógico (`status='DELETED'`, el contenido queda en la base), el respaldo exportaba `SELECT *` y la restauración copiaba solo `clave/valor` (perdiendo además `status`, categoría, sensibilidad…) sin consultar `memory_tombstones`. | `tests/fase12.test.mjs` fallaba antes del cambio; la prueba HTTP previa *afirmaba* este comportamiento. | Ver MIGRACIONES_Y_BACKUP.md. |
| S2 | P1 | Programador: dos ticks del mismo minuto (intervalo 30 s) con la acción `resumen` esperando red podían **duplicar el aviso**: `last_run` se marcaba después del `await`. | Prueba con dos ejecuciones en paralelo: 2 avisos antes, 1 después. | Reclamo atómico `UPDATE … WHERE last_run != hoy` antes de cualquier `await`. |
| S3 | P1 (introducido por la sesión anterior) | `uncaughtException` solo registraba y dejaba el proceso vivo en estado indefinido (p. ej. `EADDRINUSE` en `listen` → proceso sin servidor). | Lectura de código. | Registrar y `process.exit(1)`; `supervisor.mjs` reinicia con backoff. `unhandledRejection` sigue solo registrando. |

Contrapartida de S3: sin supervisor (`iniciar.cmd`), un error no capturado ahora detiene SELAH en vez de dejarlo
en estado incierto. Con `iniciar-supervisado.cmd` se reinicia solo.

## Verificado sin cambios (correcto)

- **SELAH_DEV**: solo habilita `POST /api/dev/login` (admin con PIN `SELAH_DEV_PIN`, 1234 por defecto) y `detalle` en errores 500. `.env` real tiene `SELAH_DEV=0` → la ruta devuelve 404. Para Exhibición/Producción: mantener `0`.
- **Origen de IP en limitadores**: solo `socket.remoteAddress`; no confía en `X-Forwarded-For` → el límite de PIN no se elude con cabeceras.
- **PIN**: scrypt + sal de 16 bytes, comparación `timingSafeEqual`. Límite 6 intentos/min por IP+nombre. Desde la Fase 12.1, PIN nuevo de 6 dígitos ⇒ 10⁶ combinaciones ⇒ ~115 días para recorrer el espacio completo a 6/min desde una IP (~58 de media) (antes 4 dígitos ≈ 28 h). Sigue sin ser suficiente detrás de un túnel (A5).
- **Cookies**: `HttpOnly; SameSite=Lax`, `Secure` si llega por HTTPS. Escrituras exigen `Origin` igual a `Host` (o sin `Origin`, cliente local).
- **CSP**: `script-src 'self'` sin `unsafe-inline`, `object-src`/`frame-src`/`frame-ancestors 'none'`, `connect-src 'self'`. `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer`.
- **XSS (muestra)**: chat (`nodoMensaje`), tarjetas de aprobación y `toast` escapan con `esc()`. **No** se auditaron los 198 `innerHTML` restantes.
- **Vision Engine**: `Promise.race` va acompañado de un `AbortController` cuya señal se pasa a `fetch`; el timeout **sí** cancela la solicitud y libera listeners en `finally`.
- **Executor**: la señal se propaga a cada herramienta; que la cancelación sea real depende de que cada herramienta la respete (no auditado herramienta por herramienta).
- **SSE** `/api/intelligence/events`: exige sesión, filtra por `userId`, limpia latido y suscripción en `close`.
- **Service worker**: no intercepta `/api/`; caché versionada (`selah-v3.1.6-ui`) con borrado de cachés antiguas.
- **Fuentes**: sin referencias a Google Fonts en `public/` y CSP sin dominios de fuentes externos.

## Fase 12.1 — corregidos (cada uno con prueba de regresión)

| ID | Prioridad | Hallazgo | Corrección |
|---|---|---|---|
| A1 | **P1** | Registro abierto y toma de cuentas sin PIN (ver arriba). | El login ya no crea cuentas: nombre desconocido → 403 `PIN_INCORRECTO` (misma respuesta que un PIN malo, no revela nombres). Cuenta sin PIN → 403 `PIN_NO_CONFIGURADO`; el visitante no puede fijarle PIN. Alta y recuperación solo por admin (`POST /api/admin/users`, `PUT /api/admin/users/:id/pin`, que revoca las sesiones de esa cuenta). PIN nuevo o cambiado: 6–8 dígitos; los PIN antiguos de 4–5 siguen entrando. `/api/dev/login` exige el PIN de cuentas existentes. Creación del primer admin síncrona (sin `await` entre `COUNT` e `INSERT`): sin carrera en un proceso. La base real tiene 2 cuentas, ambas con PIN: nadie queda bloqueado (consulta de solo lectura). |
| A2 | P2 | El contenido de un recuerdo eliminado seguía en `selah.db`. | `cambiarEstado(DELETED)` vacía `valor`, `content`, `normalized_content`, `clave` (contenía el texto normalizado), título, etiquetas, referencia y vigencia. Ver límites en MIGRACIONES_Y_BACKUP.md. |
| S4 | **P1** | **SOLO_LOCAL/SIN_IA_EXTERNA no se aplicaba**: el chat (`responderIA`) y el orquestador enviaban mensaje, historial y memoria a Anthropic/OpenAI/Gemini/GitHub si había clave; solo el endpoint informativo del router respetaba el modo. | `responderIA({soloLocal})`, orquestador condicionado a `prefs.aiMode`, `/api/tts` → 501 (voz del navegador), `/api/vision` → 403 en modo local. |
| S5 | **P1** | `use_in_chat = 0` solo impedía *guardar*; los recuerdos seguían yendo al prompt mientras SELAH respondía "No usaré recuerdos". | `memoriaParaPrompt()` en `memoriasDe`. |
| S6 | P2 | Recuerdos `sensitivity: sensible` (salud, credenciales confirmadas) entraban en prompts externos. | Excluidos de cualquier prompt. |
| S7 | P2 | Junction/symlink en una carpeta **intermedia** permitía leer y copiar fuera de la raíz autorizada (solo se hacía `lstat` del último componente). Comprobado: la prueba falla con el código anterior. | `resolver()` compara la ruta real del ancestro existente con la raíz real; además bloquea nombres de dispositivo (CON, NUL, COM1…), `:` (flujos NTFS, `D:relativo`), punto/espacio final y `.env.*`. `copiar` usa `COPYFILE_EXCL`. |
| S8 | P2 | CSV de `/api/reports/export` sin protección de fórmulas (`=HYPERLINK(…)` en una meta se ejecutaba en Excel); `tipo` sin validar en `Content-Disposition`. | Reutiliza `aCSV`/`protegerCelda` (ahora también espacios iniciales y LF; números intactos); nombre con tipo de lista cerrada. `esc()` de XML quita caracteres de control. XLSX: ya solo usaba celdas `inlineStr`, sin `<f>` ni macros. |
| S9 | P2 | `pedir()` seguía redirecciones a cualquier origen y no limitaba tamaño. | Redirección solo al mismo origen (máx. 3), `Content-Length` > 5 MB rechazado. Inventario: todos los destinos salientes son constantes; la entrada solo viaja codificada en query/path. Ninguna herramienta acepta una URL. |
| S10 | P2 | `href`/`window.open` con URLs de USGS, RSS y del buscador aceptaban `javascript:`/`data:` (la CSP lo frenaba, pero era la única barrera). | `urlExterna()` en `core.js` (solo http/https). |
| S11 | P3 | `PUT /api/prefs` guardaba cualquier JSON (HTML en `lat` acababa en `value="…"`): self-XSS. | Cada preferencia toma el tipo de su valor por defecto. |
| S12 | P3 | Telemetría (visible para invitado) incluía la ruta completa con el usuario de Windows. | Solo la unidad (`C:\`). |
| S13 | P3 | Herramientas `list/search` de memoria devolvían archivados y filas eliminadas. | Solo `ACTIVE`. |

**XSS — 198 `innerHTML`** (escáner en Node + revisión manual): 56 estáticos, 80 solo con valores escapados (`esc`,
`icono`, números), 62 marcados → revisadas **todas** sus expresiones a mano: ids, números, clases internas, ternarios con
literales y constantes de `data.js`. Chat (incluidas respuestas de IA), USGS/NOAA/CISA, memoria, programaciones, directorio
y noticias escapan con `esc()`. Restos corregidos: S10, S11 y la versión del catálogo CISA. Seguimiento: 0 conocidos.

**Invitado**: sonda en servidor temporal por todos los GET (sin rutas de red externa). Sin acceso a administración, exportación,
escritura, planes ni datos de otras cuentas; único dato del equipo expuesto era S12.

**Catálogo (150)**: `tests/catalogo.test.mjs` verifica identificadores únicos, esquemas cerrados con cadenas acotadas, roles
(invitado sin herramientas), aprobación obligatoria para EXTERNAL/SYSTEM/SENSITIVE y para efectos de borrado, archivos,
procesos, programaciones y memoria, timeouts ≤ 60 s y solicitudes manipuladas (herramienta inventada, rol ajeno, tipos
inválidos, `userId`/`rol` inyectados).

## Abiertos

| ID | Prioridad | Riesgo | Recomendación |
|---|---|---|---|
| A3 | P3 | Restaurar un archivo que no trae `created_at`/`updated_at` → error 500 (transacción revertida, sin pérdida de datos). | Responder 400 con mensaje claro. |
| A4 | P3 | `atributosCookie` confía en `X-Forwarded-Proto` para añadir `Secure`; solo puede romper la sesión del propio cliente. | Aceptable. |
| A5 | P3 | Túnel (`iniciar-remoto.cmd`): todos los clientes comparten la IP 127.0.0.1 en los limitadores, así que un atacante agota el límite de PIN de los demás. | No exponer. Si se expone, limitar también por cuenta con bloqueo progresivo. |

No revisado: prompt injection con casos adversarios y cancelación real en cada herramienta (ver PENDIENTES.md).
