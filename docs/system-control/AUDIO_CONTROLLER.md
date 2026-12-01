# AUDIO CONTROLLER

No implementado para Windows: `systemEngine.audio()` devuelve `NO_DISPONIBLE`.

Se mantiene la distinción entre:

- **Volumen de SELAH**: `speechSynthesis.volume`, controlado en *Núcleo → Voz* (0..1).
- **Volumen del navegador**: gestionado por el navegador.
- **Volumen del sistema operativo**: no consultado ni modificado.

Los comandos de voz «baja/sube el volumen» ajustan solo el volumen interno de SELAH y así se informa. No se simulan pulsaciones de teclas para cambiar el volumen de Windows.

Cualquier implementación futura debe consultar el valor anterior y el posterior para verificar el cambio y exigir confirmación según política.
