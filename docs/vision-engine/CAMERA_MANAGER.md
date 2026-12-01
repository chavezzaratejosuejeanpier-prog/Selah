# CAMERA MANAGER

`public/js/vision/camera.js` usa `getUserMedia` solo desde la acción del usuario:

- Activar con dispositivo elegido, `facingMode` y resolución ideal; `audio: false`.
- Listar dispositivos (`enumerateDevices`) cuando el navegador lo permite.
- Pausa/reanudación (`track.enabled`), indicador de estado y evento `ended` para detectar desconexión.
- `detener()` elimina el listener, detiene todas las pistas y libera el `MediaStream`.
- Permisos denegados o dispositivo inexistente devuelven `{ ok:false, motivo }` y nunca una cámara "activa" fingida.
- Si no hay cámara, la vista mantiene la opción de subir una imagen.

El error del navegador se muestra tal cual (sanitizado) y no se reintenta en bucle.
