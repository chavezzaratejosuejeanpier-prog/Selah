# PRIVACIDAD, SEGURIDAD Y MIGRACIONES

Migración aditiva probada en base temporal: nuevas tablas `academic_subjects`, `study_sessions`, `assessments`, `habits`, `habit_logs`, `sleep_logs`, `activity_logs`, `breathing_sessions` y `spiritual_reflections`, con índices. No se borraron filas ni se modificó la base real en pruebas.

Consentimiento específico para datos de bienestar; `crearPrivacyWellness()` registra autorización por categoría. Los datos de bienestar jamás conceden permisos ni cambian roles. No se envían a Gemini sin autorización.

Se mantiene documentado el riesgo de que un respaldo antiguo del Memory Engine reintroduzca recuerdos eliminados al restaurarse. No se almacenan imágenes biométricas por defecto.

Todas las consultas filtran por `user_id`; los diagnósticos son admin y no muestran diarios ni contenido académico privado.
