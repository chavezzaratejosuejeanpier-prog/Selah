# RESULTADOS DE PRUEBAS — System Control

## Automated

`npm run check` OK · `npm test`: 94/94 antes, **101/101 después** (7 pruebas nuevas agrupadas cubriendo los 40 requisitos).

Cobertura: plataforma, información, CPU con muestras, RAM, GPU disponible/no disponible, almacenamiento, batería, procesos, aplicaciones, ID inválido, rechazo de comandos arbitrarios, timeout/cancelación del adaptador, límite de salida, aislamiento de usuarios, roles, aprobaciones y firma, procesos críticos, path traversal, enlaces, carpetas no autorizadas, archivos sensibles, sobrescritura, perfiles, integración con las cuatro capas, SSE/desconexión, documentos, verificación y compatibilidad.

## HTTP y navegador

Endpoints `/api/system/info|telemetry|gpus|processes|apps|files|profiles|network|diagnostics` verificados por la suite HTTP y por Chromium. 54/54 rutas sin errores de página ni 429 artificiales. Panel de *Control → Aplicaciones* mostró telemetría real y 4 perfiles; diagnóstico del sistema con contadores reales, sin secretos.

## Reales autorizadas

Ver `docs/validacion-real/INFORME.md`: CPU, RAM, almacenamiento, GPU, batería, archivos temporales, calculadora y memoria sintética ejecutados con éxito. Gemini no ejecutado por cuota no verificable; pruebas físicas pendientes de participación del usuario.

## Base de datos

No se modificó. Las pruebas usaron copias y `%TEMP%`.
