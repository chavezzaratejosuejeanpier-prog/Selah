# FOCUS ENGINE Y REMINDER ENGINE

## Focus

`focus_sessions` registra inicio, fin, pausa acumulada y duración calculada con marcas de tiempo (`duracion_ms = fin - inicio - pausa`). Inicio, pausa, reanudación, finalización y cancelación están verificados por SQL. Solo una sesión `RUNNING` por usuario. El temporizador no prueba concentración real: se informa como «tiempo registrado».

## Recordatorios

Reutiliza `schedules`. Deduplica por usuario + nombre + hora + acción; valida HH:MM local; permite cancelar (`activo=0`) y consultar próximos. No se afirma entrega de notificación del navegador: solo persistencia del aviso.

Política de reinicio: si SELAH estaba apagado a la hora del aviso, se informa **una sola vez por día** un recordatorio atrasado, sin disparar todos los pendientes.
