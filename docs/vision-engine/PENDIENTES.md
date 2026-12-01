# PENDIENTES — Vision Engine

## Requieren autorización explícita

1. Gemini real con una imagen sintética: no se consumieron cuotas ni se enviaron imágenes.
2. Function Calling real y bucle `functionResponse` (pendiente desde el Intelligence Core).
3. Cámara física, captura de pantalla real, micrófono y altavoces.
4. Jurado y escenarios con personas reales.

## No implementado / documentado como tal

- OCR local (Tesseract/Tesseract.js): `NO_DISPONIBLE`.
- Reconocimiento de gestos: desactivado; solo arquitectura propuesta.
- Detección visual local en tiempo real: no existe; solo procesamiento de imagen.
- Seguimiento visual periódico: no implementado; se conserva captura individual.
- Modelos visuales locales / Ollama: no instalados.
- Biometría facial, identificación de personas e inferencia de atributos sensibles: prohibidos.
- Visualización de cajas: solo si el proveedor entrega coordenadas válidas; no se generan ficticias.

## Riesgos conocidos

- Un respaldo antiguo del Memory Engine podría reintroducir recuerdos eliminados al restaurarse.
- La precisión de la descripción depende del proveedor; la incertidumbre se informa cuando aparece en el texto, no como porcentaje calculado.
- Sin Gemini, el análisis multimodal no está disponible; las funciones locales siguen funcionando.

## Criterio para feria

Solo con evidencia de cámara/pantalla autorizadas y Gemini real con datos sintéticos. Hasta entonces: 94/94 pruebas automatizadas, 54 rutas sin regresiones, base real intacta y limitaciones documentadas. **No se declara OCR offline, detección local ni gestos funcionales.**

## Actualización Fase 6.0

Cámara y pantalla están autorizadas para prueba, pero requieren tu participación directa y un proveedor Gemini verificado. Pasos en `docs/validacion-real/PRUEBAS_FISICAS.md`; no se ejecutaron.
