# PRIVACIDAD Y PERMISOS

- Indicadores visibles: cámara activa, pantalla compartida, imagen seleccionada, proveedor y sesión vigente (HUD).
- La imagen se muestra antes de enviarla; el botón *Enviar frame y analizar* requiere una segunda acción.
- No se guardan imágenes en el service worker, en logs ni en auditorías; solo metadatos (modo, bytes, estado).
- No se promete detección perfecta de contraseñas: la persona debe revisar la vista previa.
- Se puede detener la cámara/pantalla en cualquier momento; se liberan streams y listeners.
- Web Speech y Gemini tienen sus propias advertencias en `PERMISOS.md`.
- No se usa reconocimiento facial, identificación de personas ni biometría; la estimación de pulso del módulo de bienestar sigue siendo experimental y no diagnóstica.
