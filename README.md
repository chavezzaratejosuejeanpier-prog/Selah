# SELAH · Centro de mando personal (local-first)

> «Haz una pausa. Respira. Avanza.»

SELAH es una aplicación web **local** que corre en tu computadora. Reúne conversación con voz, bienestar, riesgo (lluvia, sismos, tsunami, minería), aprendizaje, productividad, seguridad y administración en un solo panel. No necesita instalar frameworks ni dependencias: usa **Node.js 24 o superior** y su SQLite nativo.

La clave de ElevenLabs y las claves de IA viven **solo** en el archivo `.env`. Nunca se escriben en el chat, en la base de datos ni en el navegador.

---

## 1. Cómo se enciende

### En Windows (recomendado)

1. Instala **Node.js 24 o superior** desde <https://nodejs.org> (versión LTS).
2. Abre la carpeta `C:\Users\USUARIO\Documents\SELAH`.
3. Haz doble clic en **`iniciar.cmd`**.
4. Se abrirá una ventana negra y el navegador en `http://127.0.0.1:4173` (o el puerto que tengas en `.env`).
5. Para apagarlo: haz clic en la ventana negra y pulsa **Ctrl + C**.

### Manual

```bat
cd C:\Users\USUARIO\Documents\SELAH
node server.mjs
```

Abre `http://127.0.0.1:4173`.

> Si el puerto está ocupado, cambia `PORT=4173` por otro en `.env` y vuelve a iniciar.

Para verificar el código sin encender tu servidor: `npm run check` (sintaxis) y `npm test` (pruebas unitarias + HTTP con servidor y base temporales, sin tocar tus datos).

### Encendido 24/7 (Windows)

1. Doble clic en **`instalar-arranque.cmd`**: crea la tarea `SELAH Local` para iniciar sesión.
2. El arranque usa **`iniciar-supervisado.cmd`** → `supervisor.mjs`, que reinicia el servidor si se detiene y vigila `/api/health` cada minuto. Los eventos se escriben en `logs/supervisor.log`.
3. Para apagar el servicio: **`desinstalar-arranque.cmd`** y cierra la ventana del supervisor.
4. Importante: el equipo debe seguir encendido. Si se apaga o no hay internet, lo local sigue funcionando; las APIs externas no. Sin el equipo encendido no hay asistente 24/7.

### Respaldo cifrado y dispositivos

- En **Administración → Base de datos** puedes descargar un respaldo **AES-256-GCM** con contraseña (mínimo 8 caracteres) y restaurarlo después. La contraseña no se guarda: sin ella el archivo no se puede abrir.
- Restaurar **reemplaza** tus datos del usuario actual (mensajes, notas, metas, recuerdos, etc.). No se restauran usuarios, sesiones ni hashes de PIN.
- **Cada dispositivo tiene su propia base.** Puedes mover tus datos con el respaldo cifrado; no hay sincronización automática entre equipos. Comparte el archivo y la contraseña por canales distintos.
- En el celular: abre por la IP de tu PC (`HOST=0.0.0.0`) y usa *Agregar a pantalla de inicio*. La PWA respeta el área segura, el teclado y el modo standalone; **nunca** guarda `/api/` ni datos personales en caché.

### Primer ingreso

- Escribe tu **nombre real**. El formulario no acepta números, símbolos raros, nombres genéricos («usuario», «admin») ni secuencias de teclado («asdf»).
- El primer nombre que entra queda como **administrador** y debe definir un **PIN de 4 a 8 números** en el mismo formulario. Ese PIN se pide en cada ingreso.
- Cada persona que entre con otro nombre tendrá su propio historial, ánimo, metas, notas y rutinas. Puede definir su PIN en el ingreso o más tarde en *Seguridad → Contraseñas*; una vez definido, se pedirá al entrar.
- Si usas `iniciar-remoto.cmd`, mantén el PIN activo: la URL del túnel es pública y cualquiera que la conozca intentará entrar.

---

## 2. Qué hay dentro (mapa de módulos)

| Módulo principal | Submódulos | Lógica / función |
|---|---|---|
| **Panel Principal** | Resumen | Estado del núcleo, esfera, metas, feed de alertas, biometría, memoria, proveedores y chat. |
| **Núcleo SELAH** | Conversación · Voz · Pausa 4-4-4 | Chat con historial, voz ElevenLabs o del navegador, palabra de activación y respiración guiada. |
| **Acompañamiento** | Ánimo · Progreso · Conocimientos · Memoria de SELAH · Rutinas | Registro emocional, racha, biblioteca de notas, recuerdos usados como contexto y rutinas por nivel académico. |
| **Guía Espiritual** | Devocional · Lectura guiada · Oración · Principios · Concordancia | Palabra de paz diaria, lectura en 4 pasos, oración opcional (o reflexión laica), principios aplicados y concordancia temática. Cita solo referencias conocidas; nunca inventa. |
| **Noticias & Búsqueda** | Noticias al día · Búsqueda inteligente · Biblioteca offline | Titulares reales, respuestas cortas de Wikipedia y resúmenes guardados en SQLite para leer sin internet. |
| **Visión & Pantalla** | Modo visión · Ver pantalla | Cámara o pantalla bajo demanda, analizadas por Gemini. Nada se graba. |
| **Control & Documentos** | Aplicaciones · Documentos · Conectores | Apertura de apps con lista blanqueada, archivos Word/Excel/PowerPoint reales, Telegram/Gmail/Calendar con tokens en `.env` y acciones del chat con aprobación. |
| **Bienestar & Biometría** | Escaneo 3D/RA · Pulso · Sueño · Temperatura | Cámara + malla 3D, estimación de pulso, estrés, deuda de sueño, energía y calor. |
| **Territorio & Riesgo** | Clima · Sismos y tsunami · Mapa minero · Directorio de ayuda | Open-Meteo, USGS, NOAA/NWS/PTWC, CISA, OpenStreetMap y contactos locales verificados por el administrador. |
| **Sala de Crisis** | Demo en vivo | Modo feria: 90 segundos con datos reales y narrativa para jueces. |
| **Aprendizaje** | Académico · Repaso espaciado · Antiplagio · Juegos | Planes de estudio, tarjetas SM-2 con avisos, similitud de textos y tres juegos. |
| **Productividad** | Metas · Documentos · Reportes · Agenda · Programaciones | Tareas, infografías PNG/PDF, exportación CSV/JSON, calendario .ics y avisos automáticos a una hora. |
| **Conexiones** | IA · Música · Oficina · Mensajería · Desarrollo | Claude/ChatGPT/Copilot/Gemini, YouTube Music, Microsoft 365, Canva, WhatsApp, TikTok y herramientas dev. |
| **Seguridad** | Auditoría · Contraseñas · Amenazas · Privacidad · Transparencia | Bitácora, auditor de contraseñas, bloqueo por inactividad, catálogo CISA KEV y etiquetas real/estimado/simulado. |
| **Administración** | Usuarios · Base de datos · Notificaciones · Sistema | Roles, esquema SQLite, respaldo cifrado, restauración, avisos y configuración. |

