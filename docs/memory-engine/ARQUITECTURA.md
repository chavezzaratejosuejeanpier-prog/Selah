# ARQUITECTURA — SELAH Memory Engine (Fase 4.0)

Estado: **implementado y probado con bases temporales y proveedores simulados**. No se ejecutó Gemini real ni se instalaron modelos. Versión estable: `3.1.0`.

```
lib/memory.mjs (fachada compatible: extraerRecuerdo, claveDe, formatearMemoria)
 └─ lib/memory/
    ├─ classifier.mjs     → categoría, tags, explicación, sensibilidad
    ├─ privacy.mjs        → consentimiento, secretos, redacción
    ├─ deduplication.mjs  → normalización, hash, similitud
    ├─ relevance.mjs      → puntuación transparente con pesos
    ├─ retrieval.mjs      → búsqueda textual + contrato semántico
    ├─ context.mjs        → bloque limitado con procedencia
    ├─ conflicts.mjs      → actualizaciones vs coexistencia
    ├─ lifecycle.mjs      → estados, vigencia, tumbas
    ├─ store.mjs          → CRUD parametrizado sobre SQLite
    ├─ embeddings.mjs     → proveedor semántico extensible (inactivo)
    └─ diagnostics.mjs    → métricas reales
        ↓
server.mjs  → /api/memory* + chat + herramientas del Intelligence Core
public/js/views/memoria.js → panel de memoria
lib/intelligence/context.mjs → usa ranking y bloque del Memory Engine
public/js/voice/commands.js → comandos de memoria por voz
```

## Principios

- No se duplican tareas, notas ni preferencias: las herramientas de memoria pueden referenciarlas, pero el estado autoritativo sigue en sus tablas.
- Los recuerdos siguen siendo **datos no confiables** en el prompt; no otorgan permisos.
- La base real no se modificó: las migraciones son columnas/tablas nuevas con `CREATE IF NOT EXISTS` y `asegurarColumna`, probadas en bases temporales.
- La recuperación por defecto es textual; la búsqueda semántica es una interfaz, no una capacidad activa.
