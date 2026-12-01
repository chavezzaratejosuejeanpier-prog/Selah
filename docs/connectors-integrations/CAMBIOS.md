# CAMBIOS REALIZADOS

## Archivos nuevos (24)
12 módulos en `lib/connectors/`, `tests/connectors-integrations.test.mjs` y 11 documentos en `docs/connectors-integrations/`.

## Archivos modificados
`server.mjs` (engine, 8 endpoints, preferencias `aiMode`/`preferredProvider`), `lib/intelligence/tool-registry.mjs` (150 herramientas), `public/js/voice/commands.js`/`engine.js` (comandos), `public/js/views/conexiones.js` (centro de conexiones), `package.json`, `README.md`, `PERMISOS.md`.

## Problemas corregidos
1. Orden de inicialización: el engine de conectores referenciaba el registro de herramientas antes de crearlo; se reordenó y se inyectó después.
2. Dos suites existentes tenían el tamaño de catálogo fijo en 140; se actualizó a 150.
3. El selector contextual no reconocía «aplicación» con tilde; se añadió la variante.
4. El estado de Gemini es `PENDIENTE_VALIDACION`, no `CONFIGURADO`; la prueba se ajustó al contrato real.
5. La detección pasiva de Ollama usa `fs.existsSync` real en lugar de forzar `NO_DISPONIBLE`.

## Verificación
`npm run check` OK · `npm test` 128/128 · 54 rutas · sin credenciales expuestas.
