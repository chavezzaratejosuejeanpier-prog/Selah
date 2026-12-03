# Pruebas físicas (requieren tu presencia y autorización)

Servidor real: `http://127.0.0.1:4173`. Demo aislada: `http://127.0.0.1:4174/?dev=1`.

1. **Gemini real:** con clave configurada y presupuesto acordado, enviar «plan: clima y mis metas». Confirmar en `/api/intelligence/status` que el proveedor es Gemini y que cada escritura pide aprobación. Sin clave, no ejecutar.
2. **Voz:** dar permiso de micrófono, tocar el botón de voz y decir «Selah, ¿qué recuerdas?». Probar «silencio», «repite» y «rechaza» ante una aprobación; verificar que «rechaza» cancela y no ejecuta.
3. **Cámara:** abrir Visión → Cámara, aceptar permiso y comprobar que al cerrar se apaga el indicador y se libera el stream. Sin permiso, debe quedar en texto.
4. **Pantalla:** abrir Visión → Pantalla, elegir ventana y verificar el HUD y el fin de sesión. Nada se envía fuera sin autorización.
5. **Office:** descargar DOCX, XLSX y PPTX desde Productividad → Documentos y abrirlos en Office; confirmar que abren sin reparación.
6. **Apps reales:** pedir «abre calculadora» y aprobar; comprobar que se abre y que «rechaza» no la abre.

7. **Rechazo robusto:** con una aprobación pendiente, decir «rechaza, rechaza» o «sí… no autorizo»; debe cancelar. Escribir «rechaza.» en el chat también cancela.
8. **Recuperación de voz:** activar conversación continua y desconectar Wi-Fi: tras 3 fallos seguidos la escucha se detiene con aviso (sin bucle).
9. **Mapa y tema:** sin internet, Territorio debe decir «sin conexión»; con modo solo local, «desactivado por privacidad». Revisar textos pequeños en tema Amanecer.

No marcar ninguna como verificada hasta ejecutarla en esta computadora.
