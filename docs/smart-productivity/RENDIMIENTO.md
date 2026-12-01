# RENDIMIENTO

Medido con 100 tareas sintéticas en base temporal (`rendimiento.json`, datos identificados como sintéticos):

| Operación | Tiempo real | Tamaño |
|---|---|---|
| Inserción de 100 tareas | 86 ms | — |
| Consulta de tareas | 1 ms | — |
| Priorización | 2 ms | — |
| Briefing | 0 ms | — |
| Generación DOCX | 2 ms | 11 644 bytes (base64) |
| Generación XLSX | 2 ms | 37 828 bytes (base64) |
| Generación PPTX | 1 ms | 2 316 bytes (base64) |
| Analítica | 0 ms | — |

No se atribuyó a SELAH el consumo total de RAM del equipo. Las consultas son parametrizadas, con índices y límites de 100–500 filas. No hay temporizadores periódicos nuevos; el muestreo de CPU sigue siendo bajo demanda.

Los tiempos son de la máquina de desarrollo con Node 24.19.0; no se presentan como garantía en otro equipo.
