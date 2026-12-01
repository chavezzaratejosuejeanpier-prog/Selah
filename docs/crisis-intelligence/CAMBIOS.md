# CAMBIOS REALIZADOS — Crisis Intelligence

## Archivos nuevos (22)
15 módulos en `lib/crisis/`, `tests/crisis-intelligence.test.mjs`, 14 documentos en `docs/crisis-intelligence/` y `validacion-fuentes.json`.

## Archivos modificados
`server.mjs` (motor, 8 endpoints, diagnóstico), `lib/db.mjs` (columnas de directorio, dos tablas, índices), `lib/intelligence/tool-registry.mjs` (115 herramientas, 21 nuevas), `public/js/voice/commands.js`/`engine.js` (comandos), `public/js/app.js` (evento mapa), `public/js/views/feria.js` (etiqueta de simulación), `package.json`, `README.md`, `PERMISOS.md`.

## Problemas corregidos
1. `filtrarSismos` no reconocía el alias `min` usado por herramientas.
2. Deduplicación de alertas con fechas ISO: se normalizó a milisegundos.
3. Tsunami sin fuente reportaba erróneamente «sin alerta»; ahora `DESCONOCIDO`.
4. Informes de situación no devolvían `base64` verificable.
5. `reports.mjs` se reescribió tras una codificación corrupta durante una edición.

## Verificación
`npm run check` OK · `npm test` 115/115 · 54 rutas · tres fuentes públicas consultadas con tiempos reales.
