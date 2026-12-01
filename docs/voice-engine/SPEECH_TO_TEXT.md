# SPEECH TO TEXT

`recognition.js` encapsula `SpeechRecognition`/`webkitSpeechRecognition` con:

- `lang = "es-PE"`, `interimResults = true`, `continuous` configurable, `maxAlternatives = 1`.
- **ID de sesión**: cada `start()` incrementa `sesion`; los callbacks capturan su sesión y descartan eventos obsoletos.
- **Reinicio controlado**: máximo 5 reinicios automáticos en modo continuo, con retardo de 320 ms y verificación de sesión.
- **Deduplicación**: un resultado final idéntico se ignora durante 1500 ms.
- **Errores**: `not-allowed`, `service-not-allowed` y `audio-capture` detienen la escucha; `no-speech` se ignora; el resto se reporta al callback.
- **Cancelación**: `detener()` invalida la sesión, llama a `stop()` y emite `alFin`.
- **Sin soporte**: si no hay API, se informa y el chat por texto sigue funcionando.

## Resultados parciales y finales

Los parciales se entregan a `alTexto(texto, false)` para el HUD; los finales pasan por `engine.procesarTranscripcion()` (activación → comando → mensaje). No se procesan dos veces.

## Privacidad

SELAH no graba audio. `SpeechRecognition` es una API del navegador: en Chrome/Edge el reconocimiento **puede procesarse en servicios del proveedor del navegador**. Esto está documentado en `PERMISOS.md` y no se presenta como procesamiento local.
