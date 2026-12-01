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

## Navegador (Playwright, servidor temporal)

Dos sesiones (admin y usuario) → 2 conexiones. Tras 36 cambios de vista rápidos: siguen 2 (las vistas no abren
conexiones propias). Restablecer el PIN del usuario desde administración: 1 conexión al instante y la app del
usuario se oculta.
