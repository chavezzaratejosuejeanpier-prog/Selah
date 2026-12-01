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
| A1 | **P1** | Registro abierto y toma de cuentas sin PIN (ver arriba). | El login ya no crea cuentas: nombre desconocido → 403 `PIN_INCORRECTO` (misma respuesta que un PIN malo, no revela nombres). Cuenta sin PIN → 403 (desde 12.2 H, la misma respuesta genérica; ver H1); el visitante no puede fijarle PIN. Alta y recuperación solo por admin (`POST /api/admin/users`, `PUT /api/admin/users/:id/pin`, que revoca las sesiones de esa cuenta). PIN nuevo o cambiado: 6–8 dígitos; los PIN antiguos de 4–5 siguen entrando. `/api/dev/login` exige el PIN de cuentas existentes. Creación del primer admin síncrona (sin `await` entre `COUNT` e `INSERT`): sin carrera en un proceso. La base real tiene 2 cuentas, ambas con PIN: nadie queda bloqueado (consulta de solo lectura). |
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
| A4 | P3 | `atributosCookie` confía en `X-Forwarded-Proto` para añadir `Secure`; solo puede romper la sesión del propio cliente. | Aceptable. |
| A5 | P3 | Túnel (`iniciar-remoto.cmd`): todos los clientes comparten la IP 127.0.0.1 en los limitadores, así que un atacante agota el límite de PIN de los demás. | No exponer. Si se expone, limitar también por cuenta con bloqueo progresivo. |

## Fase 12.2 — corregidos (cada uno con prueba que falla con el código anterior)

| ID | Prioridad | Hallazgo | Corrección |
|---|---|---|---|
| I1 | **P1** | Flujo de aprobación roto: el paso en espera no llegaba a los resultados (la tarjeta nunca mostraba Autorizar) y una aprobación servía para cualquier paso y varias veces. | Solo aprobaciones pedidas por el servidor, por su dueño, con la firma de los parámetros, vencimiento de 10 min y consumidas al usarse (`inyeccion.test.mjs` 12–13). |
| I2 | **P1** | Escrituras propuestas por Gemini se ejecutaban sin autorización si la herramienta no la exigía por sí misma (texto inyectado → `create_task`, `save_memory`…). | Toda herramienta no READ_ONLY que propone el modelo espera autorización (casos 11, 16, 18). |
| I3 | P2 | Parámetros `{{step-n}}` no se revalidaban tras sustituir: el resultado de una herramienta podía llevar a otra argumentos fuera de esquema. | Revalidación contra el esquema tras sustituir. |
| I4 | P2 | Dependencias ignoradas: un paso se ejecutaba aunque su dependencia hubiera fallado. | `BLOCKED`. |
| I5 | P2 | Lecturas por encima de `maxParalelas` nunca se ejecutaban. | Corregido. |
| B1 | P2 | Cancelar o agotar el tiempo solo dejaba de esperar (`Promise.race`): la petición HTTP o el proceso hijo seguían. Sin tiempo global de plan. | Señal del paso por `AsyncLocalStorage` hasta `pedir()` y `execFile`; tiempo global; estados `TIMEOUT`, `UNKNOWN_OUTCOME` (con `posiblesEfectos`) y `PARTIAL`; sin reintentos de escrituras. Ver CANCELACION_HERRAMIENTAS.md. |
| B2 | P3 | `engine.mjs` ignoraba la opción `execImpl`. | Corregido. |
| C1 | P2 | Respaldo con filas inválidas (sin fechas, tipos erróneos, `tablas` como array) → 500. Antes A3. | Validación previa a la transacción: 400 `RESPALDO_INVALIDO`; restricción SQLite → 422 `RESPALDO_INCOMPATIBLE`; sin cambios parciales ni trazas. |
| D1 | P2 | Supervisor: dos instancias simultáneas, hijo huérfano al morir el supervisor y bucle de reinicios con `EADDRINUSE`. | Bloqueo por *named pipe*/socket con saludo (no se confía en un PID guardado), canal IPC, salida 3 en puerto ocupado (reintento cada 30 s sin matar al otro proceso), apagado ordenado. |
| E1 | P2 | SSE sin límite de conexiones; logout o cambio de PIN no cortaban conexiones abiertas; cambiar el PIN propio no cerraba las otras sesiones. | Ver SSE_RELIABILITY.md. |
| F1 | P2 | Cámara/pantalla quedaban encendidas si se salía de la vista con el permiso pendiente. | Turno por solicitud; el stream tardío se detiene. |
| F2 | P3 | Fugas menores: URL `blob:` de audio, listeners de audio, temporizador de PiP, listener `selah:vision-fin`, carrera del VAD. | Liberados. |
| G1 | P3 | El panel se montaba dos veces al entrar (28 peticiones). | `history.replaceState`; GET simultáneos idénticos deduplicados; 429 con `Retry-After` y un único reintento de lecturas (≤10 s). Panel inactivo: 0 peticiones en 45 s. |
| H1 | P2 | `PIN_NO_CONFIGURADO` revelaba qué nombres existían. | Nombre desconocido, cuenta sin PIN y PIN incorrecto: misma respuesta, mismo limitador y mismo coste scrypt (PIN señuelo). El estado "sin PIN" solo lo ve el admin. |
| H2 | P2 | Asignar PIN desde Administración usaba `prompt()` (PIN visible). | Diálogo con dos campos `password`, validación 6–8 dígitos, confirmación, cancelar, `role="alert"`; el PIN no se guarda ni se registra (verificado en Playwright: nada en `localStorage`/`sessionStorage`/consola). |
| H3 | P2 | SOLO_LOCAL no cubría el navegador: el dictado (Web Speech) puede enviar audio a servidores del fabricante del navegador; voces remotas; teselas del mapa vía el servidor. | En SOLO_LOCAL/SIN_IA_EXTERNA: sin dictado, solo voces `localService` (si no hay una en español, no habla y lo dice), sin voz del servidor, teselas → 403. **No se afirma privacidad local completa**: depende de qué voces declare locales el navegador. Sin fuentes externas. |
| H4 | P3 | Ruta de Ollama con el usuario de Windows escrita en el código. | `LOCALAPPDATA`. |

