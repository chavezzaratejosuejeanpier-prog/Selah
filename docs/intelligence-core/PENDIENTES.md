# PENDIENTES — Fase 2.0

## Bloqueantes para la feria (requieren autorización)

1. **Gemini real con Function Calling**: no se ejecutó; las pruebas son simuladas. Se necesita autorización para consumir cuotas y enviar el objetivo del usuario al proveedor. Sin esto, el modo demostrado es `LOCAL` (planificador determinista).
2. **Bucle `functionResponse` multi-turno**: el adaptador propone herramientas y ejecuta el plan en un solo ciclo. No se reenvían resultados al modelo para que refine el plan.
3. **Telegram, Gmail, Calendar y Cloudflare**: sin credenciales; no se expuso el servidor. `create_calendar_event` y `get_calendar_events` permanecen no disponibles.
4. **Cámara, micrófono y captura de pantalla**: `analyze_authorized_screen` está desactivado. `analyze_authorized_image` solo acepta una imagen entregada por el usuario.
5. **Persistencia de planes**: hoy son en memoria. Si se requiere historial entre reinicios, hace falta una migración versionada con autorización (ver `MIGRACIONES.md`).
6. **Métricas de tokens reales**: solo se informan si el proveedor las devuelve; con gemini simulado no hay valores reales que mostrar.

## Riesgos y limitaciones

- Prompt injection se mitiga en código (validación, roles, aprobaciones), pero un modelo podría ignorar instrucciones: no hay garantía formal. Ninguna acción sensible depende de que el modelo la "decida".
- La cancelación no revierte efectos ya ejecutados; se informa la lista de efectos.
- Las rondas adicionales de planeación (máx. 3) están reservadas pero no se usan: no hay re-planificación iterativa.
- No se implementó búsqueda vectorial; la relevancia del contexto es textual.
- No se probó el endpoints SSE con un cliente real sostenido en el tiempo (solo se probó el bus y la suscripción unitariamente).
- Quedan pendientes los ítems P2/P3 de la fase 1.5 listados en `docs/estabilizacion/PENDIENTES.md`.

## Criterio para declarar 4.0 estable

Solo cuando: Gemini real responda con llamadas válidas en los escenarios A-D, las aprobaciones se prueben con un usuario real, la UI muestre progreso por SSE en navegador, las 63 pruebas sigan en verde y la documentación de permisos coincida con el comportamiento observado. Hasta entonces el proyecto sigue siendo **3.1.0 + Intelligence Core en fase 2.0**.

## Actualización Fase 6.0

Aunque existe autorización limitada para Gemini, **no se ejecutaron solicitudes reales**: no se pudo verificar que la clave/modelo configurados operen dentro de cuota gratuita sin realizar una llamada. Ver `docs/validacion-real/GEMINI_PENDIENTE.md`.
