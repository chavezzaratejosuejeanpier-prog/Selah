# ARQUITECTURA ACTUAL — SELAH 3.1.0

Auditoría: 28/11/2026. Workspace activo en VS Code: `C:\Users\chave\Downloads\SELAH (1)`; raíz del proyecto: `...\SELAH (1)\SELAH`.
Entorno verificado: Node `v24.19.0`, npm `11.17.0`. No se instalaron dependencias.

## 1. Forma general

Aplicación **local-first** en tres capas, sin frameworks ni dependencias npm:

```
public/ (navegador, ES modules)
  index.html → atrio + aplicación + capas
  js/app.js → arranque, sesión, hash router (#/modulo/tab), voz, terminal, paleta, avisos
  js/core.js → estado global, api(), componentes, gráficos canvas, modales, dona()
  js/voice.js → Web Speech (escucha) + ElevenLabs/speechSynthesis (habla)
  js/sphere.js, map.js, sound.js, fuentes.js → canvas, teselas, Web Audio, badges
  js/views/*.js → 22 vistas registradas en views/index.js (54 rutas modulo:pestaña)
       ↓ fetch /api/*
server.mjs (HTTP nativo, sin Express)
  sesión cookie HttpOnly → tabla sessions (token hasheado SHA-256)
  RUTAS[] con emparejamiento metodo + segmentos y parámetros :id
  middleware: límite general 240/min, Origin, lectura de cuerpo (1 MB; 6 MB en /api/vision),
              sesión, bloqueo por inactividad, permiso de invitado
  puente a proveedores y servicios externos en lib/providers.mjs
       ↓
selah.db (SQLite nativo node:sqlite, WAL, foreign_keys ON, 19 tablas + índices)
```

`supervisor.mjs` lanza `server.mjs` con backoff exponencial (1…30 s), vigila `/api/health` cada 60 s y reinicia tras 2 fallos. Escribe en `logs/supervisor.log`. Los CMD crean/quitan la tarea de usuario `SELAH Local` (`schtasks /SC ONLOGON /RL LIMITED`) y el túnel opcional de Cloudflare.

## 2. Flujo de datos

1. **Entrada:** el navegador envía `fetch` a `/api/*` con cookie `selah_sid`. Escrituras validan `Origin`.
2. **Sesión:** `sesionDe()` consulta `sessions JOIN users LEFT JOIN prefs`, comprueba expiración (30 días) e inactividad configurable (5/15/30/60 min; 0 = desactivado). Cada petición autenticada renueva `ultima_actividad`.
3. **Autorización:** rol `admin`/`usuario`/`invitado`. `esAdmin()` para administración; `puedeInvitado()` permite solo GET (excepto `/api/admin*` y `/api/reports/export`) y `POST /api/auth/logout`.
4. **Chat:** `POST /api/chat` valida, guarda mensaje, lee últimos 10, y **antes de llamar a la IA** comprueba memoria (`extraerRecuerdo`) e intenciones (`detectarIntento`). Si hay intención, crea una entrada en `intencionesPendientes` (Map en memoria, 5 min) y devuelve tarjeta de aprobación. Si no, construye sistema + memoria (máx. 20) + historial y llama `responderIA()`.
5. **Persistencia:** SQLite parametrizado; todas las tablas de usuario llevan `user_id` salvo `directorio` (global) y `settings`. Respaldo cifrado AES-256-GCM con scrypt; restauración con lista blanca de columnas y `user_id` forzado.
6. **Salida:** JSON con `Cache-Control: no-store`; estáticos con cabeceras de seguridad (CSP, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, COOP).

## 3. Módulos `lib/` (19)

