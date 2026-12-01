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
- **PIN**: scrypt + sal de 16 bytes, comparación `timingSafeEqual`. Límite 6 intentos/min por IP+nombre. PIN de 4 dígitos ⇒ ~10 000 combinaciones ⇒ ~28 h de fuerza bruta desde una sola IP: aceptable en loopback, **insuficiente si se expone** (túnel).
- **Cookies**: `HttpOnly; SameSite=Lax`, `Secure` si llega por HTTPS. Escrituras exigen `Origin` igual a `Host` (o sin `Origin`, cliente local).
- **CSP**: `script-src 'self'` sin `unsafe-inline`, `object-src`/`frame-src`/`frame-ancestors 'none'`, `connect-src 'self'`. `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer`.
- **XSS (muestra)**: chat (`nodoMensaje`), tarjetas de aprobación y `toast` escapan con `esc()`. **No** se auditaron los 198 `innerHTML` restantes.
- **Vision Engine**: `Promise.race` va acompañado de un `AbortController` cuya señal se pasa a `fetch`; el timeout **sí** cancela la solicitud y libera listeners en `finally`.
- **Executor**: la señal se propaga a cada herramienta; que la cancelación sea real depende de que cada herramienta la respete (no auditado herramienta por herramienta).
- **SSE** `/api/intelligence/events`: exige sesión, filtra por `userId`, limpia latido y suscripción en `close`.
- **Service worker**: no intercepta `/api/`; caché versionada (`selah-v3.1.6-ui`) con borrado de cachés antiguas.
- **Fuentes**: sin referencias a Google Fonts en `public/` y CSP sin dominios de fuentes externos.

## Abiertos (no corregidos: cambian comportamiento funcional o requieren decisión)

| ID | Prioridad | Riesgo | Recomendación |
|---|---|---|---|
| A1 | P1 si se expone / P3 en loopback | **Registro abierto y cuentas sin PIN**: cualquier nombre nuevo crea un usuario `usuario` sin PIN; quien escriba ese nombre entra en esa cuenta, y si envía un PIN **lo fija** (toma de la cuenta). Con `iniciar-remoto.cmd` (túnel) esto queda expuesto a Internet, y todos los clientes del túnel comparten la IP 127.0.0.1 en los limitadores. | Feria: no usar el túnel; en la máquina de exhibición, usuarios demo con PIN. Antes de exponer: PIN obligatorio y alta solo por admin. |
| A2 | P2 | Borrado lógico: el contenido de un recuerdo eliminado sigue en `selah.db` (y en archivos WAL) aunque ya no salga en respaldos nuevos. | Vaciar `content/valor` al pasar a DELETED (el tombstone guarda solo el hash). Requiere decisión: es un cambio de semántica. |
| A3 | P3 | Restaurar un archivo que no trae `created_at`/`updated_at` → error 500 (transacción revertida, sin pérdida de datos). | Responder 400 con mensaje claro. |
| A4 | P3 | `atributosCookie` confía en `X-Forwarded-Proto` para añadir `Secure`; solo puede romper la sesión del propio cliente, no la de otros. | Aceptable. |

No revisado en esta sesión: SSRF en conectores/proveedores, path traversal y enlaces simbólicos en System Control,
inyección de fórmulas CSV/XLSX, prompt injection desde noticias/documentos, 150 herramientas una por una, Privacy Router / SOLO_LOCAL.