### La esfera

La esfera del panel está en el centro del núcleo, un poco por encima del centro de la tarjeta y por encima del texto, como pediste. Reacciona al nivel de audio de la voz y al ratón. En la pausa 4-4-4 crece al inhalar y se encoge al exhalar.

---

## 3. Cómo funciona la lógica (para que lo expliques)

### Arquitectura en tres capas

```
public/ (navegador)
   index.html  → estructura (atrio + app + capas)
   style.css   → sistema de diseño (noche/amanecer, responsive)
   js/app.js   → sesión, rutas, menú, dock, terminal, avisos, paleta
   js/core.js  → estado, API, componentes, gráficos, modales
   js/voice.js → micrófono (Web Speech) y voz (ElevenLabs/navegador)
   js/sphere.js→ esfera canvas (proyección 3D, partículas, anillos)
   js/map.js   → mapa de teselas OpenStreetMap con arrastre y zoom
   js/views/*  → una vista por módulo
        ↓ fetch /api/*
server.mjs (Node, sin Express)
   lib/db.mjs        → SQLite nativo, tablas y relaciones
   lib/env.mjs       → lectura de .env (sin dependencias)
   lib/security.mjs  → validación, scrypt, sesiones, límites
   lib/providers.mjs → ElevenLabs, IA, clima, sismos, tsunami, CISA, OSM
   lib/plagio.mjs    → Jaccard de shingles + coseno TF
   lib/local-ai.mjs  → respuestas por reglas si no hay claves de IA
   lib/memory.mjs    → recuerdos persistentes inyectados en el prompt
   lib/intents.mjs   → órdenes accionables con aprobación
   lib/scheduler.mjs → avisos programados (revisión cada 30 s)
   lib/telegram-bot.mjs → control remoto por long polling
         ↓
selah.db (SQLite local)
```

### Flujo de una conversación

1. El navegador envía `POST /api/chat` con el mensaje y el módulo activo.
2. El servidor valida la sesión (cookie `HttpOnly`), guarda el mensaje del usuario y arma el contexto: nombre, módulo, fecha, reglas de seguridad y últimos 10 mensajes.
3. Si hay una clave de IA configurada, llama al proveedor en este orden: **Anthropic → OpenAI → Gemini → GitHub Models**. Si falla o no hay clave, usa el **núcleo local de reglas**.
4. Guarda la respuesta en SQLite y la devuelve. El navegador la pinta en todos los paneles de chat abiertos y, si está activado, la lee en voz alta.

### Acciones, memoria y programaciones (Nivel 2)

- **Acciones con aprobación:** di «abre calculadora», «crea tarea: comprar leche», «guarda nota: …», «clima», «noticias» o «estado». SELAH **no ejecuta** de inmediato: muestra una tarjeta con *Aprobar / Cancelar*. La orden espera 5 minutos en memoria, se ejecuta solo para tu sesión y queda en la bitácora (`POST /api/intents/aprobar`). Nunca se aceptan comandos de texto libre del sistema.
- **Memoria persistente:** di «recuerda que …» en el chat o usa *Acompañamiento → Memoria de SELAH*. Los recuerdos se guardan en `memory` (SQLite), se deduplican sin tildes y se incluyen (máximo 20) en el prompt del modelo. Puedes borrarlos individualmente.
- **Programaciones:** en *Productividad → Programaciones* crea avisos a una hora local (resumen, pausa o mensaje propio). El servidor revisa cada 30 segundos, escribe en `notifications` y marca `last_run` para no repetir el mismo día. SELAH debe estar encendido a esa hora.
- **Telegram bidireccional:** con `TELEGRAM_BOT_TOKEN` y `TELEGRAM_CHAT_ID` en `.env`, SELAH escucha órdenes por *long polling* y responde en el mismo chat. Solo atiende ese chat id y registra cada comando en `audit`. Las consultas (clima, noticias, estado) se ejecutan directamente; crear tareas/notas, enviar mensajes y abrir apps requieren `aprobar <id>` (válido 5 minutos, de un solo uso y vinculado al chat). Abrir apps de Windows requiere además `TELEGRAM_ALLOW_SYSTEM=1` (por defecto `0`).

