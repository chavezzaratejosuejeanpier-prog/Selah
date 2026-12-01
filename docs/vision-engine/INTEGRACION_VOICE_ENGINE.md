# INTEGRACIÓN CON VOICE ENGINE

Comandos añadidos en `commands.js`:

- «modo visión», «activa el modo visión», «abre visión» → `VISION_CAMARA`.
- «analiza mi pantalla», «ver pantalla» → `VISION_PANTALLA`.
- «finaliza el modo visión», «apaga la cámara» → `VISION_FIN`.
- «¿qué estás viendo?», «analiza esta imagen», «lee este documento», «explicame este error/gráfico» → `VISION_PREGUNTA`.

Los tres primeros emiten `selah:vision` y `app.js` abre la vista correspondiente; **no encienden la cámara directamente**: el usuario debe pulsar el botón visible de autorización. La narración respeta `leerRespuestas`, los estilos y el Turn Manager; interrumpir la voz no cancela el análisis en curso.
