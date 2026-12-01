# ARQUITECTURA — Connectors & Integrations (Fase 10.0)

Estado: **implementado como capa de control**, con servicios externos sin configurar. Gemini no fue validado realmente; Ollama no está instalado. Versión estable `3.1.0`. Congelación funcional: a partir de aquí no se amplía el catálogo sin justificación.

```
lib/connectors/
  registry.mjs        → 18 conectores con estado y procedencia
  capabilities.mjs    → capacidades por proveedor (SOPORTADO / DESCONOCIDO / IMPLEMENTADO_SIN_VALIDAR / VERIFICADO)
  provider-router.mjs → AUTOMATICO / SOLO_LOCAL / PROVEEDOR_PREFERIDO / SIN_IA_EXTERNA
  tool-selector.mjs   → subconjunto contextual de 150 herramientas
  credentials.mjs     → solo presencia de claves; nunca valores
  privacy.mjs         → clasificación de datos antes de transmitir
  usage.mjs           → solicitudes y tokens informados; cuota DESCONOCIDA
  retry.mjs           → backoff y circuit breaker
  local-ai.mjs        → detección pasiva de Ollama
  diagnostics.mjs     → métricas reales
  engine.mjs          → fachada del centro de conexiones
        ↓
server.mjs → /api/connectors/registry|capabilities|router|selection|privacy|usage|local|diagnostics
public/js/views/conexiones.js → resumen del centro; sin estados verdes falsos
```

No se instalaron dependencias, modelos ni servicios. No se expusieron credenciales.
