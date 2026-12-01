# SCREEN MANAGER

`public/js/vision/screen.js` usa `getDisplayMedia` con `audio: false` y `frameRate` bajo. El navegador muestra su propio selector de pantalla/ventana/pestaña: SELAH no lo elude.

- Consentimiento explícito mediante el botón *Compartir pantalla*.
- Indicador de estado visible y evento `ended` del track para detectar que el usuario detuvo la compartición.
- `detener()` libera pistas y listeners; se llama al salir de la vista.
- La captura es **individual bajo demanda**: no se envía video continuo.
- Advertencia explícita en la interfaz antes de analizar una captura con un proveedor externo.

No se capturan contraseñas de forma activa; la persona decide qué comparte y puede revisar el frame antes de enviarlo.
