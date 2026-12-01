# INTEGRACIÓN CON VOICE ENGINE

Comandos reconocidos en `public/js/voice/commands.js`:

- «Recuerda que…», «recuérdame que…», «guarda que…» → `RECORDAR`.
- «Olvida…», «borra…», «elimina este recuerdo» → `OLVIDAR`.
- «Muéstrame mis recuerdos» → `VER_RECUERDOS`.
- «¿Qué recuerdas sobre…?» → `CONSULTAR_MEMORIA`.
- «Activa/desactiva la memoria» → `MEMORIA`.

El motor de voz reenvía estos comandos al chat (`enviarTexto`), donde se aplican las mismas reglas de consentimiento, clasificación y auditoría que al texto escrito. No existe una ruta paralela que omita permisos.

Las eliminaciones ambiguas se resuelven en el chat/panel identificando el recuerdo; la voz no elimina sin esa identificación. La narración respeta `leerRespuestas` y no lee datos privados innecesarios en altavoces. No se usa memoria como autenticación por voz.
