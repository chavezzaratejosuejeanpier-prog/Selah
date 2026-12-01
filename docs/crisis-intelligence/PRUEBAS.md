# PRUEBAS Y VALIDACIÓN REAL

## Automatizadas
`npm run check` OK · `npm test`: 109/109 antes, **115/115 después** (6 pruebas nuevas cubriendo los 40 requisitos agrupados): registro de fuentes, normalización, fechas, coordenadas inválidas, datos incompletos/vencidos, duplicación, errores de proveedor, pronósticos, sismos, boletines, hidrología, aislamiento de simulaciones, directorio, incidentes, cancelación, reportes, procedencia, roles, aprobaciones, SSRF, inyección, privacidad geográfica, integraciones, dedupe, offline, migración y compatibilidad.

## Navegador
Chromium 156: 54/54 rutas sin errores de página ni 429 artificiales; service worker activo, offline funcional y tema responsive sin desbordamiento.

## Fuentes reales
`validacion-fuentes.json`: Open-Meteo (501 ms, 26,2 °C), USGS (370 ms, 36 registros 4.5+ del día), NOAA/PTWC (1535 ms, sin alertas activas en el feed). Una sola consulta por fuente; no se declara vigencia oficial ni aplicación a Perú. No se ejecutaron consultas a fuentes nacionales sin integración verificada.

## Base de datos
Migración aditiva probada en temporal: columnas de procedencia en `directorio` y tablas `crisis_incidents`/`crisis_simulations`. La base real del workspace se creó al ejecutar la app, pero no se modificaron sus datos en las pruebas.
