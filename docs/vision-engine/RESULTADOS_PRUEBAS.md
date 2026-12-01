# RESULTADOS DE PRUEBAS — Vision Engine

## Inicial y final

`npm run check` OK · `npm test`: 87/87 antes, **94/94 después** (7 pruebas nuevas que cubren los 33 requisitos agrupados).

## Cobertura

Validación de imágenes y MIME, límites de tamaño/resolución, permisos de cámara y pantalla con mocks, dispositivo inexistente, captura autorizada/denegada, limpieza de tracks, expiración y aislamiento de sesiones, solicitud multimodal, timeout, cancelación, 429/5xx, proveedor sin configurar, respuesta inválida, riesgo visible, objetos con cajas válidas, integración con las tres capas anteriores, OOXML válido, consentimiento de memoria, diagnóstico, procesamiento local y navegación.

## Rendimiento

No se midió latencia externa (sin autorización). El procesamiento local es de complejidad lineal sobre el buffer de píxeles y no se ejecuta de forma continua. No se publican cifras no medidas.

## Navegador (Chromium 156)

- 54/54 rutas sin errores de página ni 429 artificiales (recorrido a 2,2 s por ruta); SW `v3.1.5`; offline funcional.
- Vista de visión: 10 controles presentes; carga de imagen sintética, vista previa, aviso de privacidad antes del envío y botón de confirmación. Sin Gemini, el servidor responde 502 `SIN_CONFIGURAR` y la interfaz lo muestra; sin errores de página.
- Diagnóstico de visión: 324 caracteres, OCR y proveedor visibles, sin claves.

## No ejecutado

Cámara real, pantalla real, Gemini real, functionResponse y jurado.
