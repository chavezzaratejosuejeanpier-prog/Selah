# VOICE ACTIVITY DETECTION

`activity.js` es un VAD conservador y medible, **no** un detector de hablantes:

- `calcularRMS()` convierte muestras de audio (bytes o float) en un nivel 0..1.
- `crearVAD()` usa umbral configurable (0.035), ruido ambiental estimado, histéresis (0.012), duración mínima de actividad (140 ms) y silencio posterior (500 ms).
- Devuelve `evento: "inicio" | "fin" | null` y el umbral efectivo, que puede subir con ruido ambiental.
- `liberarRecursosVAD()` cancela el frame, detiene las pistas del `MediaStream` y cierra el `AudioContext`.

La prueba de micrófono de *Núcleo → Voz* pide `getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })`. Estas son **capacidades solicitadas**, no garantizadas: el navegador decide cuáles aplica. SELAH no afirma reducción de ruido sin medición; el panel muestra el nivel real y permite detener la prueba.

El VAD nunca se inicia automáticamente y no graba ni almacena audio.
