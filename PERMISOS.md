# PERMISOS · SELAH

Este documento responde a tu pedido: **«antes de conectar algo, dime qué permiso necesita»**.

SELAH funciona en tu computadora. No pide permisos de administrador, no instala servicios y no envía tu base de datos a ningún lado. El inicio automático es **opcional** y solo existe si ejecutas `instalar-arranque.cmd` (sección 1). Lo que sigue es exactamente lo que puede usar y cuándo.

---

## 1. Permisos del sistema (Windows)

| Permiso | ¿Para qué? | ¿Cuándo se pide? | ¿Se puede evitar? |
|---|---|---|---|
| **Carpeta `Documents\SELAH`** | Leer y escribir `selah.db`, `.env`, `public/` y los archivos del proyecto. | Al instalar/actualizar. | Sí: usa otra carpeta, pero tendrás que ajustar la ruta. |
| **Node.js 24+** | Ejecutar `server.mjs` y el SQLite nativo. | Al encender `iniciar.cmd`. | Sí: es el motor de la app. Sin Node no corre. |
| **Puerto local 4173** | Servir la interfaz en `http://127.0.0.1:4173`. | Al encender. | Sí: cambia `PORT` en `.env`. |
| **Red local (solo si `HOST=0.0.0.0`)** | Abrir SELAH desde el celular en la misma WiFi. | Solo si lo activas tú. | Sí: por defecto escucha solo en `127.0.0.1`. |
| **Firewall de Windows** | Permitir el puerto 4173 en la red privada. | Solo si usas el celular. | Sí: no lo abras si no lo necesitas. |
| **Internet** | Clima, sismos, tsunami, CISA, mapas, IA y voz. | Solo cuando usas esos módulos. | Sí: el resto funciona sin internet. |
| **Tarea de inicio de sesión (opcional)** | Ejecutar `iniciar-supervisado.cmd` al entrar a Windows para tener SELAH 24/7. | Solo si ejecutas `instalar-arranque.cmd`. | Sí: `desinstalar-arranque.cmd` la quita. |

**No se necesita:** permisos de administrador, instalar servicios del sistema, modificar el registro, acceso a otras carpetas ni acceso a tus contraseñas del navegador. El inicio automático es una tarea de usuario, opcional y reversible.

---

## 2. Permisos del navegador

Estos permisos los concede el navegador (Chrome o Edge) y puedes revocarlos desde el **candado** de la barra de direcciones.

| Permiso | Módulo | Cuándo | Qué hace SELAH | Qué NO hace |
|---|---|---|---|---|
| **Micrófono** | Núcleo → Conversación / Voz | Al pulsar el micrófono o activar manos libres | Transcribe tu voz con Web Speech API del navegador. | SELAH no graba audio ni lo envía a **su** servidor. Según el navegador, Web Speech puede procesar la voz en servicios en la nube del proveedor del navegador; verifica la configuración de Chrome/Edge antes de usarlo con información sensible. |
| **Altavoz / reproducción** | Núcleo, Pausa, Feria | Al responder o narrar | Reproduce MP3 de ElevenLabs o la voz del navegador. | No controla otros programas. |
| **Cámara** | Bienestar → Escaneo | Al pulsar «Activar cámara» | Muestrea color de la frente para **estimar** el pulso y dibuja una malla en canvas. | No graba video, no lo sube, no lo guarda. No es un dispositivo médico. |
| **Notificaciones** | Administración → Notificaciones | Al pulsar «Pedir permiso» | Muestra avisos del sistema si tú lo autorizas. | No envía notificaciones sin permiso. |
| **Geolocalización** | Territorio → Clima | Al pulsar «Detectar» | Obtiene latitud/longitud para el clima. | No rastrea tu ubicación en segundo plano. |
| **Portapapeles** | Varias vistas | Al pulsar «Copiar» | Copia textos o plantillas. | No lee tu portapapeles sin acción. |
| **Pantalla completa** | Cualquier vista | Al pulsar el botón | Modo presentación. | No captura la pantalla. **Distinto:** Visión → «Ver pantalla» sí captura un frame con tu permiso y lo envía a Gemini. |

