# PERMISOS Y SEGURIDAD

Categorías reutilizadas: `READ_ONLY`, `WRITE`, `SYSTEM`, `EXTERNAL`, `SENSITIVE`.

- Telemetría: disponible para roles autorizados; `admin` para procesos y diagnóstico.
- El rol `invitado` no controla el ordenador: los endpoints de consulta exigen sesión y los de admin exigen rol.
- Aprobaciones: vinculadas a usuario, sesión, canal, herramienta, parámetros exactos, plan y expiración; no reutilizables; un cambio de parámetros invalida la firma.
- No se habilitó control de Windows por Telegram.
- El modelo no modifica permisos, scripts ni reglas; los recuerdos no conceden acceso a carpetas o aplicaciones.
- Las acciones procedentes de imágenes o gestos no autorizan operaciones.
- La auditoría registra consultas, aperturas y decisiones sin secretos.

No se expone información detallada del equipo en endpoints públicos: `/api/health` sigue sin incluir telemetría de hardware.
