# ESTADO FUNCIONAL — INVENTARIO DE LOS 15 MÓDULOS

Clasificaciones usadas: **FV** FUNCIONAL VERIFICADA · **PF** PARCIALMENTE FUNCIONAL · **NF** NO FUNCIONAL · **RC** REQUIERE CONFIGURACIÓN · **SM** SIMULADA · **PV** PENDIENTE DE VERIFICACIÓN.

"Verificada" significa que existe implementación de frontend + endpoint real y, cuando se indicó, prueba automatizada con base temporal. No implica que se haya probado en el navegador con un jurado delante.

| # | Módulo | Clasificación | Evidencia técnica |
|---|---|---|---|
| 1 | Panel Principal | **FV** (con salvedades corregidas) | `panel.js:323-330` carga 8 endpoints reales; metas CRUD `388-423`. Antes mostraba calma 60 %, energía 62 % y `+18` nodos inventados (`352-356,432`): corregido a `null`/`—` y conteo real. |
| 2 | Núcleo SELAH | **PF** | Chat `app.js:823` → `/api/chat`; voz `voice.js:53-152` y `/api/tts` (`server.mjs:944`); prefs `PUT /api/prefs`; pausa `nucleo.js:365-546`. **Límite:** pausa etiquetada 4-4-4 pero exhalaba 6 s (corregido a 4-4-4); la pausa habla siempre con `speechSynthesis`, ignora ElevenLabs y `leerRespuestas` (`nucleo.js:449-457`); `hablarConNavegador` no respeta `getVoices` cambiante (`voice.js:128`). |
| 3 | Acompañamiento | **PF** | ánimo, notas, rutinas y export CSV con endpoints reales (`acompanamiento.js:138-190,252-257,395-461,533-584`). Persisten en `moods`, `notes`, `routines`. **Límite:** `DELETE` de nota/rutina sin `catch`; `JSON.parse(tags)` sin guardia; `nivelAcademico` se guarda solo en memoria (`aprendizaje.js:107`) y se pierde al recargar. |
| 4 | Guía Espiritual | **FV** | Toda la vista usa `POST /api/chat` con `modulo:"Guía Espiritual"` (`espiritual.js:39-45`); el sistema prohíbe inventar citas (`providers.mjs:119-125`). Cada acción cuenta contra el límite de 30 mensajes/min. |
| 5 | Noticias & Búsqueda | **PF** | `GET /api/news` y `/api/search` reales (`actualidad.js:40,134`). **Límite:** no comprueba `datos.ok` ante 404 y muestra `undefined` (`135-137`); habla sin respetar `leerRespuestas`; el texto `31` dice "resume" pero solo lee titulares. Biblioteca offline: **FV** (`biblioteca.js` + `/api/biblioteca`, prueba HTTP). |
| 6 | Visión & Pantalla | **RC/PF** | Cámara y `getDisplayMedia` reales (`vision.js:86-165`), frame JPEG a `/api/vision` → Gemini (`providers.mjs:705`). Sin `GEMINI_API_KEY` falla con error real. **Límite:** al cerrar la compartición nativa no se limpia el `stream` (`140-144`); `botonActivar.textContent` reemplaza el icono; habla sin respetar `leerRespuestas`. |
| 7 | Control & Documentos | **RC/PF** | Apps con lista blanca (`automation.mjs:12-33`), `/api/documents` genera ZIP OOXML válidos (prueba `generarDocumento`). Telegram/Gmail/Calendar dependen de tokens: sin ellos responden error claro. **Límite:** `catch {}` en `/api/connectors/status` muestra "SIN TOKEN" aunque falle la petición (`control.js:124-126`); botones sin `disabled` permiten doble envío. |
| 8 | Bienestar & Biometría | **SM/PF** | Escaneo 15 s y readings reales en SQLite (`bienestar.js:327-329`, `/api/readings`); pulso es **estimación experimental**. **Límite:** "malla 3D · 68 nodos" (`117-181`) es dibujo fijo, no detección facial; estrés/energía son heurísticas mostradas y guardadas como mediciones (`286-292,329`); "últimas 24 h" usa todo el historial (`484-486`); validación del pulso manual inalcanzable (`441-446`). |
| 9 | Territorio & Riesgo | **FV** (con corrección) | Clima, sismos, tsunami y KEV reales (`territorio.js:50,231-232`, `providers.mjs`); mapa OSM con teselas por el servidor. Minería **SIMULADA** y etiquetada (`territorio.js:364,475`; `fuentes.mjs:28-31`). **Corregido:** botón "Usar mi ubicación" estaba muerto si fallaba el clima; ahora llama a `detectar()` directamente. |
| 10 | Sala de Crisis | **PF** (corregido) | Demo de 90 s con datos reales (`feria.js:25-34`). **Corregido:** se inyectaban 98 %, M5.3, `Math.max(2,criticos)` y "8 s" rotulados como datos reales (`270-273`); ahora muestra `—` si no hay dato y etiqueta la telemetría minera como simulada. `feriaNarracion` se pierde al recargar (`337`). |
| 11 | Aprendizaje | **PF** | Repaso SM-2 (`repaso.js` + `/api/flashcards`, prueba HTTP), antiplagio real (`/api/plagiarism`). **Corregido:** "máx. 3" fuentes pero solo había 2 campos; añadido el tercero. **Pendiente:** `cargarHistorial()` queda en "cargando" si falla (`aprendizaje.js:348`); `nivelAcademico` no persiste. |
| 12 | Productividad | **PF** | Metas CRUD, `/api/reports/export`, `.ics` y PNG/PDF en cliente (`productividad.js`). **Límite:** fallos de `/api/tasks` silenciosos (`76-78`); `Promise.all` con fallbacks vacíos muestra reporte vacío sin aviso (`417-422`); import `.ics` ignora errores pero reporta éxito (`672-674`). |
| 13 | Conexiones | **PF/RC** | `/api/connectors`, `/api/health`, `/api/connectors/:provider/test`; importar historial a `notes`. **Límite:** `await archivo.text()` fuera del `try` (`135,403`) → rechazo sin manejar; botones "Probar/Importar" visibles para invitado → 403. |
| 14 | Seguridad | **PF** | Auditoría admin, PIN scrypt, bloqueo por inactividad, KEV real, respaldo/export. **Corregido:** `postura()` inventaba "cookie HttpOnly / scrypt / validado" si fallaba `/api/health`; ahora dice "sin verificar". **Pendiente:** `guardarPref` silencia errores y anuncia éxito (`seguridad.js:267`). |
| 15 | Administración | **PF** | Usuarios/roles, esquema, backup cifrado + restore, notificaciones, tema/voz/ubicación. **Límite:** `api("/api/auth/logout").finally()` sin `catch` (`99`); `273,278` sin try/catch; pestaña Sistema no filtra por rol y expone controles a invitado (`316-458`). |

## Cobertura de pruebas

- `npm test`: 26/26 pruebas (8 HTTP con servidor y base temporales + 18 unitarias).
- Cubre: login/PIN, aprobación de intenciones, backup/restore cifrado, programaciones, buscador, flashcards, biblioteca, directorio, antiplagio, OOXML, memoria, permisos, SM-2, supervisor.
- **No cubre**: navegación y eventos del navegador, cámara/micrófono/PiP, TTS real, llamadas reales a Gemini/ElevenLabs, roles en UI, welcome/briefing, flujo de feria. Esos ítems son **PV** salvo evidencia explícita de código.

## Actualización Fase 2.0

Se añadió una capacidad transversal: Intelligence Core, con 38 herramientas y planificación compuesta. Ya no es cierto que "el modelo no selecciona herramientas": ahora puede proponerlas cuando Gemini responde con `functionCall`, siempre validadas por el backend. No se probó con Gemini real. Las 54 rutas siguen pasando en Chromium. Detalle en `docs/intelligence-core/`.
