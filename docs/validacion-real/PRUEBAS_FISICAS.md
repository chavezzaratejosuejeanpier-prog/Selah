# Pruebas físicas pendientes (requieren tu participación)

No se ejecutaron: no puedo conceder permisos del navegador ni operar micrófono, altavoces, cámara o pantalla por ti.

## Micrófono y voz

1. Abre `http://127.0.0.1:4173` en Chrome o Edge.
2. *Núcleo SELAH → Voz → Probar micrófono* → acepta el permiso del navegador.
3. Habla y observa que el nivel del HUD cambia; pulsa *Detener prueba*.
4. Di «Selah» y luego «¿cómo estás?»; observa LISTENING → PROCESSING → SPEAKING.
5. Mientras SELAH habla, di «detente»; observa interrupción sin cancelar un plan.

## Cámara

1. *Visión → Cámara → Activar cámara* → acepta el permiso.
2. Muestra un objeto; pulsa *Preparar captura*, revisa el frame y pulsa *Enviar frame y analizar*.
3. Con Gemini sin configurar en el servidor de pruebas, espera el mensaje `SIN_CONFIGURAR`; con Gemini autorizado, espera una descripción con incertidumbre cuando corresponda.
4. Pulsa *Detener* y comprueba que el indicador desaparece.

## Pantalla

Igual que cámara, pero en *Visión → Pantalla → Compartir pantalla*; elige una ventana sin contraseñas y verifica el evento `ended` al detener desde el navegador.

## Registro

Anota aquí solo lo que observes: fecha, navegador, resultado y errores visibles. No pegues capturas con datos personales.

Estado actual: **PENDIENTE**.
