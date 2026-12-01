# ARQUITECTURA — SELAH Smart Productivity (Fase 7.0)

Estado: **implementado con datos locales y generadores verificados**. Gemini real sigue pendiente. Versión estable `3.1.0`.

```
lib/productivity/
  tasks.mjs       → CRUD extensible sobre tasks, dependencias y vencimientos
  priorities.mjs  → priorización determinista y explicable
  agenda.mjs      → eventos locales, fechas relativas, conflictos e ICS
  projects.mjs    → proyectos, hitos y progreso con fórmula
  planner.mjs     → planes del día/semana como propuestas, sin guardar
  documents.mjs   → DOCX/XLSX/PPTX enriquecidos + protección CSV
  reports.mjs     → reportes desde datos reales
  focus.mjs       → sesiones con marcas de tiempo reales
  reminders.mjs   → dedupe sobre schedules y política de reinicio
  briefing.mjs    → resumen diario local
  analytics.mjs   → contadores y fórmula de finalización
  suggestions.mjs → sugerencias con silencio y dedupe
  workflows.mjs   → flujos declarativos sobre herramientas registradas
  diagnostics.mjs → métricas operativas
  engine.mjs      → composición para el registro de herramientas
        ↓
server.mjs → /api/productivity/* de consulta; escrituras vía Intelligence Core
public/js/views/productividad.js → indicadores, prioridades y sugerencias
public/js/views/administracion.js → diagnóstico de productividad
public/js/voice/commands.js → comandos que reenvían al chat
```

No se duplicaron `lib/scheduler.mjs`, `lib/automation.mjs` ni los generadores OOXML base: se ampliaron.
