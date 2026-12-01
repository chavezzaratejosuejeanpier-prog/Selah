# ARQUITECTURA — SELAH Vision Engine (Fase 5.0)

Estado: **implementado y probado con mocks y datos sintéticos**. Cámara, pantalla y Gemini reales no se usaron. Versión estable: `3.1.0`.

```
Frontend public/js/vision/
  permissions.js → capacidades del navegador
  camera.js      → getUserMedia, dispositivo, pausa, liberación
  screen.js      → getDisplayMedia, audio:false, ended, liberación
  capture.js     → validación de data URL y captura por Canvas
  processing.js  → histograma, iluminación, nitidez estimada, cambios, escalado
  session.js     → sesiones visuales temporales (metadatos, sin imagen)
  hud.js         → estado real del HUD y aviso de privacidad
  diagnostics.js → contadores locales
        ↓
public/js/views/vision.js (vista existente mejorada: revisar antes de enviar)
        ↓
Backend lib/vision/
  validator.mjs        → MIME/base64/tamaño/dimensiones/modos
  context.mjs          → instrucciones con contenido visual no confiable
  provider-adapter.mjs → Gemini generateContent con inline_data
  analysis.mjs         → normalización, incertidumbre, objetos validados
  privacy.mjs          → riesgo visible, metadatos seguros
  ocr.mjs              → NO_DISPONIBLE
  diagnostics.mjs      → métricas reales
  engine.mjs           → validar → contextualizar → proveedor → verificar
        ↓
server.mjs: /api/vision, /api/vision/status, /api/vision/validate, /api/vision/diagnostics
Intelligence Core: 51 herramientas (7 visuales nuevas)
Voice Engine: comandos de visión; Memory Engine: consentimiento sin cambiar reglas
```

## Decisiones

- No se duplicó `describirImagen`; el motor reutiliza el contrato Gemini existente con MIME correcto y validación previa.
- La cámara y la pantalla se activan solo con un clic del usuario; el modelo no puede iniciarlas.
- Ninguna imagen se guarda por defecto: las sesiones conservan metadatos, no el frame.
- El contenido visible se trata como dato no confiable; los permisos siguen en el backend.
- OCR local, gestos y detección local en tiempo real **no están implementados**.