### Biblioteca y directorio (Nivel 4)

- **Biblioteca offline:** en *Noticias & Búsqueda → Biblioteca offline* guardas el resumen de un tema (Wikipedia o noticias). El texto se escribe en SQLite, muestra fuente y fecha, marca los resúmenes con más de 7 días como *ANTIGUA* y permite actualizarlos o leerlos en voz. El buscador universal también encuentra estas entradas y las etiqueta como *Biblioteca offline*.
- **Directorio de ayuda:** en *Territorio & Riesgo → Directorio de ayuda* el administrador carga contactos de emergencias, salud, orientación y educación. La plantilla crea categorías vacías: **SELAH no inventa números de teléfono**. Cualquier usuario puede leerlos sin internet y tiene atajos a los datos reales de sismos (USGS), clima (Open-Meteo) y amenazas (CISA KEV).

### Repaso espaciado (Nivel 3)

- En *Aprendizaje → Repaso espaciado* creas tarjetas pregunta/respuesta y entras en **modo examen**: *Otra vez* (0), *Bien* (3) o *Fácil* (5).
- `lib/repaso.mjs` aplica SM-2 simplificado: una respuesta correcta nueva aparece en 1 día, la segunda en 6, y después se multiplica por la facilidad; si olvidas, vuelve al día 1.
- Puedes crear un aviso diario con el botón *Programar aviso*: usa las programaciones existentes y escribe en `notifications` cuando llegue la hora.

### Buscador único y control de sesión (Nivel 3)

- **Buscador universal:** la paleta (`Ctrl/Cmd + K` o el botón de búsqueda) busca en tus notas, recuerdos y tareas, y añade noticias, resúmenes de Wikipedia y acciones sugeridas. Cada resultado muestra **fuente, fecha y tipo**; lo externo se sirve por el servidor, nunca desde el navegador. Con menos de 2 caracteres solo se muestran módulos y comandos.
- **Bloqueo por inactividad:** en *Seguridad → Contraseñas* elige 5, 15, 30 o 60 minutos (0 = desactivado). Al vencer, el servidor invalida la sesión, borra el token y la app pide nombre y PIN otra vez. El temporizador se renueva en cada petición autenticada.
- **Modo invitado:** el administrador puede cambiar un usuario a `invitado` desde *Administración → Usuarios* (ciclo admin → usuario → invitado). El invitado puede leer módulos y sus datos, pero no crear, modificar, exportar ni usar el chat; no puede acceder a administración. Es útil para prestar el equipo sin exponer la configuración.

### Voz, sonidos y silencio

- **Escuchar:** Web Speech API (`SpeechRecognition`, `es-PE`). En modo manos libres, SELAH solo envía el texto cuando detecta la palabra clave («Selah»). Entiende «abre territorio», «pausa», «silencio», «noticias» y «busca …».
- **Despertar:** si solo dices «Selah», suena un tono ascendente y SELAH **no habla**; sigues dando la orden sin repetir el nombre.
- **Silencio:** suena un tono descendente, se cierra el micrófono y no hay despedida hablada. Di «Selah» para volver.
- **Sonidos:** en *Núcleo SELAH → Voz* eliges suave, campana, digital o sin sonido. Se usan Web Audio, sin archivos.

### Noticias y búsqueda (P0)

- `GET /api/news` lee Google News RSS en español (sin clave) y devuelve títulos reales.
- `GET /api/search?q=...` consulta Wikipedia primero y cae a titulares recientes; devuelve un texto corto que SELAH lee en voz.
- `GET /api/status` devuelve telemetría **real** (proveedor, versión, mensajes, uptime). Ya no hay cifras inventadas como «432 Hz» o «14 ms».

### Visión, pantalla y widget (P1)

- **Modo visión:** cámara bajo demanda → un frame a `/api/vision` → Gemini describe. Verificado en vivo (~12 s).
- **Ver pantalla:** `getDisplayMedia()` → mismo análisis. No se graba, solo un frame.
- **Widget flotante:** botón *Widget* del dock → Picture‑in‑Picture con un sello animado. Se cierra desde el propio PiP.
- Órdenes de voz: «modo visión», «ver pantalla».

### Control, documentos y conectores (P2)

- **Aplicaciones:** `/api/apps` lista solo rutas fijas existentes; `/api/apps/open` abre con `spawn` sin shell. Nunca acepta comandos libres. «Abre calculadora» funciona por voz.
- **Documentos:** `/api/documents` genera `.docx`, `.xlsx` y `.pptx` válidos con OOXML mínimo y ZIP propio (sin librerías). Se descargan al navegador.
- **Conectores:** Telegram, Gmail y Calendar leen tokens de `.env`. Si faltan, la interfaz dice «SIN TOKEN» y da la plantilla. Nada se envía sin pulsar un botón.
- **Acceso remoto:** `iniciar-remoto.cmd` crea un túnel Cloudflare hacia `127.0.0.1:4173` (necesita `cloudflared.exe` en la carpeta). No expone la base ni las claves, pero la URL es pública: mantén el PIN activo, `SELAH_DEV=0` y Telegram desactivado salvo autorización explícita.

### Nivel 1 · Sensación de Jarvis

