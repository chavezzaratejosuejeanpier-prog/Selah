# SMART AGENDA

Agenda **local** en `agenda_events`, independiente del conector opcional de Google Calendar. No se afirma sincronización externa.

- Resolución de fechas relativas con hora local del sistema: «mañana a las 10:30», «el viernes a las 9», «hoy». Si falta la hora, `requiereHora: true` y no se crea el evento.
- Creación, edición, cancelación, duración, recordatorio en minutos y recurrencia declarada.
- Detección de conflictos por solapamiento real de intervalos.
- Exportación ICS con `UID`, `DTSTART` y `SUMMARY`; sin datos de terceros.
- Zona horaria reportada desde `Intl.DateTimeFormat().resolvedOptions().timeZone`.

No se inventa disponibilidad personal: la agenda solo contiene lo que el usuario registró.