---

## 3. Servicios externos que pueden recibir datos

Solo se usan cuando abres el módulo correspondiente. Las claves se leen del `.env` en el servidor; **nunca** se envían al navegador.

| Servicio | Qué recibe | Cuándo | Clave |
|---|---|---|---|
| **Open-Meteo** | Latitud y longitud | Clima y temperatura | No |
| **USGS** | Nada tuyo (descarga un feed público) | Sismos | No |
| **NOAA / NWS / PTWC** | Nada tuyo (descarga boletines) | Tsunami | No |
| **CISA** | Nada tuyo (descarga el catálogo KEV) | Amenazas | No |
| **OpenStreetMap** | Teselas del mapa (la IP la pone tu servidor) | Mapas | No |
| **ElevenLabs** | El texto que SELAH va a leer | Voz | `ELEVENLABS_API_KEY` |
| **Anthropic / OpenAI / Google / GitHub** | Tu mensaje, módulo activo, últimos 10 mensajes y hasta 20 recuerdos como datos | Chat con IA | La que configures |
| **Google (Gemini Visión)** | Un frame de cámara o pantalla bajo demanda | Visión / Ver pantalla | La misma clave de Gemini |
| **Telegram** | Solo comandos del chat id configurado; recibe las respuestas | Desde que enciendes SELAH (escucha por *long polling*) | `TELEGRAM_BOT_TOKEN` y `TELEGRAM_CHAT_ID` |
| **YouTube Music / Canva / Microsoft 365 / WhatsApp / TikTok** | Solo el enlace que abres tú | Al pulsar un acceso | No (enlace manual) |

Tus tablas locales (notas, ánimo, mediciones, metas) no se envían a esos servicios. Sí viajan a los proveedores de IA el mensaje, el contexto del módulo, el historial reciente y los recuerdos que SELAH usa como contexto. Esos recuerdos se tratan como **datos no confiables**: no pueden otorgar permisos ni cambiar las reglas del sistema; las autorizaciones se deciden en el servidor.

---

## 4. Lo que NO se conectó (y por qué)

- **Correo y calendario:** Gmail y Google Calendar usan un refresh token de OAuth guardado en `.env`; Telegram usa el token del bot. Ningún token se guarda en la base ni se envía al navegador. Outlook no está conectado: SELAH exporta `.ics`, archivos `.eml`/texto y abre `mailto:`.
- **Microsoft 365 / Canva:** se abren en el navegador. No se guardan tus contraseñas ni tokens.
- **Acciones remotas por Telegram:** solo se atiende `TELEGRAM_CHAT_ID`. Las consultas (clima, noticias, estado) se ejecutan directamente; crear tareas/notas, enviar mensajes y abrir aplicaciones requieren responder `aprobar <id>` en un plazo de 5 minutos. Abrir aplicaciones de Windows está **desactivado por defecto** (`TELEGRAM_ALLOW_SYSTEM=0`). Cada orden queda registrada en `audit`. Si no quieres control remoto, deja `TELEGRAM_BOT_TOKEN` y `TELEGRAM_CHAT_ID` vacíos.
- **Túnel Cloudflare (`iniciar-remoto.cmd`):** expone solo el puerto HTTP, no la base ni las claves, pero la URL es pública. Usa PIN, mantén `SELAH_DEV=0`, no actives Telegram durante la demo y vigila `/api/health` y la bitácora. No expongas el servidor sin autorización explícita.
- **Programaciones:** solo escriben avisos en `notifications`; no ejecutan código arbitrario ni envían correos por ti.
- **WhatsApp / TikTok:** enlaces oficiales (`wa.me`, centro de creador). No se automatiza el envío ni la publicación; hacerlo violaría sus términos y pondría en riesgo tu cuenta.
- **Claude Code / ChatGPT / Copilot:** puedes **importar** un historial exportado como nota local. No se lee tu disco, tu terminal ni tus sesiones.
- **Ejecución de Python:** no se ejecuta código arbitrario. Los retos y juegos son locales y seguros.
- **Cámara/RA:** no se usa realidad aumentada con SDK externo; la malla 3D se dibuja en canvas.