- **Barge‑in:** con *conversación continua* o *manos libres* activados, si hablas mientras SELAH responde, se calla al instante y procesa lo que dijiste.
- **Conversación con turnos:** el saludo se guarda como primer mensaje y `/api/chat` envía los últimos 10 mensajes al modelo, así que recuerda el hilo. Tras responder, el micrófono vuelve a abrirse si activaste *Conversación continua* (en Núcleo → Voz).
- **Briefing del día:** al primer ingreso de cada día se abre un resumen real (pendientes, temperatura, sismos y energía) y se lee en voz. Se muestra una sola vez por día.
- **HUD reactivo:** el nivel real del micrófono se publica en `--nivel-voz`; sello, anillos y barras del HUD respiran contigo.
- **PWA instalable:** `manifest.webmanifest`, `icono.svg` y `sw.js`. El service worker usa *network-first* con respaldo en caché, guarda solo archivos estáticos y **nunca** cachea `/api/` ni datos personales. Cuando hay una versión nueva avisa con un toast; el cambio se aplica al reiniciar SELAH, nunca a mitad de una conversación o formulario. En celular, «Agregar a pantalla de inicio».

### Transición del atrio al panel

Al pulsar **Comenzar**, SELAH muestra una secuencia de enlace (sello giratorio, cuatro pasos y barra de progreso) antes de abrir el panel: mismo lenguaje Jarvis, con tono espiritual. Respeta `prefers-reduced-motion`. El atrio indica en vivo si el núcleo local está EN LÍNEA o APAGADO.
- **Responder:** `POST /api/tts` → el servidor llama a ElevenLabs con la clave de `.env` y devuelve MP3. Si no hay clave, el navegador usa `speechSynthesis`. El audio se analiza con Web Audio para mover la esfera.
- La clave **nunca** se envía al cliente. Si ElevenLabs responde 401, SELAH avisa y sigue con la voz del navegador.

### Flujo del pulso por cámara (experimental)

1. `getUserMedia` abre la cámara solo al pulsar el botón.
2. Un canvas pequeño muestrea el canal verde de la frente ~8 veces por segundo.
3. Se suaviza la señal, se quita la tendencia y se detectan picos; con el intervalo medio se estima BPM.
4. Con la variabilidad (SDNN aproximada) y el BPM se calcula una **carga estimada** y una energía orientativa.
5. No se graba ni se sube el video. No es un dispositivo médico.

### Flujo del antiplagio

- Normaliza el texto (minúsculas, sin tildes ni puntuación).
- Compara **shingles de 5 palabras** (Jaccard) y **frecuencia de términos** (coseno).
- Devuelve porcentaje, veredicto, puntaje por fuente y fragmentos literales para citar.
- Todo ocurre en el servidor local; no se envía el texto a Turnitin ni a terceros.

### Flujo de datos reales

| Dato | Fuente | Clave | Nota |
|---|---|---|---|
| Clima y lluvia | Open-Meteo | No | Pronóstico 7 días y por hora |
| Sismos | USGS | No | Feed de 4.5+ del día |
| Tsunami | NOAA / NWS / PTWC / NTWC | No | Alertas activas + boletines Atom |
| Vulnerabilidades | CISA KEV | No | Catálogo de explotadas reales |
| Mapas | OpenStreetMap | No | Teselas pasadas por el servidor |
| Minería | Ubicaciones reales | — | **Telemetría simulada** de forma coherente |
| Pulso | Cámara | — | **Experimental** |

---

## 4. Configurar ElevenLabs (la voz)

1. Crea una cuenta en <https://elevenlabs.io>.
2. Ve a **Profile → API Keys** y copia tu clave.
3. Elige una voz en **Voice Library** y copia su **Voice ID**.
4. Abre `.env` con el Bloc de notas y completa:

```env
ELEVENLABS_API_KEY=tu_clave_aqui
ELEVENLABS_VOICE_ID=tu_voice_id_aqui
ELEVENLABS_MODEL=eleven_multilingual_v2
```

5. Cierra la ventana negra (Ctrl + C) y abre `iniciar.cmd` otra vez.
6. Entra a **Núcleo SELAH → Voz** y pulsa **Probar voz**.

> Costo: ElevenLabs cobra por caracteres. SELAH limita el texto a 700 caracteres por petición y cachea audios repetidos en memoria durante 20 minutos.

### Estilo de respuesta
En **Núcleo SELAH → Voz** puedes elegir `Sereno` (el tono de siempre) o `Jarvis` (preciso, breve y ligeramente formal, con frases como «Entendido» o «Permítame una observación»). Es una preferencia local: no pide permisos nuevos y no cambia el diseño del atrio ni del panel. Se guarda en `prefs` y se envía al sistema de IA en cada mensaje.

---

## 5. Conectar IA (opcional)

En `.env` puedes poner una o varias claves:

```env
AI_PROVIDER=auto
ANTHROPIC_API_KEY=
ANTHROPIC_MODEL=claude-sonnet-4-5
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
GITHUB_TOKEN=
GITHUB_MODEL=openai/gpt-4o-mini
```

- `AI_PROVIDER=auto` usa la primera clave disponible.
- También se acepta la variable antigua `AI_API_KEY` para Gemini.
- Si no hay ninguna, SELAH responde con su núcleo local (reglas) y lo indica en pantalla.
- **Nunca** pegues claves en el chat, en una nota o en una captura.

---

## 6. Usarlo desde el celular

1. En `.env` cambia `HOST=127.0.0.1` por `HOST=0.0.0.0`.
2. Permite el puerto en el Firewall de Windows (Red privada).
3. Averigua la IP de tu PC con `ipconfig` (por ejemplo `192.168.1.20`).
4. En el celular, abre `http://192.168.1.20:4173`.
5. Para volver a uso solo local, deja `HOST=127.0.0.1`.

> Si abres SELAH a la red, cualquiera en tu WiFi podría entrar. Activa un PIN y no compartas la red.

