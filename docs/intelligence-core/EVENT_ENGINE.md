# EVENT ENGINE

`lib/intelligence/events.mjs` implementa un bus en memoria con:

- `emitir(userId, tipo, datos)` → evento con `id`, `tipo`, `userId`, `hora`, `estado`, `progreso`, `mensaje` sanitizado y `datos` mínimos.
- `suscribir(userId, fn)` → alta; devuelve función para cancelar.
- `listar(userId, desdeId?)` → historial limitado a 200 eventos por usuario.
- `formatearSSE(evento)` → formato `text/event-stream`.

## Endpoint SSE

`GET /api/intelligence/events` usa la cookie de sesión (EventSource same-origin envía cookies), escribe `: SELAH conectado`, envía eventos y un latido cada 20 s. Al cerrar la conexión se limpian el intervalo y el suscriptor.

## Eventos emitidos

`plan.created`, `plan.started`, `step.started`, `step.completed`, `step.failed`, `step.cancelled`, `approval.required`, `plan.completed`, `plan.failed`, `plan.cancelled`.

## Reglas

- Solo datos autorizados para ese usuario: ID de plan/paso, herramienta, estado, fuente y mensaje operativo.
- No se transmiten razonamientos internos, claves ni resultados completos con datos personales.
- El frontend (`public/js/intel-plan.js`) muestra el plan en el chat y escucha `plan.created`/`step.failed`; no recarga la página ni duplica listeners.

## Alternativa evaluada

Se eligió SSE sobre polling porque el servidor HTTP nativo puede mantener la conexión sin dependencias. WebSocket requeriría otra dependencia y no está autorizada.
