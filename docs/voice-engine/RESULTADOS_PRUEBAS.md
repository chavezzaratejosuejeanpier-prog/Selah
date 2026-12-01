# RESULTADOS DE PRUEBAS — Voice Engine

## Inicial

`npm run check` OK · `npm test` 63/63.

## Final

`npm run check` OK (añade 13 archivos de voz y 13 módulos del núcleo) · `npm test` **76/76** (63 anteriores + 13 nuevas de voz).

`tests/voice-engine.test.mjs` cubre los 30 requisitos agrupados: inicio/cancelación/permiso/micrófono ausente, parciales/finales/duplicados, activación y falsos positivos, conversación continua, VAD, barge-in, cola, promesas, proveedores y fallback, autoescucha, transiciones, eventos del Intelligence Core, aprobación, cancelación, cierre de sesión, navegación, desconexión y limpieza de recursos. Todos los resultados son de mocks.

## Navegador (Chromium 156, servidor/base temporales)

- 54/54 rutas sin errores de página ni desbordamientos; service worker `v3.1.4`; offline funcional.
- Panel de voz: 12 controles presentes; cambio de volumen persistido (`vozVolumen: 0.6` en `/api/me`); botón de interrumpir sin errores.
- Diagnóstico de voz: 348 caracteres, proveedores listados, **sin claves visibles**.
- Tema claro aplicado sin recarga.

Los 429 observados durante el recorrido acelerado de 54 rutas corresponden al límite general de 240 peticiones/min del servidor de pruebas, no a fallos de voz.

## Sin autorización

No se realizaron pruebas con micrófono físico, altavoces, Gemini ni ElevenLabs.
