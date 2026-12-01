# ANALITICA Y WORKFLOW AUTOMATION

## Analítica

Contadores reales de SQLite: tareas creadas/completadas/pendientes/vencidas, eventos, sesiones, duración registrada, proyectos, hitos y documentos generados. Si hay tareas, se calcula `tasaFinalizacion = completadas/creadas × 100` con su periodo y fórmula. No se calculan productividad mental, eficiencia ni horas ahorradas.

## Workflows

Tres flujos declarativos (`estudio`, `proyecto`, `feria`) que solo referencian herramientas registradas. `prepararFlujo()` valida que existan y devuelve pasos `step-N` sin ejecutarlos. Las aprobaciones de cada herramienta se conservan; no se almacenan scripts arbitrarios ni se cierran aplicaciones automáticamente.

Reutilizan los perfiles de System Control y el registro del Intelligence Core (94 herramientas).
