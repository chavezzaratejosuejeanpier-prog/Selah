# APPLICATION MANAGER

Reutiliza `lib/automation.mjs`: catálogo cerrado con rutas fijas verificadas con `fs.existsSync`. No se aceptan rutas ejecutables arbitrarias.

`abrir(id, userId)`: valida ID y usuario, llama a `abrirAplicacion()` y devuelve `{ ok, id, nombre, pid, verificado }`. El PID es evidencia de que el proceso se inició; **no** prueba que la ventana esté visible.

`registrar({id, nombre, ruta}, userId)`: permite al administrador añadir aplicaciones con ruta absoluta existente; queda en memoria con `registradoPor`.

`cerrar()` devuelve `NO_DISPONIBLE`.

Validación real autorizada: calculadora abierta con PID 17884, proceso verificado y cerrado por la prueba.
