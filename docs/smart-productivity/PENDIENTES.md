# PENDIENTES — Smart Productivity

## Validaciones externas

- Gemini real y Function Calling: sin autorización de cuota; ver `docs/validacion-real/GEMINI_PENDIENTE.md`.
- Apertura de DOCX/XLSX/PPTX con aplicaciones de Office: no ejecutada; solo se validó estructura OOXML.
- Pruebas físicas de voz y visión: procedimiento en `docs/validacion-real/PRUEBAS_FISICAS.md`.

## Funciones no implementadas

- Tablero Kanban con drag & drop: no se añadió; las tareas tienen estado y filtros por API.
- Sincronización con Google Calendar: sigue siendo conector opcional independiente.
- Eventos recurrentes con expansión automática: se almacena la declaración, no se generan instancias.
- Persistencia de planes de Intelligence Core: no se introdujo indirectamente.
- Cálculo de «ahorro de tiempo»: no se implementa sin mediciones comparables.

## Riesgos

- Restaurar un respaldo antiguo del Memory Engine puede reintroducir recuerdos eliminados.
- Recomendaciones de IA (cuando existan) deben presentarse separadas de los datos; sin Gemini no se generan.
- Las duraciones no declaradas son propuestas y se marcan como tales.

## Criterio

109/109 pruebas, 54 rutas sin regresiones y base real intacta. **No se declara listo para feria** sin la validación real pendiente de Gemini y documentos. Versión estable `3.1.0`.
