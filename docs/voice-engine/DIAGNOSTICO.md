# DIAGNÓSTICO DE VOZ

`diagnostics.js` mantiene una instantánea sanitizada: reconocimiento activo, reproducción activa, longitud de cola, interrupciones, última transcripción (60 caracteres), último error (160 caracteres, con redacción de tokens), estado conversacional, plan activo y proveedor.

Dónde consultarlo:

- *Núcleo → Voz*: prueba de micrófono (nivel real, permisos, actividad detectada, calibración implícita del VAD) y prueba de voz.
- *Administración → Sistema → Comprobar voz*: compatibilidad, proveedores, cola, fase del turno, errores sanitizados. No prueba el micrófono físico.
- `GET /api/voice/status`: estado del servidor, sin secretos.

No se muestran porcentajes de precisión ni latencias inventadas. El campo de latencia existe pero queda vacío hasta que una medición real lo llene.
