# WAKE WORD

`wake-word.js` normaliza minúsculas, tildes, puntuación y espacios, y detecta «Selah» con límites de palabra (no activa dentro de «cascabel»).

Modos:

- **Sin manos libres**: la frase se procesa directamente; si contiene la palabra, se marca como activación.
- **Manos libres**: solo se procesa lo que contenga la palabra; se elimina del comando y se limpia la puntuación inicial. Si solo se dice «Selah», `soloActivacion = true`: suena el tono de despertar y no hay saludo hablado.
- **Cooldown configurable** (por defecto 1200 ms) evita activaciones repetidas.
- **Desactivación inmediata**: `desactivar()` reinicia el estado; `cerrarSesionVoz()` lo llama al cerrar sesión.

No se afirma escucha con el navegador cerrado: depende de Web Speech API y de una pestaña abierta.
