# TEXT TO SPEECH

Proveedores implementados:

| Proveedor | Estado | Internet | Cancelable |
|---|---|---|---|
| `sintesis-navegador` | disponible si `speechSynthesis` existe | no requerido por SELAH | sí |
| `elevenlabs` | disponible solo si el servidor informa clave y no se activó fallback | sí | sí (`AbortController`) |
| `elevenlabs` (fallback) | si responde `SIN_CLAVE`/501 o falla, se cambia al navegador para esa sesión | — | sí |

`synthesis.js` expone `elegirProveedorTTS()` y adaptadores inyectables: el de navegador usa `SpeechSynthesisUtterance` con `lang=es-PE`, velocidad y volumen configurables; el de servidor llama a `POST /api/tts` sin exponer la clave.

La cola (`audio-queue.js`) reproduce de forma secuencial, con prioridades y cancelación. No pueden coexistir dos voces: `hablar()` encola y `_bombearCola()` garantiza un solo item activo. Las respuestas obsoletas se descartan al interrumpir.

**No se implementaron** Piper, Whisper ni otros motores locales; no se descargaron modelos. Ver `VOZ_LOCAL_Y_OFFLINE.md`.