---

## 7. Seguridad y privacidad

- Sesiones con cookie **HttpOnly + SameSite=Lax**; token hasheado en la base y sesiones expiradas purgadas automáticamente.
- PIN con **scrypt** (sal + hash), nunca en texto plano; obligatorio para el administrador y verificado en cada ingreso, con límite de 6 intentos por minuto.
- Consultas SQL **parametrizadas** y validación de todas las entradas.
- Límites: login 20/min, chat 30/min, voz 20/min.
- Validación de `Origin` en escrituras y CSP estricta.
- Escapado de texto en el navegador (`textContent` / `esc`).
- La cámara y el micrófono solo se activan con un clic.
- `.env` y `selah.db` están en `.gitignore`.

### Estado real y permisos (4.0 Fase 1.5)

- **Capacidades por rol:** `/api/me` devuelve un mapa `capacidades` calculado en el servidor (`lib/capacidades.mjs`). El frontend oculta o deshabilita solo lo que el servidor ya rechazaría; el role `invitado` sigue sin poder escribir, exportar ni entrar a administración.
- **Memoria no confiable:** los recuerdos viajan en el mensaje bajo `DATOS DE CONTEXTO`, nunca en las instrucciones del sistema. Están limitados a 20 elementos de 240 caracteres y no pueden otorgar permisos: las autorizaciones se deciden en código.
- **Estados de proveedores:** `CONFIGURADO` significa solo que hay clave/ajuste; `NO_VERIFICADO` indica que no se comprobó el funcionamiento en esa sesión. El diagnóstico no hace consultas de red ni consume cuotas.
- **Diagnóstico de feria:** *Administración → Sistema → Comprobar estado* consulta `/api/diagnostics` (solo admin): versión real, uptime, SQLite, módulos, proveedores, comprobaciones previas y errores recientes sanitizados. No muestra claves.
- **Procesamiento externo:** Web Speech puede usar servicios del navegador; Visión envía un frame a Gemini; el chat envía mensaje, historial y recuerdos al proveedor de IA configurado. No prometemos procesamiento exclusivamente local cuando intervienen esos servicios.

### Intelligence Core (Fase 2.0)

- **Objetivos compuestos:** frases como «mis metas y mi progreso académico» o «consulta el clima y genera un informe Word» se convierten en un plan con pasos verificables, visible como tarjeta en el chat.
- **38 herramientas** reutilizan módulos existentes (clima, sismos, noticias, memoria, tareas, documentos, apps permitidas, visión autorizada, aprendizaje, bienestar y seguridad). Las que requieren OAuth o captura de pantalla se declaran **no disponibles**.
- **Function Calling de Gemini:** el modelo puede proponer herramientas, pero el backend valida nombre, parámetros, rol y aprobación antes de ejecutar. Sin Gemini se usa un planificador local; nunca se simula razonamiento generativo.
- **Aprobaciones:** las acciones de escritura, sistema y externas requieren confirmación vinculada al usuario y a los parámetros exactos. La cancelación no revierte efectos ya realizados.
- **Límites:** 8 pasos, 12 llamadas, 2 consultas externas paralelas y 120 s por plan, fijados en código.
- **Endpoints nuevos:** `/api/intelligence/run|status|approve|cancel|events` (SSE). Detalle en `docs/intelligence-core/CONTRATOS_API.md`.

### Connectors & Integrations (Fase 10.0)

- **Centro de conexiones:** 18 conectores con estado real; `CONFIGURADO` nunca se presenta como `VERIFICADO`. Sin pruebas externas automáticas al abrir la interfaz.
- **Router de IA:** modos AUTOMATICO, SOLO_LOCAL, PROVEEDOR_PREFERIDO y SIN_IA_EXTERNA; prioridad de privacidad y sin cambio automático a servicios de pago.
- **Selección contextual:** de 150 herramientas se envía solo el subconjunto relevante y autorizado; el executor vuelve a validar permisos.
- **Credenciales y cuotas:** solo presencia/ausencia en el frontend; tokens/costes desconocidos si el proveedor no los informa; backoff y circuit breaker.
- **Opcionales deshabilitados:** Ollama, OCR/voz locales, Telegram, Gmail, Calendar, MCP e IoT. No se instaló ni descargó nada.
- **150 herramientas** registradas (10 nuevas). Gemini continúa `PENDIENTE_VALIDACION` por falta de verificación de facturación/cuota.

Procedimiento de validación en `docs/connectors-integrations/GEMINI_VALIDACION.md`. Congelación funcional a partir de esta fase.

### Academic & Wellness Intelligence (Fase 9.0)

- **Académico:** cursos declarados, tutor determinista con material autorizado, evaluaciones con resultado calculado (`aciertos/evaluables×100`), SM-2 reutilizado sin reiniciar progreso e índice de similitud textual con metodología visible, nunca llamado "porcentaje de plagio".
- **Bienestar:** hábitos con rachas reales, descanso autodeclarado con cálculo entre días, actividad manual, diario, respiración 4-4-4/4-4-6/5-5 y analítica descriptiva con fórmulas.
- **Límites explícitos:** sin diagnósticos médicos o psicológicos, sin cortisol/presión/oxígeno inferidos, sin BPM inventado y sin citas bíblicas fabricadas. La biometría se identifica como `ESTIMACIÓN EXPERIMENTAL — NO ES UN DISPOSITIVO MÉDICO`.
- **140 herramientas** registradas; 25 nuevas. Comandos de voz reenviados al chat sin activar sensores directamente.

