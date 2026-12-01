# INTERFAZ, DIAGNÓSTICO Y TELEMETRÍA

Los endpoints `/api/crisis/summary|sources|weather|earthquakes|tsunami|directory|simulation|diagnostics` son de solo lectura y exigen sesión; el diagnóstico es admin.

El panel de Administración → Sistema muestra fuentes configuradas/disponibles, últimas consultas, antigüedad, errores sanitizados, tiempo de respuesta medido, eventos y dedupe, estado de simulación, informes generados e integraciones no disponibles. No publica ubicaciones privadas ni credenciales.

La vista de Territorio conserva mapas, sismos, clima, tsunami y directorio con procedencia. La Sala de Crisis distingue visualmente información real de simulación y muestra la etiqueta permanente. No se muestran porcentajes globales de peligro ni indicadores ficticios de seguridad.

No se implementó monitorización periódica automática: las consultas son manuales o mediante planes autorizados. No se promete monitorización permanente con SELAH o Windows apagados.
