# DAILY INTELLIGENCE Y PROACTIVE ASSISTANT

`briefing.mjs` genera un resumen con tareas pendientes, vencidas, eventos, proyectos, recordatorios, sesiones y clima opcional etiquetado con su fuente y fecha. Si no hay clima, lo dice. Los datos locales vienen de SQLite en el momento de la consulta.

`suggestions.mjs` crea sugerencias solo a partir de eventos reales: vencimientos, conflictos de agenda, recordatorios activos, proyectos sin fecha objetivo y tareas bloqueadas. Cada sugerencia guarda `motivo`. Respeta horario de silencio (22:00–07:00 por defecto), evita duplicados y permite descartar.

Las sugerencias no conceden autorización ni ejecutan acciones externas por iniciativa propia.
