# RESULTADOS DE PRUEBAS — Memory Engine

## Inicial y final

`npm run check` OK · `npm test`: 76/76 antes, **87/87 después** (11 pruebas nuevas de memoria, agrupadas para cubrir los 32 requisitos).

## Cobertura

Creación, clasificación, consentimiento, secretos, duplicados, similitud, actualización, conflictos, vigencia, archivado, eliminación con tumba, búsqueda, relevancia, recuerdo antiguo relevante, aislamiento, roles, inyección, integración con núcleo y voz, desactivación, sensibilidad, proveedor semántico indisponible, fallback textual, exportación, respaldo cifrado, migración de columnas, eliminados no recuperables y diagnóstico.

## Rendimiento real (datos sintéticos identificados como `[DATO DE PRUEBA]`)

- 10 000 inserciones en transacción: **245 ms**.
- Búsqueda por relevancia sobre 10 000 recuerdos: **34 ms**, 10 resultados.
- Medido en base temporal con Node 24.19.0; no es una estimación ni una métrica de precisión.

## Navegador (Chromium 156)

- 54/54 rutas sin errores de página, con recorrido ralentizado para evitar 429 artificiales; SW activo; offline funcional.
- Panel de memoria: 9 controles presentes; guardado clasificado como `proyecto`; búsqueda con motivos visibles; cambio de modo a `SUGERENCIAS` persistido; edición, archivado y eliminación sin errores; tema claro aplicado.

## No ejecutado

Gemini real, functionResponse, micrófono/altavoces reales, jurado real, proveedores semánticos externos.
