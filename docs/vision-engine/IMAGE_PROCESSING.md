# IMAGE PROCESSING

Frontend (`capture.js`, `processing.js`):

- Validación de data URL: MIME `image/jpeg`, `image/png` o `image/webp`, base64 válido, mínimo 100 caracteres, máximo 4 MB, dimensiones hasta 4096 px.
- Captura desde video con Canvas: escala a 900 px de ancho, JPEG 0.72, sin superar el límite del cuerpo HTTP (6 MB solo en `/api/vision`).
- Métricas locales calculadas: histograma (16 buckets), iluminación media y fracciones clara/oscura, nitidez **estimada** por varianza aproximada, detección de cambios entre frames y parámetros de redimensionamiento.

Backend (`validator.mjs`): repite MIME/base64/tamaño y valida modo (`general`, `objetos`, `documentos`, `codigo`, `graficos`, `interfaz`, `academico`, `personalizado`) y pregunta (máx. 500 caracteres).

Una comprobación de calidad **no es reconocimiento de objetos**. La interfaz muestra la imagen exacta que se enviará. No se procesa video de forma continua.
