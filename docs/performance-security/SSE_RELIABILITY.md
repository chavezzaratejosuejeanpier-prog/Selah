# SSE — fiabilidad (Fase 12.2 E)

Endpoint: `GET /api/intelligence/events` (único EventSource de la app, una conexión por pestaña, compartida por todas
las tarjetas de plan).

## Reglas

| Aspecto | Comportamiento | Prueba |
|---|---|---|
| Autenticación | Sin sesión → 401. Cada latido (25 s) comprueba que la sesión siga viva | `sse.test.mjs` 1 |
| Aislamiento | El bus filtra por `userId`; otra cuenta no recibe nada | `sse.test.mjs` 1 y prueba prolongada |
| Límite | 4 conexiones por cuenta, 64 en total → 429 con `Retry-After: 30` | `sse.test.mjs` 2 |
| Revocación | Logout corta la conexión de esa sesión; cambiar el PIN propio borra las **otras** sesiones y corta sus conexiones; el reset por admin corta todas. También la limpieza de 10 min de sesiones vencidas | `sse.test.mjs` 3–4 |
| Reanudación | `?desde=<id>` o `Last-Event-ID` reenvía solo lo posterior; un id desconocido (servidor reiniciado) no reenvía historial viejo | `sse.test.mjs` 1 |
| Cliente | `conectarEventos` reconecta con backoff 2 s → 60 s y `?desde`; `close()` lo detiene para siempre (logout) | Playwright |
| Bus | Desuscribir borra el conjunto vacío del usuario (antes quedaba un `Set` vacío por usuario) | `sse.test.mjs` 5 |

`/api/health` expone `sse: { conexiones, suscripciones }` para medir fugas.

## Prueba prolongada

`node tests/sse-prolongada.mjs <minutos> > salida.json` (servidor y base temporales, dos cuentas sintéticas, planes
locales de solo lectura; cada cuenta tiene una conexión de referencia y otra que se corta y reconecta con `?desde`,
lanzándose un plan durante el hueco).

Ejecutada **15,14 min** el 2026-12-01 (06:38–06:53 UTC):

| Medida | Valor |
|---|---|
| Planes | 205 |
| Reconexiones | 28 |
| Eventos (cuenta a / b) | 309 / 306 en la referencia y los mismos en la conexión reconectada |
| Duplicados / perdidos | 0 / 0 |
| Eventos de otra cuenta | 0 |
| Errores / cierres inesperados | 0 / 0 |
| Conexiones y suscripciones | 0 → 0 |
| RSS del servidor | 66,6 MB → 67,0 MB (min 65,4 MB; +1,4 MB en 14 muestras, tendencia ligera al alza) |

La subida de ~0,1 MB/min no basta para afirmar ni descartar una fuga: 15 min es poco para el GC de V8. Repetir
con 60+ min antes de declarar estabilidad.

### Fase 12.4 D — 60 minutos (servidor temporal con `sin-claves.mjs`, dos cuentas sintéticas)

`node tests/sse-prolongada.mjs 60`. La carga es la del script (un plan local tras otro, 1 de cada 4 cancelado,
reconexión cada minuto con `?desde`, revocación de sesión); no se aumentó.

| Medida | Resultado |
|---|---|
| Duración efectiva | 60,08 min |
| Planes / cancelaciones / revocaciones / reconexiones | 828 / 178 / 59 / 118 |
| Eventos (cuenta a / b) | 1242 / 1420, los mismos en la conexión reconectada |
| Duplicados / perdidos / de otra cuenta | 0 / 0 / 0 |
| Cancelaciones con evento incorrecto / revocaciones sin corte | 0 / 0 |
| Errores / cierres inesperados | 0 / 0 |
| Conexiones y suscripciones | 0 → 0 |
| Sockets / temporizadores activos (muestras cada 10 s) | 4–6 / 4, sin tendencia |
| RSS (medianas por 10 min) | 67,1 · 68,5 · 69,8 · 71,0 · 70,7 · 67,1 MB: sube hasta ~73 MB y vuelve a 66–68 MB |
| heapUsed (medianas por 10 min) | 11,8 · 13,2 · 14,4 · 15,8 · 16,9 · 17,9 MB: ~107 KB/min sin meseta |

**Diagnóstico de heapUsed** (20 min, mismo script con `--expose-gc` y `gc()` antes de cada muestra; diagnóstico, no
sustituye a los 60 min): heap tras GC completo 10,67 MB (min 1) → 11,33 (min 10) → 11,47 MB (min 20), es decir
~73 KB/min los primeros 10 min y ~14 KB/min después; heapUsed sin GC 11,0 → 11,8 MB. Conclusión: la subida de la
prueba de 60 min es sobre todo basura aún no recolectada; lo retenido crece al principio y se frena hacia el minuto
10, compatible con los mapas con vigencia de 10 min (aprobaciones, planes en espera) llenándose hasta su régimen.
Queda un residuo de ~14 KB/min en 10 min de observación: **no se afirma ausencia de fugas**. Siguiente paso si se
quiere cerrar: misma prueba 60 min con GC forzado y dos instantáneas de heap (min 15 y 60) comparadas.

Nota: el mapa de idempotencia que no caducaba (corregido en e956994) **no** influye en esta prueba, porque el script
nunca autoriza escrituras; el mensaje de ese commit lo sugiere como candidato y es incorrecto en ese punto.

## Navegador (Playwright, servidor temporal)

Dos sesiones (admin y usuario) → 2 conexiones. Tras 36 cambios de vista rápidos: siguen 2 (las vistas no abren
conexiones propias). Restablecer el PIN del usuario desde administración: 1 conexión al instante y la app del
usuario se oculta.