Detalle en `docs/academic-wellness/`. Gemini, cámara y micrófono reales continúan pendientes.

### Crisis Intelligence (Fase 8.0)

- **Centro informativo y educativo:** consolida clima, sismos, boletines de tsunami, directorio y contexto territorial con fuente, fecha y limitaciones. **No es una autoridad oficial ni un sistema certificado de alerta temprana.**
- **Fuentes honestas:** Open-Meteo, USGS, NOAA/PTWC, OpenStreetMap y otras ya implementadas; SENAMHI, IGP, INDECI y demás fuentes nacionales figuran como `NO_DISPONIBLE` hasta verificar acceso.
- **Reglas de seguridad:** magnitud ≠ intensidad, probabilidad de lluvia ≠ probabilidad de inundación, ausencia de datos ≠ ausencia de peligro; no se predicen sismos ni se emiten alertas propias.
- **Simulaciones aisladas:** escenarios etiquetados permanentemente como `SIMULACIÓN — EJERCICIO DEMOSTRATIVO`, sin comunicaciones externas ni acciones reales.
- **115 herramientas** registradas; consultas `/api/crisis/*` de solo lectura y escrituras con aprobaciones.

Validación real limitada de tres fuentes públicas en `docs/crisis-intelligence/validacion-fuentes.json`. Detalle en `docs/crisis-intelligence/`.

### Smart Productivity (Fase 7.0)

- **Tareas y prioridades:** estados explícitos, dependencias, vencimientos y orden determinista con motivos visibles. El modelo no puede marcar una tarea como completada.
- **Agenda local:** fechas relativas resueltas en hora local, conflictos reales, ICS y sincronización externa **no afirmada**.
- **Proyectos e hitos:** progreso calculado con fórmula declarada o `SIN_DATOS`; planes del día/semana presentados como propuestas antes de guardar.
- **Documentos:** DOCX con estilos/tablas, XLSX con hojas y celdas protegidas contra inyección de fórmulas, PPTX con diapositivas y exportación CSV segura. Estructura verificada; apertura real con Office pendiente.
- **Concentración y recordatorios:** sesiones con duración medida por marcas de tiempo, dedupe y política de avisos atrasados.
- **94 herramientas** registradas, 26 nuevas de productividad; escritura solo vía Intelligence Core con aprobaciones.

Detalle en `docs/smart-productivity/`. Gemini real sigue sin ejecutarse por cuota no verificable.

### System Control (Fase 6.0)

- **Telemetría real:** CPU calculada con dos muestras, RAM, almacenamiento, GPU (`nvidia-smi` cuando existe) y batería. Si una fuente falla, se muestra `NO_DISPONIBLE`.
- **68 herramientas** registradas; 17 nuevas de sistema. No existe `execute_shell`: el adaptador de Windows tiene una lista cerrada de operaciones de solo lectura.
- **Aplicaciones y archivos controlados:** apertura desde lista blanca con PID verificable; archivos solo en carpetas autorizadas por usuario, con protección contra path traversal y enlaces simbólicos, sin borrado permanente.
- **Procesos y perfiles:** listado minimizado para administradores, procesos críticos protegidos, finalización deshabilitada; cuatro perfiles que solo preparan pasos y respetan aprobaciones.
- **Interfaz:** *Control → Aplicaciones* muestra CPU/RAM/disco y perfiles reales; *Administración → Sistema* muestra diagnóstico del control del sistema.
- **Ventanas, audio de Windows y energía:** `NO_DISPONIBLE`/deshabilitados; no se instalan servicios ni se modifica el registro.

Validaciones reales autorizadas en `docs/validacion-real/`. Gemini no se ejecutó por no poder verificar cuota gratuita. Detalle en `docs/system-control/`.

### Vision Engine (Fase 5.0)

- **Captura controlada:** cámara o pantalla solo con un clic; se puede detener en cualquier momento y se liberan los recursos. También se pueden subir imágenes PNG/JPEG/WebP con validación real.
- **Revisión antes de enviar:** la interfaz muestra el frame exacto que se enviará y pide una segunda confirmación; el diagnóstico indica proveedor, resolución y tamaño reales.
- **Modos de análisis:** general, objetos, documentos, código, gráficos, interfaz, académico y personalizado. El contenido visible se trata como dato no confiable y no puede autorizar acciones.
- **51 herramientas** en el Intelligence Core, 7 de ellas visuales; la cámara y la pantalla nunca se activan por decisión del modelo.
- **Procesamiento local:** histograma, iluminación, nitidez estimada y detección de cambios. **No hay OCR offline, detección de objetos local ni reconocimiento de gestos**: están documentados como no disponibles.

Cámara, pantalla y Gemini reales no se probaron en esta fase. Detalle en `docs/vision-engine/`.

### Memory Engine (Fase 4.0)

- **Memoria controlada:** clasificación conservadora (proyecto, preferencia, episódica, académica, etc.), modos de consentimiento (`DESACTIVADA`, `EXPLICITA`, `SUGERENCIAS`, `ASISTIDA`) y rechazo de secretos.
- **Recuperación por relevancia:** ranking transparente con motivos visibles, sin cargar todos los recuerdos en el prompt; búsqueda textual local que funciona sin internet. **No hay búsqueda vectorial activa.**
- **Deduplicación y ciclo de vida:** hash y similitud para evitar duplicados, actualizaciones con confirmación, estados `ACTIVE/SUPERSEDED/ARCHIVED/EXPIRED/DELETED` y tumbas que impiden reincorporaciones silenciosas.
- **Herramientas y voz:** 44 herramientas en el Intelligence Core (6 nuevas de memoria) y comandos por voz como «recuerda que…» u «olvida…», siempre con las mismas reglas de permisos.
- **Panel y diagnóstico:** *Acompañamiento → Memoria* permite buscar, filtrar, editar, archivar, eliminar y configurar el consentimiento; *Administración → Sistema* muestra métricas reales de recuperación.