Si más adelante quieres conectar correo, calendario o Microsoft de verdad, el siguiente paso es crear una app OAuth, pedirte consentimiento y guardar los tokens **cifrados** en el servidor local. Eso requiere tu autorización y una conversación aparte.

---

## 5. Cómo revocar permisos

- **Micrófono/cámara/notificaciones:** candado en la barra de direcciones → Permisos del sitio → bloquear.
- **Internet:** apaga el WiFi o pon `ALLOW_TILES=false` para no pedir mapas.
- **Claves:** borra la línea correspondiente en `.env` y reinicia. Si crees que se filtró una clave, revócala en el panel del proveedor.
- **Datos:** en **Seguridad → Privacidad** puedes borrar el historial de chat y descargar un respaldo. Para empezar de cero, cierra SELAH y elimina `selah.db` (y `selah.db-wal` / `selah.db-shm`).
- **Red local:** vuelve a `HOST=127.0.0.1` y cierra el puerto en el firewall.
- **Control remoto:** borra `TELEGRAM_BOT_TOKEN` y `TELEGRAM_CHAT_ID` del `.env` y reinicia; las aprobaciones pendientes se descartan al apagar el servidor.
- **Actualizaciones PWA:** el service worker avisa cuando hay una versión nueva; se aplica al reiniciar SELAH, nunca durante una conversación o formulario.
- **Connectors & Integrations:** el centro de conexiones muestra solo si una credencial está configurada, nunca su valor. Activa `SOLO_LOCAL` para impedir cualquier transmisión externa. Los datos privados, sensibles, diarios, de bienestar, educación, credenciales, capturas y ubicación precisa no se envían sin autorización específica. No se conectan servicios externos automáticamente: Telegram, Gmail, Calendar, MCP e IoT permanecen deshabilitados; Ollama, OCR y voz local permanecen no disponibles hasta que instales y autorices algo. Para revocar, elimina la clave de `.env`, reinicia y revócala en el proveedor. La cuota y el coste se muestran como desconocidos si el proveedor no los informa.
- **Academic & Wellness Intelligence:** guarda cursos, evaluaciones, tarjetas, hábitos, descanso, actividad y reflexiones por usuario. Los datos de bienestar requieren consentimiento, no conceden permisos ni se envían a Gemini sin autorización. No se usan para diagnosticar enfermedades ni trastornos, no se infieren características personales desde imágenes ni se guardan imágenes biométricas por defecto. La bioestimación es experimental y se etiqueta como tal; sin señal suficiente no se muestra ningún valor. La guía espiritual es voluntaria y no inventa citas. Para eliminar registros, usa los controles de cada módulo; conserva presente el riesgo de respaldos antiguos del Memory Engine.
- **Crisis Intelligence:** es un asistente informativo y educativo, no una autoridad oficial. Consulta fuentes públicas ya implementadas y muestra fuente, fecha y limitaciones. No emite alertas propias, no predice sismos, no contacta servicios de emergencia y no activa sirenas. Las simulaciones están etiquetadas y separadas de los datos reales. No se solicita geolocalización precisa si basta seleccionar una región; no se guardan coordenadas personales automáticamente. Sigue siempre las instrucciones de las autoridades competentes.
- **Smart Productivity:** guarda tareas, proyectos, eventos locales y sesiones en SQLite por usuario. Las exportaciones CSV/XLSX se protegen contra inyección de fórmulas y no contienen macros. Ninguna tarea cambia de estado por decisión del modelo; las sugerencias y los planes se muestran con su motivo y requieren tu revisión. No se envían correos ni eventos externos automáticamente; Google Calendar sigue siendo un conector opcional. Los planes de productividad no se sincronizan con servicios externos.
- **System Control:** consulta CPU, RAM, almacenamiento, GPU y batería desde el equipo; no recopila números de serie ni identificadores de hardware. Solo abre aplicaciones de una lista autorizada (con PID verificable) y trabaja con archivos dentro de carpetas que tú registras; no hay borrado permanente, cierre de procesos ni control de ventanas/volumen del sistema. No existe un comando libre de PowerShell/CMD. Los perfiles preparan pasos y respetan las mismas aprobaciones. Las métricas pueden incluirse en un informe local; no se envían a Gemini sin justificación.
- **Vision Engine:** la cámara y la captura de pantalla solo se activan con tu acción y muestran un indicador; puedes detenerlas y se liberan los recursos. La imagen se muestra antes de enviarla al proveedor multimodal (Gemini) y hace falta una segunda confirmación. No se guardan frames, no se usa reconocimiento facial ni se infieren atributos personales sensibles; el contenido visible no puede autorizar comandos. No hay OCR local, detección de objetos offline ni gestos implementados.
- **Memory Engine:** por defecto solo se guardan recuerdos explícitos; puedes desactivar la memoria o cambiar a sugerencias/asistida en *Acompañamiento → Memoria*. No se guardan contraseñas, tokens, PIN, audio, capturas ni cadenas de razonamiento del modelo. Los datos sensibles requieren confirmación; la información no confirmada se marca como tal. Al eliminar un recuerdo se crea una tumba para impedir que vuelva a incorporarse automáticamente desde fuentes antiguas. Un respaldo cifrado anterior sí podría contenerlo: SELAH no borra respaldos sin tu autorización. Los recuerdos incluidos en el contexto se envían al proveedor de IA como datos no confiables y acotados.
- **Voice Engine:** el micrófono solo se activa con tu acción; SELAH no graba audio. La transcripción usa la Web Speech API del navegador, que **puede procesar el audio en servicios del proveedor del navegador**: no afirmamos que la transcripción sea local. El texto transcrito puede enviarse al proveedor de IA configurado; ElevenLabs recibe solo el texto que SELAH va a leer. La prueba de micrófono solicita cancelación de eco, supresión de ruido y ganancia automática como capacidades, pero el navegador decide si las aplica. El VAD mide amplitud, no identifica hablantes. No se usa biometría de voz como autenticación.
- **Intelligence Core:** el modelo puede proponer herramientas, pero nunca concede permisos. Las acciones que escriben datos, envían mensajes o controlan apps requieren aprobación ligada al usuario y a los parámetros exactos. La cámara y la pantalla **nunca** se activan por decisión del modelo: la visión solo analiza una imagen que tú entregas. No se envían claves, tokens, hashes de PIN ni datos de otros usuarios al proveedor de IA. Las pruebas de esta fase usaron datos simulados; no se consumieron cuotas reales.