| Archivo | Responsabilidad |
|---|---|
| `db.mjs` | Esquema, migraciones sin borrar datos, `get/all/run/transaccion`, `ahora()` |
| `env.mjs` | Lector de `.env` sin dependencias; `env/envBool/envNum/pistaClave` |
| `security.mjs` | `validarNombre`, `limpiarTexto`, scrypt PIN, tokens, `Limitador`, `ipDe` |
| `providers.mjs` | IA (Anthropic/OpenAI/Gemini/GitHub), ElevenLabs, clima, USGS, tsunami, CISA, OSM, noticias, Wikipedia, visión, minería simulada |
| `local-ai.mjs` | 13 reglas de conversación sin IA (motor determinista, se declara como local) |
| `plagio.mjs` | Jaccard de shingles de 5 palabras + coseno TF |
| `automation.mjs` | Apps con lista blanca, Telegram/Gmail/Calendar, OOXML ZIP sin librerías |
| `memory.mjs` | Extracción/deduplicación de recuerdos e inyección al prompt |
| `intents.mjs` | 7 intenciones por regex y ejecución con dependencias inyectadas |
| `scheduler.mjs` | Programaciones; revisión cada 30 s; `last_run` diario |
| `telegram-bot.mjs` | Long polling; solo `TELEGRAM_CHAT_ID`; ejecuta sin aprobación |
| `universal.mjs` | Buscador: notas, memoria, tareas, biblioteca + noticias/Wikipedia |
| `permisos.mjs` | Reglas puras de invitado e inactividad |
| `repaso.mjs` | SM-2 simplificado |
| `biblioteca.mjs` | Validación y antigüedad (>7 días) de resúmenes |
| `fuentes.mjs` | Definición única real/estimado/simulado para API y UI |
| `backup.mjs` / `restore.mjs` | Cifrado y restauración controlada |
| `env.mjs` (visto) | — |

## 4. Superficie API

Grupos de rutas en `server.mjs:305-1775`: salud/fuentes; sesión (`/api/auth/login|entrar|login|logout`, `/api/me`, `/api/me/pin`, `/api/prefs`); chat e intenciones; memoria; programaciones; flashcards; biblioteca; directorio; voz (`/api/tts*`); datos externos (`weather`, `quakes`, `tsunami`, `cyber/kev`, `vision`, `news`, `search`, `universal`, `status`, `mining*`); ánimo/progreso/metas/notas/rutinas/readings/notificaciones; conectores/apps/documentos/plagio/reportes; administración (usuarios, auditoría, esquema, backup/restore); `/api/dev/login` (solo con `SELAH_DEV`); teselas `/api/tiles/{z}/{x}/{y}.png`.

## 5. Servicios externos

| Fuente | Uso | Clave | Estado en `.env` |
|---|---|---|---|
| Gemini | Chat y visión | `AI_API_KEY` (alias legado) / `GEMINI_API_KEY` | configurada vía alias |
| Anthropic, OpenAI, GitHub Models | Chat | propias | sin configurar |
| ElevenLabs | TTS | `ELEVENLABS_API_KEY` | sin configurar → voz del navegador |
| Open-Meteo, USGS, NOAA/NWS/PTWC, CISA, OpenStreetMap, Google News, Wikipedia | clima, sismos, tsunami, KEV, mapas, noticias, búsqueda | no | disponibles al abrir módulo |
| Telegram | control remoto | `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` | sin configurar |
| Gmail/Calendar | envío | OAuth en `.env` | sin configurar |

**Las claves no se envían al frontend**: la API expone solo booleanos (`clavesIA()`, `estadoVoz()`).

## 6. PWA y arranque

`sw.js` guarda 35 estáticos (versión `selah-v3.1.1`, corregida en esta auditoría); excluye explícitamente `/api/`, cross-origin y no-GET. `manifest.webmanifest` con `display: standalone`. La app se sirve por HTTP, nunca por `file://` (los ES modules y el SW lo impedirían).

## 7. Relaciones y coherencia

- Las 15 vistas del README están enlazadas en `views/index.js`; no hay imports rotos ni endpoints inexistentes en las vistas auditadas.
- `db.mjs` crea columnas antiguas si faltan (`asegurarColumna`) y rellena `name_key`; no borra datos.
- Los settings por usuario viven en `prefs` (JSON por clave); las preferencias por defecto están en `server.mjs:130-148`.
- Las acciones sensibles del chat requieren aprobación en memoria; las de Telegram no (documentado en `PERMISOS.md:65`).
