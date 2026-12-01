# VISUAL CONTEXT

`session.js` crea sesiones temporales con: ID imprevisible, usuario, tipo (`camara`, `pantalla`, `archivo`), fecha, expiración (5 min por defecto), ancho/alto/bytes, modo, preguntas, resultados y estado.

- Permite preguntas consecutivas sobre la misma imagen sin conservar el frame en el servidor.
- Límite de 8 sesiones por usuario; limpieza por expiración en cada operación.
- `finalizar()` y `cerrarUsuario()` eliminan la sesión; al cerrar sesión o salir de la vista se llama a `cerrarUsuario`.
- `imagenConservada` es siempre `false`: no se guarda el archivo ni el data URL en la sesión.
- El `sesionId` se envía al backend solo como referencia de metadatos.

El backend no confía en el `sesionId` para autorizar: la autoridad es la sesión HTTP del usuario.
