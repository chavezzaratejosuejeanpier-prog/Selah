# ARQUITECTURA — SELAH Intelligence Core (Fase 2.0)

Estado: **implementado y probado con proveedores simulados**. No se activó Gemini real ni un agente autónomo con acceso ilimitado. La versión del proyecto sigue siendo `3.1.0`; no se declara 4.0 estable.

## Capas

```
mensaje del usuario
   ↓  servidor.mjs (POST /api/chat si debeOrquestar, o POST /api/intelligence/run)
lib/intelligence/orchestrator.mjs
   ├─ context.mjs            → contexto acotado, datos no confiables
   ├─ provider-adapter.mjs   → Gemini Function Calling (solo propone)
   ├─ tool-registry.mjs      → 38 herramientas ejecutables sobre funciones existentes
   ├─ validator.mjs          → nombres, parámetros, roles, ciclos
   ├─ planner.mjs            → plan con pasos, dependencias y límites
   ├─ executor.mjs           → valida, autoriza, ejecuta, verifica, audita
   ├─ verifier.mjs / recovery.mjs
   └─ events.mjs             → bus + SSE (/api/intelligence/events)
   ↓
respuesta integrada al chat (public/js/intel-plan.js) + voz/esfera existentes
```

## Decisiones

- **Sin dependencias nuevas.** Todo usa Node 24, SQLite nativo y módulos ES.
- **Sin duplicación**: las herramientas llaman a `providers.mjs`, `automation.mjs`, `db.mjs`, `plagio.mjs`, `universal.mjs` y `fuentes.mjs` existentes.
- **El modelo propone; el backend dispone.** Ninguna llamada del modelo se ejecuta sin pasar por `validarLlamadas()`, `capacidades` y `aprobaciones`.
- **Compatibilidad**: el motor de intenciones anterior (`lib/intents.mjs`) se ejecuta primero en `/api/chat`; el orquestador solo interviene en objetivos compuestos detectados por `debeOrquestar()`. No hay doble ejecución.
- **Degradación elegante**: sin Gemini se usa el planificador determinista local; si una herramienta falla, se bloquean/omiten dependencias y se informa, sin inventar resultados.
- **Sin migraciones de base**: no se añadieron tablas; planes y eventos viven en memoria con límites. La bitácora existente (`audit`) registra planes y decisiones.

## Flujo de una solicitud compuesta

1. `/api/chat` guarda el mensaje y prueba memoria/intención antigua.
2. Si `debeOrquestar()` es verdadero, llama al orquestador con usuario, rol, preferencias, historial y memoria.
3. El adaptador de Gemini solicita funciones (si hay clave y se autorizó su uso); las propuestas se validan.
4. Sin propuestas válidas se usa `planLocal()`.
5. `crearPlan()` genera identificadores, dependencias, riesgo y límites.
6. `ejecutarPlan()` corre niveles topológicos: solo lectura en paralelo (máx. 2), escritura en serie, aprobación cuando corresponde.
7. Cada resultado se verifica; se emiten eventos y se audita.
8. La respuesta se inserta en `messages` y se devuelve con `plan`, `resultados`, `documentos` y `metricas` reales.
