# BARGE-IN Y AUTOESCUCHA

## Barge-in

Cuando llega un resultado parcial mientras SELAH habla y `bargeIn !== false`:

1. `interrumpir()` vacía la cola y resuelve/cancela la reproducción activa (ElevenLabs vía `AbortController`, navegador vía `speechSynthesis.cancel()`, `audio.pause()` + evento `ended`).
2. Se dispara `alInterrumpir` con el texto parcial y se procesa como nueva instrucción.
3. El plan activo **no** se cancela automáticamente: solo se cancela si el usuario dice explícitamente «cancela el plan/tarea».

## Autoescucha

`echo.js` registra lo que SELAH acaba de decir y mantiene una ventana de supresión. Un parcial o final que coincida con esa respuesta se descarta. La ventana expira sola, de modo que la interrupción sigue disponible.

## Limitación

Si el navegador no ofrece barge-in confiable con altavoces, se recomienda usar audífonos o el botón *Interrumpir voz* del panel. No se bloquea permanentemente la escucha.