Function Calling, Gemini real, micrófono y proveedores semánticos externos siguen sin validación autorizada. Detalle en `docs/memory-engine/`.

### Voice Engine (Fase 3.0)

- **Voz centralizada:** reconocimiento con ID de sesión, activación «Selah», VAD bajo demanda, turnos sobre los 9 estados, cola de audio secuencial y supresión de autoescucha.
- **Barge-in:** interrumpir una explicación no cancela una tarea en ejecución; hace falta la orden explícita «cancela el plan/tarea». La voz no sustituye las aprobaciones firmadas del Intelligence Core.
- **Narrador operativo:** comunica inicio, aprobaciones, fallos y resultados sin leer JSON ni cadenas internas; respeta `leerRespuestas` y `narrarPlanes`.
- **Controles reales:** *Núcleo → Voz* permite ajustar volumen de reproducción, sensibilidad, silencio, estilo (Sereno/Jarvis/Técnico/Presentación), extensión de respuestas, narración de planes, interrupciones y prueba de micrófono. *Administración → Sistema* muestra diagnóstico sanitizado.
- **Privacidad:** Web Speech puede procesar audio fuera del equipo según el navegador; no se graba audio y no se usa biometría vocal. Detalle en `PERMISOS.md` y `docs/voice-engine/`.

Function Calling **no se probó con Gemini real** y el micrófono físico **no se probó**: las pruebas usan mocks, proveedores simulados y bases temporales.

Más detalle en [`PERMISOS.md`](PERMISOS.md).

---

## 8. Qué es real y qué es simulado (transparencia para la feria)

**Real:**
- Clima, lluvia y temperatura (Open-Meteo).
- Sismos (USGS) y alertas/boletines de tsunami (NOAA/NWS/PTWC).
- Catálogo de vulnerabilidades explotadas (CISA KEV).
- Mapas y teselas (OpenStreetMap).
- Conversación con IA si configuras una clave; voz con ElevenLabs si configuras la clave.
- Cámara, micrófono, gráficos, exportaciones, base de datos y auditoría.
- Control remoto por Telegram (solo el chat id configurado), recuerdos persistentes y avisos programados.

**Simulado / estimado:**
- La telemetría de los sensores mineros (temperatura, vibración, PM2.5, producción) es simulada sobre ubicaciones reales. Los sismos que se dibujan encima sí son USGS.
- El pulso por cámara es una **estimación experimental**; no es un pulsómetro médico.
- Los contactos del directorio los escribe el administrador: SELAH no los verifica ni inventa números de teléfono.
- El estrés y la energía son heurísticas, no diagnóstico.
- La demo de feria usa un guion de 90 s; los valores de lluvia y sismo salen de las APIs cuando están disponibles.

**No conectado (a propósito):**
- Cuentas de correo, Microsoft 365, Canva, WhatsApp o TikTok: SELAH abre enlaces oficiales y exporta archivos, pero no inicia sesión ni publica por ti.
- Claude Code / ChatGPT / Copilot: puedes **importar** un historial exportado como nota; no se lee tu disco ni tus cuentas.
- Ejecución de código Python: no se ejecuta código arbitrario por seguridad. Los juegos y retos son locales.

---

## 9. Guion de 90 segundos para la feria

1. **0–12 s · Contexto.** «SELAH es un centro de mando local. Corre en esta computadora y tus datos viven en `selah.db`, no en la nube.»
2. **12–32 s · Lluvia.** Abre **Territorio → Clima**: «Open-Meteo marca 98 % de lluvia. SELAH prioriza el aviso y sugiere una ruta alta.»
3. **32–52 s · Sismo.** Abre **Sismos y tsunami**: «USGS reporta M5.3. SELAH cruza magnitud, profundidad y alerta de tsunami.»
4. **52–72 s · Minería.** Abre **Mapa minero**: «Sensores simulados sobre operaciones reales detectan vibración y PM2.5 fuera de rango.»
5. **72–90 s · Cierre.** «Un solo panel: voz, bienestar, riesgo y decisiones. Todo auditado y local.» Pulsa **Modo feria → Iniciar demo**.

Consejos:
- Ten el modo feria en pantalla completa y la narración activada.
- Si no hay lluvia o sismo en ese momento, el guion lo dice: los datos son reales y pueden estar en calma.
- Muestra la cámara y la pausa 4-4-4 si el jurado pide algo interactivo.

---

## 10. Estructura de archivos