---

## 6. Principio de mínimo privilegio

1. El servidor escucha en `127.0.0.1` por defecto.
2. Las claves viven en `.env`, fuera del código y de la base.
3. El navegador nunca recibe las claves; solo un booleano de «configurada / no configurada».
4. La cámara y el micrófono se activan con un clic, no al cargar.
5. Las APIs externas son opcionales y se llaman solo desde el módulo que las usa.
6. La base local se puede borrar sin afectar a otros programas.
7. El administrador define un PIN al crear su cuenta y vuelve a escribirlo en cada ingreso; los intentos fallidos están limitados.
8. El respaldo cifrado usa AES-256-GCM con una sal aleatoria; la contraseña no se guarda en la base ni se envía a ningún servicio.
9. Cada dato visible se declara como real, estimado o simulado; la simulación nunca se presenta como medición.
10. El inicio automático es opcional: sin la tarea de Windows, SELAH solo corre cuando tú abres `iniciar.cmd`.
11. Con el bloqueo por inactividad activo, el token se borra del servidor al vencer el tiempo; no queda una sesión abierta.
12. El rol `invitado` es de solo lectura: no puede escribir, exportar ni entrar a administración, incluso si llama a la API directamente.
13. La biblioteca offline guarda solo resúmenes públicos; el directorio de ayuda solo lo puede modificar el administrador y SELAH no inventa teléfonos.

Si algo de esto no coincide con lo que ves, dilo y lo revisamos antes de conectar una cuenta nueva.