SSRF (H): revisados todos los `fetch`/`pedir` salientes; hosts constantes, la entrada solo viaja codificada en query/path;
el proxy de teselas solo acepta enteros. `automation.mjs` y `telegram-bot.mjs` usan destinos fijos.

## Fase 12.2 — abiertos

| ID | Prioridad | Riesgo | Recomendación |
|---|---|---|---|
| G2 | P2 | El límite general (240/min por IP) cuenta los ~55 archivos estáticos de cada carga: recargas o navegación rápida → 429 en módulos JS y vista en blanco (observado en Playwright). | **Resuelto en 12.3** con autorización expresa del usuario (ver abajo). |
| G3 | P3 | Observado una vez y no reproducido: 2 `DELETE /api/chat/history` sin acción aparente (navegador visible, posible interacción externa). | Ambas rutas exigen confirmación en un modal; vigilar. |

## Fase 12.3 — corregidos

| Id | Hallazgo | Corrección | Prueba / evidencia |
|---|---|---|---|
| G2 | El límite general (240/min) contaba los archivos de `public/` | Autorización del usuario: «Autorizo separar la política de limitación de solicitudes de la API y la de los recursos estáticos públicos locales». `limiteEstatico` 1200/min por IP solo para GET/HEAD fuera de `/api/` (que únicamente sirven `public/`); todo lo demás (API, teselas, rutas desconocidas, POST a estáticos) sigue en 240/min. Login, PIN, chat, voz y SSE sin cambios. Rutas manipuladas (`/%61pi/`, `/api%2F`, `/API/`) no evaden: caen en estáticos → 404. ETag/Last-Modified y 304 | `peticiones.test.mjs` (2 pruebas, fallan con el código anterior). Antes: 5 recargas → 429 en módulos JS; después: 5 recargas + 20 `/api/health` cada una → todo 200, y la API sigue dando 429 al agotar su cupo |
| T1 | **`OPENAI_API_KEY` real en el entorno de Windows llegaba a los servidores de prueba** (`{ ...process.env }`; `supervisor.test` arranca en el workspace y lee `.env`). Los mensajes de chat no resueltos localmente podían ir a OpenAI con la clave real durante pruebas de la 12.2 y la 12.3. No hay registro que lo confirme (bases temporales borradas); los ~736 ms de `POST /api/chat` frente a ~10 ms locales lo hacen probable | `tests/sin-claves.mjs` (precarga `--import` en `npm test`, `sse-prolongada.mjs`, `medir-rendimiento.mjs`): toda variable de credenciales del entorno y de los nombres de `.env` queda en "" | `frontend.test.mjs`: el proceso y un hijo con `{ ...process.env }` no ven claves (falla sin la precarga). 200/200 sin claves |
| C2a | El invitado veía el chat habilitado (la capacidad apuntaba a `#chatForm`, que no existe) y cada mensaje terminaba en 403 | Selectores reales (`#chatNucleoForm`, `#chatPanelForm`, `#terminalForm`); `#diaForm`; fuera `#notaGuardar` y `#calEnviar` (inexistentes). El saludo no se envía sin capacidad de chat | `estabilizacion.test.mjs`: cada id de `SELECTORES_POR_CAPACIDAD` existe en `public/` (falla con el código anterior) |
| H1 | Borrados de historial sin origen identificable | `DELETE /api/chat/history?origen=chat|privacidad` y auditoría `historial_borrado` con `{ origen }` (otro valor → desconocido) | `sse.test.mjs` (conservación + auditoría) |

