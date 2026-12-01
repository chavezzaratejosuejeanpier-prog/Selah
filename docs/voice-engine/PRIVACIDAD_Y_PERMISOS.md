# PRIVACIDAD Y PERMISOS

- El micrófono solo se activa con una acción del usuario (micrófono principal o *Probar micrófono*). Nunca al cargar la página.
- SELAH no graba audio ni lo almacena. No hay grabación permanente.
- La transcripción se usa para la interacción y puede enviarse al proveedor de IA configurado como parte del mensaje; no se envía a ElevenLabs salvo el texto que se va a leer.
- ElevenLabs recibe únicamente el texto a sintetizar; la clave vive en `.env` y nunca se envía al navegador.
- Web Speech API puede procesar audio en servicios del proveedor del navegador: **no se afirma procesamiento local** de la transcripción.
- La prueba de micrófono no guarda muestras; solo muestra niveles y libera el `MediaStream` al detener.
- Revocación: candado del navegador → permisos del sitio → bloquear micrófono; desactivar *manos libres* y *conversación continua* en *Núcleo → Voz*; o usar «Silencio».
- No se activa reconocimiento facial ni identificación de voz. El VAD mide amplitud, no identidad.
- Sin internet: la voz del navegador puede seguir disponible; el reconocimiento depende del navegador y puede requerir servicios externos.
