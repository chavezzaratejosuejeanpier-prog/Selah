# CLASIFICACIÓN

`clasificarRecuerdo()` es conservadora:

- Detecta solicitud explícita («recuerda que…», «recuérdame que…», «guarda que…») y extrae el contenido sin la orden.
- Asigna categoría por patrones, con `tags`, `explicacion` y `confianza` (`baja`/`media`). Si no hay patrón, usa `personal` y lo marca sin confirmar.
- Marca fechas aproximadas cuando aparecen «mañana», «viernes», «semana pasada», etc. Esas entradas no se presentan como hechos confirmados.
- Detecta sensibilidad (credenciales, salud, terceros, autorización) y bloquea el guardado automático.
- No interpreta frases casuales como órdenes de guardado.

Modos de consentimiento en `privacy.mjs`: `DESACTIVADA`, `EXPLICITA` (por defecto), `SUGERENCIAS`, `ASISTIDA`. Las sugerencias requieren confirmación; la información sensible siempre la requiere.

La instrucción «activa/desactiva la memoria» del chat o la voz cambia `memory_settings.use_in_chat` y se auditoriza.
