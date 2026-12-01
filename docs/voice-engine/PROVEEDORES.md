# PROVEEDORES DE VOZ

`providers.js` declara estado real, no presunción:

- `CONFIGURADO`: API disponible en el navegador o clave informada por el servidor (**no implica funcionamiento verificado**).
- `SIN CONFIGURAR`: sin API o sin clave.
- `ELEVENLABS` pasa a no disponible cuando se activó el fallback al navegador.

`GET /api/voice/status` devuelve: sintesis (estado real del servidor), `reconocimiento: "no verificable desde el servidor"`, capacidades del rol y una nota aclaratoria. Nunca devuelve claves.

El diagnóstico de *Administración → Sistema → Comprobar voz* combina esa respuesta con `voz.diagnosticoVoz()`: compatibilidad, proveedores, cola, fase del turno, interrupciones, última transcripción recortada y último error sanitizado. La prueba física del micrófono solo se hace en *Núcleo → Voz*.
