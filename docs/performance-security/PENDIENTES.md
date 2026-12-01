# Pendientes y punto de continuación

## Punto exacto de continuación

Bloques A y D completos. B, C y E parciales. Siguiente paso: **Bloque B, matriz de migraciones**: leer `abrirDb`
y `asegurarColumna` en `lib/db.mjs` y probar los 7 escenarios de MIGRACIONES_Y_BACKUP.md sobre bases temporales.
Después: Bloque C (SSRF en `lib/providers.mjs`/`lib/connectors/`, path traversal y enlaces simbólicos en
`lib/system/files.mjs`, inyección de fórmulas CSV/XLSX en `lib/productivity/documents.mjs`).

## Por bloque

| Bloque | Estado | Falta |
|---|---|---|
| A | Hecho | — |
| B | Parcial | Matriz y pruebas de migraciones; EXPLAIN QUERY PLAN de consultas frecuentes (los endpoints ya tardan ~1,5 ms, así que es prioridad baja) |
| C | Parcial | SSRF, archivos, CSV/XLSX, Privacy Router/SOLO_LOCAL, 150 herramientas una por una, prompt injection, 198 `innerHTML`; decisión sobre A1 (registro abierto / PIN opcional) |
| D | Hecho | Decisión sobre A2 (vaciar el contenido de recuerdos al borrarlos) |
| E | Parcial | SSE prolongado de 15–30 min; simulación de caída con supervisor; prevención de instancias duplicadas del supervisor (no existe: dos `iniciar-supervisado.cmd` lanzan dos supervisores, y, según el código (no probado), el segundo servidor sale con EADDRINUSE y su supervisor reintenta indefinidamente con backoff de hasta 30 s) |
| F | No iniciado | Medición de la esfera/Canvas, Dashboard, CSS |
| G | No iniciado | Ajustes visuales y accesibilidad |
| H | No iniciado | Pruebas autenticadas en navegador y medición de solicitudes/min de la UI frente al limitador de 240/min |
| I | Parcial | Comparación hecha solo para el backend |

## Validaciones externas (requieren al usuario; no ejecutadas)

Gemini real, Function Calling/functionResponse, micrófono, altavoces, cámara, captura de pantalla, apertura de
DOCX/XLSX/PPTX en Office. Procedimiento: arrancar con `iniciar.cmd`, iniciar sesión con un usuario de prueba,
y en cada módulo usar la función una vez, anotando si funcionó. No se hicieron llamadas a Gemini ni a proveedores de pago.

## Pendientes heredados (siguen abiertos)

Rediseño de vistas secundarias, HUD ampliado, skeletons, auditoría formal de accesibilidad, rendimiento gráfico medido,
restauración de recuerdos (mitigada, ver limitación), SSE prolongado, consumo real de recursos en el navegador, ausencia de Git.
