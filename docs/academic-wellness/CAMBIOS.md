# CAMBIOS REALIZADOS — Academic & Wellness

## Archivos nuevos (36)
24 módulos (`lib/academic/` 10, `lib/wellness/` 11, `lib/companion/` 2, más el motor), `tests/academic-wellness.test.mjs`, 20 documentos y `rendimiento.json`.

## Archivos modificados
`server.mjs` (motores, 14 endpoints, diagnóstico), `lib/db.mjs` (9 tablas e índices), `lib/intelligence/tool-registry.mjs` (140 herramientas, 25 nuevas), `public/js/voice/commands.js`/`engine.js` (comandos), `package.json`, `README.md`, `PERMISOS.md`.

## Problemas corregidos
1. `null` en respuestas esperadas se guardaba como texto "null", falseando el conteo de pendientes de revisión.
2. `obtener()` de cursos devolvía `undefined` en lugar de `null`.
3. Una pregunta sin responder se contabilizaba como pendiente de revisión; ahora es omitida.
4. Dos archivos de pruebas sufrieron corrupción de codificación al ser reescritos con PowerShell; se restauraron y se evitó repetir el método.
5. `registro.size` se actualizó de 115 a 140 en pruebas existentes por el nuevo catálogo.

## Verificación
`npm run check` OK · `npm test` 123/123 · 54 rutas · rendimiento medido con datos sintéticos.
