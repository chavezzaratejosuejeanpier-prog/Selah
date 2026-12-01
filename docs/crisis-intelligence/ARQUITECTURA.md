# ARQUITECTURA — SELAH Crisis Intelligence (Fase 8.0)

Estado: **implementado como centro informativo y educativo**. No es autoridad oficial ni sistema certificado de alerta temprana. Versión estable `3.1.0`.

```
lib/crisis/
  sources.mjs     → registro de fuentes con estado real y URLs ya implementadas
  normalizer.mjs  → contrato común, dedupe, vigencia y distancia haversine
  weather.mjs     → observación vs pronóstico; sin alertas propias
  seismic.mjs     → filtros reales, distancia documentada, sin predicción
  tsunami.mjs     → boletines originales; ausencia ≠ seguridad
  hydrology.mjs   → NO_DISPONIBLE sin fuente verificada
  alerts.mjs      → clasificación por procedencia, dedupe y frecuencia
  directory.mjs   → contactos con procedencia y verificación
  incidents.mjs   → incidentes registrados manualmente (estado interno)
  simulation.mjs  → ejercicios etiquetados y aislados
  assessment.mjs  → resumen con procedencia y limitaciones
  reports.mjs     → DOCX/XLSX/PPTX con fuentes y separación de simulación
  diagnostics.mjs → métricas reales
  engine.mjs      → composición para el registro de herramientas
        ↓
server.mjs → /api/crisis/* de consulta; escrituras vía Intelligence Core
public/js/views/feria.js → etiqueta permanente SIMULACIÓN
public/js/voice/commands.js → comandos que reenvían al chat
```

Se reutilizan `lib/providers.mjs`, `lib/fuentes.mjs`, `lib/directorio` (tabla existente) y los generadores OOXML.
