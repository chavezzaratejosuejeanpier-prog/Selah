# PROJECT MANAGER Y SMART PLANNER

## Proyectos

Tablas `projects` y `milestones`. Cada proyecto tiene nombre, descripción, objetivo, estado, fechas opcionales, tareas (`tasks.project_id`) e hitos.

Progreso: `(tareas completadas + hitos completados) / (tareas + hitos) × 100`. Si no hay actividades, `SIN_DATOS`. La fórmula se muestra al usuario; no se estima progreso con IA.

## Cronograma

`cronograma()` lista hitos con fecha real. No se inventan fechas para completar barras. Diferencia fecha confirmada, propuesta y desconocida.

## Planner

`planearDia()` y `planearSemana()` devuelven `{ tipo: "PROPUESTA" }`: distribuyen tareas según duración declarada, eventos existentes, prioridad y descansos. Nada se guarda sin aprobación; las duraciones no declaradas se marcan `duracionPropuesta: true`. No se asume que la persona está libre todo el día.