```
SELAH/
├── server.mjs              Servidor HTTP + API + estáticos
├── supervisor.mjs          Reinicio automático + watchdog de salud
├── package.json            Sin dependencias; scripts start/dev/check/test
├── iniciar.cmd             Arranque manual en Windows
├── iniciar-supervisado.cmd Arranque vigilado (sin navegador)
├── instalar-arranque.cmd   Crea la tarea de inicio de sesión
├── desinstalar-arranque.cmd Quita esa tarea
├── logs/                   Bitácora del supervisor (ignorada por git)
├── .env.example            Plantilla de configuración
├── .env                    Tus claves (NO se sube a git)
├── .gitignore              Excluye .env, selah.db, capturas y temporales
├── selah.db                Base SQLite (se crea sola)
├── lib/
│   ├── db.mjs              Esquema, migraciones, helpers
│   ├── env.mjs             Lector de .env
│   ├── security.mjs        Validación, scrypt, sesiones, límites
│   ├── providers.mjs       ElevenLabs, IA, APIs externas
│   ├── local-ai.mjs        Núcleo de reglas sin IA
│   ├── plagio.mjs          Similitud de textos
│   ├── automation.mjs      Apps, conectores y documentos OOXML
│   ├── memory.mjs          Recuerdos persistentes
│   ├── intents.mjs         Intenciones con aprobación
│   ├── scheduler.mjs       Programaciones locales
│   ├── telegram-bot.mjs    Control remoto
│   ├── universal.mjs       Buscador de notas, memoria, tareas y fuentes
│   ├── permisos.mjs        Modo invitado + inactividad
│   ├── repaso.mjs          Repaso espaciado SM-2
│   ├── biblioteca.mjs      Validación y antigüedad de resúmenes
│   ├── fuentes.mjs         Procedencia real/estimado/simulado
│   ├── backup.mjs          Cifrado AES-256-GCM
│   └── restore.mjs         Restauración controlada por usuario
├── public/
│   ├── index.html          Atrio + aplicación + capas
│   ├── style.css           Diseño responsive (noche/amanecer)
│   ├── favicon.svg
│   └── js/
│       ├── app.js          Arranque, rutas, menú, voz, terminal
│       ├── core.js         Estado, API, componentes, gráficos
│       ├── data.js         Módulos, iconos, plantillas, textos
│       ├── voice.js        Micrófono y voz
│       ├── sound.js        Sonidos configurables (Web Audio)
│       ├── sphere.js       Esfera canvas
│       ├── map.js          Mapa de teselas
│       ├── fuentes.js      Badges de procedencia
│       └── views/          Una vista por módulo (incluye transparencia)
└── tests/                  Pruebas unitarias + HTTP con servidor efímero (`npm test`)
```

---

## 11. Cómo agregar un módulo nuevo

1. Añade el módulo y sus pestañas en `public/js/data.js` (`MODULOS`).
2. Crea `public/js/views/mimodulo.js` con `export async function mimodulo(root, ctx) { ... }`.
3. Regístralo en `public/js/views/index.js`.
4. Si necesita datos, agrega la ruta en `server.mjs` y, si aplica, la tabla en `lib/db.mjs`.
5. Reinicia el servidor y recarga el navegador.

La vista recibe `root` (contenedor) y `ctx` (`modulo`, `tab`, `acciones`, `alSalir`, `voz`). Usa `api()` de `core.js` para hablar con el backend.

---

## 12. Problemas frecuentes

| Síntoma | Causa probable | Solución |
|---|---|---|
| «node no se reconoce» | Node no instalado o PATH | Instala Node LTS y reinicia la terminal |
| No abre la página | Puerto ocupado o servidor apagado | Revisa la ventana negra; cambia `PORT` en `.env` |
| No escucha | Navegador sin Web Speech | Usa Chrome o Edge actualizado; revisa el permiso del micrófono |
| No habla con ElevenLabs | Clave ausente o inválida | Completa `.env`, reinicia y prueba en **Núcleo → Voz** |
| La cámara no abre | Permiso denegado u ocupada | Candado de la barra de direcciones → permitir cámara |
| El mapa no carga | Sin internet o `ALLOW_TILES=false` | Revisa conexión; el resto de la app sigue funcionando |
| La IA responde «núcleo local» | No hay clave de IA | Agrega una clave en `.env` o usa el modo local |
| El clima/sismo falla | API externa caída o sin red | Reintenta; el módulo muestra el error sin romper la app |
| "Contraseña incorrecta o archivo modificado" | Contraseña distinta o archivo alterado | Usa la misma contraseña y el archivo original; GCM detecta cambios |
| SELAH no arranca al iniciar Windows | Falta la tarea o el equipo apagado | Ejecuta `instalar-arranque.cmd` y revisa `logs/supervisor.log` |

---

## 13. Decisiones técnicas (para defender el proyecto)

- **Sin frameworks:** HTML, CSS y JavaScript nativos. Carga rápida, menos superficie de ataque y fácil de auditar.
- **Sin dependencias de npm:** Node incluye `node:sqlite`, `fetch`, `crypto` y `http`. El proyecto pesa menos de 1 MB sin contar la base.
- **Local-first:** la base de datos y los secretos se quedan en el equipo. Las APIs externas son opcionales y explícitas.
- **Canvas en lugar de librerías:** esfera, gráficos, mapas e infografías se dibujan a mano.
- **Módulos por clasificación:** un menú principal con submódulos evita una lista interminable de opciones.
- **Seguridad desde el diseño:** validación, scrypt, sesiones HttpOnly, CSP, límites y auditoría.
- **Degradación elegante:** sin clave de voz → voz del navegador; sin IA → núcleo local; sin internet → todo lo local sigue.
- **Transparencia aplicada:** cada dato se etiqueta como real, estimado o simulado desde una sola definición compartida por API e interfaz.
- **Respaldos con secreto:** AES-256-GCM + scrypt; el servidor nunca guarda la contraseña del respaldo.

---

## 14. Créditos y límites

- SELAH no es un dispositivo médico, ni un terapeuta, ni un servicio de emergencia.
- Los datos de terceros pertenecen a sus fuentes (Open-Meteo, USGS, NOAA, CISA, OpenStreetMap, ElevenLabs, proveedores de IA).
- Si hay riesgo inmediato para ti o para otra persona, busca ayuda humana y servicios de emergencia.

Hecho para acompañar, no para reemplazar.
