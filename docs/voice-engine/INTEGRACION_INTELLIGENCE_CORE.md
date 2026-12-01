# INTEGRACIÓN CON INTELLIGENCE CORE

`voice.js` escucha los eventos SSE del Intelligence Core en `intel-plan.js` y llama a `voz.narrarEvento(evento)` para:

`plan.started`, `approval.required`, `step.failed`, `plan.completed`, `plan.failed` y `plan.cancelled`.

`narrator.js` decide qué merece narrarse: `step.started` y `step.completed` **no** se narran (evitan interrupciones innecesarias); la actualización visual de la tarjeta de plan continúa aunque la voz esté desactivada.

La preferencia `narrarPlanes` (por defecto activa) y `leerRespuestas` pueden desactivar la narración. La voz no es evidencia de ejecución: el estado del plan se verifica en el backend y se muestra en la tarjeta.

## Aprobaciones por voz

«Aprueba esta acción» y «Cancela la autorización» se reconocen como comandos, pero **no sustituyen** la confirmación visual de acciones sensibles: el backend sigue exigiendo planId, stepId y firma válidos, con usuario, expiración y un solo uso. La voz no puede conceder permisos nuevos.