## Fase 12.3 — abiertos

- Las 2 eliminaciones de historial vistas en la 12.2 **no se reprodujeron**; sin evidencia para atribuirlas. Desde ahora
  cada borrado queda auditado con su origen.
- La clave de OpenAI sigue en el entorno de Windows (no se tocó: es configuración del usuario). Revisar en el panel de
  OpenAI el uso de la clave en las fechas de las pruebas y rotarla si se considera necesario.
- Cancelar un plan en AWAITING_APPROVAL no emite `plan.cancelled` por SSE (solo anula la aprobación pendiente).
  → **Corregido en 12.4 B** (ver abajo).

## Fase 12.4 — corregidos

- **A. Aislamiento de pruebas (4bc156d).** `tests/sin-claves.mjs` (precarga de `npm test`, `sse-prolongada` y
  `medir-rendimiento`): entorno por **lista blanca** (sistema, Node, `SELAH_*`, `PORT`/`HOST`), de modo que cualquier otra
  variable se elimina aunque no se conozca su nombre, y entre las que quedan se vacían las que parecen credenciales
  (KEY/TOKEN/SECRET/PASS/AUTH…); `SELAH_SIN_ENV=1` impide leer el `.env` real; `net.Socket#connect` solo admite
  loopback, así que fetch, http, https, WebSocket y redirecciones hacia fuera fallan con `SELAH_RED_BLOQUEADA` antes del
  DNS; `NODE_OPTIONS` lleva la precarga a hijos y nietos. `tests/aislamiento.test.mjs` (4 pruebas) lo verifica con
  credenciales ficticias en el padre y comprueba la barrera (`exigirBarrera()`) **antes** de tocar cualquier destino
  externo. Sin la precarga fallan 3 de 4 sin hacer peticiones. No se tocó el firewall de Windows.
  Incidente al construirla: la primera versión de la prueba negativa, ejecutada sin precarga, sí envió peticiones
  reales a api.openai.com y googleapis con clave ficticia o sin clave (nunca la real). Por eso se añadió
  `exigirBarrera()`. No hay registros que permitan afirmar si las pruebas anteriores a 12.3 llegaron a OpenAI con la
  clave real: solo que esa clave estaba en el entorno heredado (T1).
- **B. `plan.cancelled` en espera de autorización (f151b47).** `cancelar()` emite el evento una sola vez, revoca las
  aprobaciones ya concedidas del plan (antes: aprobar → cancelar → reenviar ejecutaba la escritura) y purga las
  esperas vencidas (cancelar una caducada → 400 sin evento). La tarjeta del plan se actualiza en todas sus copias, por
  clic o por SSE desde otra pestaña. Prueba de carreras aprobación/cancelación/vencimiento que falla con el código anterior.
- **Idempotencia de escrituras sin caducidad (e956994).** Repetir una escritura autorizada con los mismos parámetros
  mientras el servidor seguía vivo se omitía para siempre; ahora vence a los 10 min.

## Fase 12.4 — abiertos

- La clave de OpenAI del entorno de Windows: misma recomendación que en 12.3 (revisar uso y rotar si procede).
- Gemini, cámara, micrófono y pantalla reales no se probaron (solo validación local y proveedor simulado).
