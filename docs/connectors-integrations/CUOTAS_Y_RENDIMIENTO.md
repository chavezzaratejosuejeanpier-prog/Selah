# CUOTAS, REINTENTOS Y RENDIMIENTO

`usage.mjs` registra solicitudes, exitosas, fallidas y tokens **cuando el proveedor los informa**. Cuota restante y coste se muestran como `DESCONOCIDOS`; un HTTP 429 no se interpreta como agotamiento exacto sin revisar la respuesta. No se inventan tokens ni precios.

`retry.mjs` clasifica errores (AUTENTICACION, CUOTA, TRANSITORIO, PROVEEDOR, SOLICITUD_INVALIDA), aplica backoff limitado y circuit breaker con enfriamiento. No reintenta acciones no idempotentes ni bucles infinitos.

Rendimiento: `tool-selector` mide candidatas, herramientas enviadas, bytes de esquemas y milisegundos; el router mide latencia de selección. No se publican porcentajes de ahorro. No hay health checks externos periódicos: las verificaciones son manuales y controladas.
