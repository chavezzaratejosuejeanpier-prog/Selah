# ARQUITECTURA — Academic & Wellness Intelligence (Fase 9.0)

Estado: **implementado con datos declarados y motores deterministas**. Gemini, cámara y micrófono siguen pendientes de validación. Versión estable `3.1.0`.

```
lib/academic/  profile · tutor · assessments · repetition · integrity · knowledge · study-planner · analytics · engine · diagnostics
lib/wellness/  habits · sleep · activity · journal · breathing · biometrics · visualization · privacy · analytics · engine · diagnostics
lib/companion/ engine · spiritual
        ↓
server.mjs → /api/academic/*, /api/wellness/*, /api/companion/* (solo lectura)
lib/intelligence/tool-registry.mjs → 140 herramientas (25 nuevas)
public/js/voice/commands.js → comandos reenviados al chat
```

Reutiliza `lib/repaso.mjs` (SM-2), `lib/plagio.mjs` (similitud textual), `lib/biblioteca.mjs`, `lib/memory.mjs` y los generadores de Smart Productivity. No se duplicaron esos motores.

Principio rector: acompañar y organizar, **sin diagnosticar, sin inventar resultados y sin presentar simulaciones como datos reales**.
