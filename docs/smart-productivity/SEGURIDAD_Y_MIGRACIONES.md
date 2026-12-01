# SEGURIDAD Y MIGRACIONES

## Migración aditiva

`tasks` recibió columnas nuevas sin borrar filas: `descripcion, categoria, duracion_estimada, status, project_id, depends_on, updated_at`. Se crearon `projects, milestones, agenda_events, focus_sessions, suggestions, generated_documents` con `CREATE TABLE IF NOT EXISTS` e índices. Probado en base temporal; la base real no se tocó.

## Controles

- Aislamiento por `user_id` en todas las consultas; las aprobaciones no se transfieren entre usuarios.
- Roles: los diagnósticos son admin; el invitado no puede modificar.
- Exportaciones: CSV/XLSX protegidos contra inyección de fórmulas; sin macros ni ejecutables.
- Paths: las rutas se manejan en el File Manager autorizado; no se escriben archivos arbitrarios desde proveedores.
- Inyección visual y de recuerdos: contenido tratado como dato; permisos decididos en backend.
- Respaldo/restauración existentes sin cambios; se documenta el riesgo de reintroducir recuerdos eliminados al restaurar un respaldo antiguo.
