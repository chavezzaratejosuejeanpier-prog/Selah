# ARQUITECTURA — SELAH Voice Engine (Fase 3.0)

Estado: **implementado y probado con mocks**; micrófono físico y proveedores reales sin autorización. Versión estable sigue siendo `3.1.0`.

```
public/js/voice.js (fachada compatible con la API usada por app.js)
 ├─ wake-word.js     → normalización y activación «Selah»
 ├─ activity.js      → VAD (RMS, umbral, silencio) + liberación de recursos
 ├─ recognition.js   → SpeechRecognition con ID de sesión y descarte de resultados obsoletos
 ├─ turn-manager.js  → turnos sobre la máquina de 9 estados
 ├─ audio-queue.js   → cola secuencial con prioridades y cancelación
 ├─ narrator.js      → resúmenes operativos, nunca JSON ni razonamiento
 ├─ providers.js     → estado real de proveedores de voz
 ├─ diagnostics.js   → instantánea sanitizada
 ├─ synthesis.js     → selección de proveedor y adaptadores inyectables
 ├─ echo.js          → supresión de autoescucha
 └─ engine.js        → composición y despacho de comandos de control
        ↓
app.js (chat, eventos SSE de Intelligence Core, esfera/HUD)
        ↓
servidor: /api/tts, /api/tts/status, /api/voice/status
```

## Decisiones

- No se duplicaron capacidades: la escucha sigue usando Web Speech API y la síntesis ElevenLabs/navegador.
- `voice.js` conserva la API pública (`configurar`, `hablar`, `iniciarEscucha`, `detenerEscucha`, `detener`) y añade `interrumpir`, `cerrarSesionVoz`, `activarVAD`, `desactivarVAD`, `diagnosticoVoz`, `narrarEvento`.
- La máquina de estados existente (`estados.js`) no se reemplazó: el Turn Manager usa sus nueve estados y mantiene `planActivo` por separado.
- Ningún módulo activa el micrófono automáticamente. La prueba VAD requiere clic y permiso explícito.
- No se descargaron modelos ni se instalaron dependencias.
