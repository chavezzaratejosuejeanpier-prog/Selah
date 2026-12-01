# CAMBIOS REALIZADOS — Vision Engine

## Archivos nuevos (28)

17 módulos (`lib/vision/`: validator, provider-adapter, context, analysis, privacy, ocr, diagnostics, engine; `public/js/vision/`: permissions, camera, screen, capture, processing, session, hud, diagnostics), `tests/vision-engine.test.mjs` y 19 documentos en `docs/vision-engine/`.

## Archivos modificados

| Archivo | Cambio |
|---|---|
| `server.mjs` | Motor de visión, `/api/vision` validado, `/api/vision/status|validate|diagnostics`, mensajes de error legibles |
| `lib/intelligence/tool-registry.mjs` | 51 herramientas, 7 visuales nuevas, contexto de visión inyectado |
| `public/js/views/vision.js` | Reescrito con managers, vista previa antes de enviar, carga de imágenes, HUD real y botón de confirmación |
| `public/js/views/administracion.js` | Diagnóstico de visión |
| `public/js/voice/commands.js`, `engine.js` | Comandos de visión y evento `selah:vision` |
| `public/js/app.js` | Navegación desde comandos de voz y cierre de sesión visual |
| `public/sw.js`, `package.json` | Precaches y scripts ampliados |
| `README.md`, `PERMISOS.md` | Documentación real de privacidad y capacidades |

## Problemas corregidos

1. El proveedor multimodal usaba JPEG fijo; ahora respeta el MIME validado.
2. Timeout/cancelación no resolvían si el `fetch` simulado ignoraba la señal: se añadió `Promise.race`.
3. Cerrar la compartición de pantalla no limpiaba el track: ahora `ended` y `detener()` liberan recursos.
4. El analizador de objetos no parseaba cajas anidadas: se corrigió la extracción del JSON validado.
5. `ancho/alto` nulos del panel se rechazaban como inválidos: se aceptan como "desconocidos".
6. El error 502 del proveedor se mostraba como «Error 502» genérico: se devuelve `error` con el motivo.

## Verificación

`npm run check` OK · `npm test` 94/94 · 54 rutas sin regresiones · vista de visión verificada en navegador con imagen sintética.
