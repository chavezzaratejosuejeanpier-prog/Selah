// ==========================================================
// js/data.js · El "mapa" de SELAH
// Un solo lugar define la navegación, los módulos, los
// submódulos y los textos. Las vistas solo dibujan.
// Para agregar un módulo: añade un objeto aquí y su vista.
// ==========================================================

export const GRUPOS = [
  { id: "inicio", nombre: "Inicio" },
  { id: "cuidado", nombre: "Cuidado personal" },
  { id: "entorno", nombre: "Entorno y riesgo" },
  { id: "aprender", nombre: "Aprendizaje" },
  { id: "crear", nombre: "Trabajo y creación" },
  { id: "sistema", nombre: "Sistema" }
];

export const MODULOS = [
  {
    id: "panel", nombre: "Panel Principal", icono: "grid", grupo: "inicio", codigo: "SEC-01",
    desc: "Tu centro de mando: estado del núcleo, metas, biometría y alertas.",
    tabs: [{ id: "resumen", nombre: "Resumen", desc: "Todo lo importante en una pantalla." }]
  },
  {
    id: "nucleo", nombre: "Núcleo SELAH", icono: "nucleo", grupo: "inicio", codigo: "SEC-02",
    desc: "Conversación, voz natural y pausa guiada.",
    tabs: [
      { id: "conversacion", nombre: "Conversación", desc: "Habla o escribe con SELAH." },
      { id: "voz", nombre: "Voz", desc: "ElevenLabs, idioma, velocidad y palabra de activación." },
      { id: "pausa", nombre: "Pausa 4-4-4", desc: "Respiración guiada con la esfera." },
      { id: "windows", nombre: "Windows", desc: "Bandeja, inicio automático, atajo y avisos nativos." }
    ]
  },
  {
    id: "acompanamiento", nombre: "Acompañamiento", icono: "corazon", grupo: "cuidado", codigo: "SEC-03",
    desc: "Cómo estás, qué avanzas, qué aprendes y qué repites.",
    tabs: [
      { id: "animo", nombre: "Chequeo de ánimo", desc: "Registra tu estado y recibe una orientación breve." },
      { id: "progreso", nombre: "Mi progreso", desc: "Racha, actividad y evolución de la semana." },
      { id: "conocimientos", nombre: "Mis conocimientos", desc: "Tu memoria personal, buscable." },
      { id: "memoria", nombre: "Memoria de SELAH", desc: "Recuerdos que usa como contexto al conversar." },
      { id: "rutinas", nombre: "Rutinas", desc: "Plantillas sanas por nivel académico." }
    ]
  },
  {
    id: "espiritual", nombre: "Guía Espiritual", icono: "cruz", grupo: "cuidado", codigo: "SEC-03B", destacado: true,
    desc: "Devocional, lectura guiada, oración y principios aplicados a tu día.",
    tabs: [
      { id: "devocional", nombre: "Devocional", desc: "Una palabra de paz para hoy." },
      { id: "lectura", nombre: "Lectura guiada", desc: "Un pasaje, cuatro pasos y una conclusión." },
      { id: "oracion", nombre: "Oración", desc: "Una oración breve, en tus palabras." },
      { id: "principios", nombre: "Principios", desc: "Fe aplicada a una situación real." },
      { id: "concordancia", nombre: "Concordancia", desc: "Temas y referencias para buscar en tu Biblia." }
    ]
  },
  {
    id: "bienestar", nombre: "Bienestar & Biometría", icono: "pulso", grupo: "cuidado", codigo: "SEC-04",
    desc: "Cámara, pulso, estrés, sueño y energía (estimaciones, no diagnóstico).",
    tabs: [
      { id: "escaner", nombre: "Escaneo 3D / RA", desc: "Escaneo facial con cámara y lectura de pulso." },
      { id: "pulso", nombre: "Pulso y estrés", desc: "Medición y recomendación de descanso." },
      { id: "sueno", nombre: "Sueño y energía", desc: "Calcula deuda de sueño y energía del día." },
      { id: "temperatura", nombre: "Temperatura", desc: "Temperatura ambiental y corporal estimada." }
    ]
  },
  {
    id: "vision", nombre: "Visión & Pantalla", icono: "ojo", grupo: "cuidado", codigo: "SEC-04B",
    desc: "Que SELAH vea lo que tienes delante o en la pantalla y te lo explique.",
    tabs: [
      { id: "camara", nombre: "Modo visión", desc: "Cámara + IA para describir tu entorno." },
      { id: "pantalla", nombre: "Ver pantalla", desc: "Comparte una ventana y SELAH la explica." }
    ]
  },
  {
    id: "territorio", nombre: "Territorio & Riesgo", icono: "globo", grupo: "entorno", codigo: "SEC-05",
    desc: "Lluvia, sismos, tsunami y mapa minero en vivo.",
    tabs: [
      { id: "clima", nombre: "Clima y lluvia", desc: "Pronóstico por hora de tu zona." },
      { id: "sismos", nombre: "Sismos y tsunami", desc: "USGS + boletines oficiales." },
      { id: "mineria", nombre: "Mapa minero", desc: "Operaciones reales y telemetría en vivo." },
      { id: "ayuda", nombre: "Directorio de ayuda", desc: "Contactos locales verificados y alertas oficiales." }
    ]
  },
  {
    id: "actualidad", nombre: "Noticias & Búsqueda", icono: "globo", grupo: "entorno", codigo: "SEC-05B",
    desc: "Noticias al día y búsqueda con respuesta hablada.",
    tabs: [
      { id: "noticias", nombre: "Noticias al día", desc: "Titulares reales, listos para leer en voz." },
      { id: "buscar", nombre: "Búsqueda inteligente", desc: "Pregunta en lenguaje natural y recibe un resumen." },
      { id: "biblioteca", nombre: "Biblioteca offline", desc: "Resúmenes guardados para leer sin internet." }
    ]
  },
  {
    id: "feria", nombre: "Sala de Crisis", icono: "spark", grupo: "entorno", codigo: "SEC-06", destacado: true,
    desc: "Modo feria: une lluvia, sismos, minería y voz en una demo de 90 segundos.",
    tabs: [{ id: "crisis", nombre: "Demo en vivo", desc: "Una narrativa para jueces y docentes." }]
  },
  {
    id: "aprendizaje", nombre: "Aprendizaje", icono: "libro", grupo: "aprender", codigo: "SEC-07",
    desc: "Estudio por niveles, originalidad y juegos para aprender.",
    tabs: [
      { id: "academico", nombre: "Académico", desc: "Primaria, secundaria, universidad y programador." },
      { id: "repaso", nombre: "Repaso espaciado", desc: "Tarjetas con intervalos SM-2 y avisos diarios." },
      { id: "plagio", nombre: "Antiplagio", desc: "Similitud local y citas sugeridas." },
      { id: "juegos", nombre: "Juegos", desc: "Tres retos cortos para activar la mente." }
    ]
  },
  {
    id: "productividad", nombre: "Productividad", icono: "check", grupo: "crear", codigo: "SEC-08",
    desc: "Metas, infografías, reportes y agenda personal.",
    tabs: [
      { id: "metas", nombre: "Metas del día", desc: "Una lista corta, sin ruido." },
      { id: "documentos", nombre: "Documentos", desc: "Infografías PNG/PDF y accesos a Office/Canva." },
      { id: "reportes", nombre: "Reportes", desc: "Estadísticas y exportación CSV/JSON." },
      { id: "agenda", nombre: "Agenda y correo", desc: "Calendario .ics y borradores de correo." },
      { id: "programaciones", nombre: "Programaciones", desc: "Avisos automáticos a una hora local." }
    ]
  },
  {
    id: "conexiones", nombre: "Conexiones", icono: "link", grupo: "crear", codigo: "SEC-09",
    desc: "Claude, ChatGPT, Copilot, música, oficina y mensajería.",
    tabs: [
      { id: "ia", nombre: "Cerebros de IA", desc: "Proveedores, historial y enrutamiento." },
      { id: "musica", nombre: "Música", desc: "YouTube Music y sonido de enfoque." },
      { id: "oficina", nombre: "Oficina y diseño", desc: "Microsoft 365, Canva y PDF." },
      { id: "mensajeria", nombre: "Mensajería", desc: "WhatsApp y TikTok con enlace manual." },
      { id: "dev", nombre: "Desarrollo", desc: "Claude Code, VS Code, GitHub y terminal." }
    ]
  },
  {
    id: "seguridad", nombre: "Seguridad", icono: "escudo", grupo: "sistema", codigo: "SEC-10",
    desc: "Contraseñas, amenazas reales, auditoría y privacidad.",
    tabs: [
      { id: "auditoria", nombre: "Auditoría", desc: "Qué hizo SELAH y cuándo." },
      { id: "contrasenas", nombre: "Contraseñas", desc: "Fuerza, generador y buenas prácticas." },
      { id: "amenazas", nombre: "Amenazas", desc: "Catálogo CISA de vulnerabilidades explotadas." },
      { id: "privacidad", nombre: "Privacidad", desc: "Qué se guarda, dónde y cómo borrarlo." },
      { id: "transparencia", nombre: "Transparencia", desc: "Qué datos son reales, estimados o simulados." }
    ]
  },
  {
    id: "control", nombre: "Control & Documentos", icono: "code", grupo: "sistema", codigo: "SEC-10B",
    desc: "Abrir aplicaciones permitidas, generar documentos y enviar mensajes.",
    tabs: [
      { id: "apps", nombre: "Aplicaciones", desc: "Abre programas permitidos con confirmación." },
      { id: "documentos", nombre: "Documentos", desc: "Word, Excel y PowerPoint reales." },
      { id: "conectores", nombre: "Conectores", desc: "Telegram, Gmail y Calendar con tokens en .env." }
    ]
  },
  {
    id: "administracion", nombre: "Administración", icono: "ajustes", grupo: "sistema", codigo: "SEC-11",
    desc: "Usuarios, base de datos, avisos y configuración.",
    tabs: [
      { id: "usuarios", nombre: "Usuarios", desc: "Roles y actividad local." },
      { id: "datos", nombre: "Base de datos", desc: "Tablas, relaciones y respaldo." },
      { id: "notificaciones", nombre: "Notificaciones", desc: "Avisos internos y del navegador." },
      { id: "sistema", nombre: "Sistema", desc: "Perfil, tema, voz y mantenimiento." }
    ]
  }
];

export const ICONOS = {
  expandir: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
  flotante: '<rect x="2" y="4" width="20" height="16" rx="2"/><rect x="12" y="12" width="7" height="5" rx="1"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
  nucleo: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8" opacity=".55"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3" opacity=".7"/>',
  corazon: '<path d="M20.8 5.6a5.5 5.5 0 0 0-7.8 0L12 6.6l-1-1a5.5 5.5 0 0 0-7.8 7.8L12 22l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/>',
  cruz: '<path d="M12 3v18M7 9h10"/><circle cx="12" cy="12" r="9" opacity=".45"/>',
  ojo: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/>',
  pulso: '<path d="M2 12h4l2-6 4 12 2-6h8"/>',
  globo: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  libro: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  link: '<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.5-1.5"/>',
  escudo: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  ajustes: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>',
  spark: '<path d="M12 2l1.9 6.1L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.9L12 2z"/><path d="M19 15l.9 2.6L22 18.5l-2.1.9L19 22l-.9-2.6L16 18.5l2.1-.9L19 15z"/>',
  alerta: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  micro: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3"/>',
  send: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  play: '<path d="M6 3l14 9-14 9V3z"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="M21 21l-4.3-4.3"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  luna: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5"/><path d="M3 12c0 1.7 4 3 9 3s9-1.3 9-3"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  code: '<path d="M16 18l6-6-6-6M8 6l-6 6 6 6"/>',
  arbol: '<circle cx="12" cy="5" r="3"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="19" r="3"/><path d="M12 8v3M9 13l-3 3M15 13l3 3M12 11v8"/>',
  hoja: '<path d="M11 20A7 7 0 0 1 4 13c0-6 6-10 16-10 0 10-4 16-9 17z"/><path d="M4 21c3-6 7-9 12-11"/>',
  fuego: '<path d="M12 22c4 0 7-3 7-7 0-4-3-6-4-10-1 3-3 4-4 7-1-1-2-2-2-4-2 2-4 5-4 8 0 3 3 6 7 6z"/>',
  luna2: '<path d="M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9z"/>',
  candado: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  ojo: '<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
  mapa: '<path d="M1 6l7-3 8 3 7-3v15l-7 3-8-3-7 3V6z"/><path d="M8 3v15M16 6v15"/>',
  onda: '<path d="M2 12c2 0 2-5 4-5s2 10 4 10 2-10 4-10 2 5 4 5h2"/>',
  cerebro: '<path d="M9.5 2a3 3 0 0 0-3 3 3 3 0 0 0-2 5.2A3 3 0 0 0 6 16a3 3 0 0 0 3 3h.5V2z"/><path d="M14.5 2a3 3 0 0 1 3 3 3 3 0 0 1 2 5.2A3 3 0 0 1 18 16a3 3 0 0 1-3 3h-.5V2z"/>'
};

export const PLANTILLAS_RUTINA = {
  primaria: {
    titulo: "Rutina base · Primaria",
    consejo: "Bloques de 15 minutos, movimiento y una sola tarea por vez.",
    items: [
      "Mochila y uniforme listos la noche anterior",
      "Leer 15 minutos en voz alta",
      "Una tarea de matemática con ejemplo resuelto",
      "Jugar o moverse 20 minutos sin pantalla",
      "Contar una cosa que aprendí hoy"
    ]
  },
  secundaria: {
    titulo: "Rutina base · Secundaria",
    consejo: "Estudia en bloques de 25 minutos y cierra con un repaso de 3 preguntas.",
    items: [
      "Revisar la agenda y elegir 2 tareas importantes",
      "Bloque de estudio de 25 min sin celular",
      "Resumen de 5 líneas con mis propias palabras",
      "Ejercicio o caminata de 20 minutos",
      "Preparar el día siguiente antes de dormir"
    ]
  },
  universidad: {
    titulo: "Rutina base · Universidad",
    consejo: "Alterna lectura, práctica y escritura. La constancia vale más que la noche previa.",
    items: [
      "Planificar el día con 3 prioridades reales",
      "Lectura activa de 30 min con notas propias",
      "Práctica o problema aplicado de 25 min",
      "Avance del proyecto o informe (45 min)",
      "Revisión de citas y referencias",
      "Pausa activa y corte real de pantallas"
    ]
  },
  programador: {
    titulo: "Rutina base · Programador",
    consejo: "Un commit pequeño por día, pruebas antes de optimizar y descanso cada 50 minutos.",
    items: [
      "Revisar tablero y elegir un issue pequeño",
      "Diseñar en papel la solución antes de escribir código",
      "Implementar con una prueba que falle primero",
      "Refactorizar y ejecutar pruebas",
      "Documentar el cambio y hacer commit",
      "Pausa de 10 min lejos de la pantalla"
    ]
  }
};

export const ETIQUETAS_ANIMO = [
  "calma", "enfoque", "cansancio", "ansiedad", "gratitud", "soledad", "motivación", "tristeza"
];

export const FRASES = [
  ["Salmo 46:10", "Haz silencio un momento y reconoce que Dios es Dios."],
  ["Salmo 23:1", "Dios me cuida como un pastor a sus ovejas; nada me falta."],
  ["Josué 1:9", "Sé fuerte y valiente; no tengas miedo, porque Dios va contigo a donde vayas."],
  ["Isaías 41:10", "No temas, que estoy contigo; yo te doy fuerzas y te sostengo."],
  ["Filipenses 4:13", "Todo lo puedo con la fuerza que Cristo me da."],
  ["Jeremías 29:11", "Dios tiene planes de paz y de esperanza para tu futuro."],
  ["Proverbios 3:5-6", "Confía en Dios con todo tu corazón y él guiará tus caminos."],
  ["Mateo 11:28", "Vengan a mí los cansados y agobiados, y yo les daré descanso."]
];

export const NIVELES_ACADEMICO = [
  {
    id: "primaria", nombre: "Primaria", icono: "hoja",
    enfoque: "Explicar con ejemplos cotidianos, dibujos y una sola instrucción a la vez.",
    tecnicas: ["Leer la consigna en voz alta", "Subrayar la pregunta", "Resolver un ejemplo juntos", "Inventar un problema parecido"],
    plan: "15 min de lectura + 10 min de práctica + 5 min de repaso oral."
  },
  {
    id: "secundaria", nombre: "Secundaria", icono: "libro",
    enfoque: "Conectar el tema con exámenes y proyectos, con apuntes que se puedan repasar.",
    tecnicas: ["Mapa conceptual de 6 ramas", "Tarjetas de memoria", "Preguntas de examen", "Resumen de 5 líneas"],
    plan: "25 min de estudio + 5 min de pausa + 10 min de ejercicios."
  },
  {
    id: "universidad", nombre: "Universidad", icono: "arbol",
    enfoque: "Método, fuentes y argumentación. Cada afirmación necesita respaldo.",
    tecnicas: ["Pregunta de investigación", "Ficha de fuente (autor, año, tesis)", "Esquema argumental", "Revisión de citas"],
    plan: "45 min de lectura crítica + 45 min de escritura + 15 min de revisión."
  },
  {
    id: "programador", nombre: "Programador", icono: "code",
    enfoque: "Aprender construyendo: un concepto, un ejemplo mínimo y una prueba.",
    tecnicas: ["Explicar el concepto en 3 frases", "Escribir el ejemplo mínimo", "Provocar un error y leerlo", "Agregar una prueba"],
    plan: "50 min de código + 10 min de pausa + 20 min de documentación."
  }
];

export const SITIOS_OFICINA = [
  { nombre: "Word", desc: "Documentos y cartas", url: "https://www.office.com/launch/word", icono: "doc", color: "#8FB6E8" },
  { nombre: "Excel", desc: "Datos y presupuestos", url: "https://www.office.com/launch/excel", icono: "grid", color: "#86D3A8" },
  { nombre: "PowerPoint", desc: "Presentaciones", url: "https://www.office.com/launch/powerpoint", icono: "doc", color: "#E3A6A0" },
  { nombre: "Canva", desc: "Infografías y afiches", url: "https://www.canva.com/", icono: "spark", color: "#5FD3C4" },
  { nombre: "OneDrive", desc: "Archivos en la nube", url: "https://onedrive.live.com/", icono: "database", color: "#8FB6E8" },
  { nombre: "Outlook", desc: "Correo y calendario", url: "https://outlook.live.com/", icono: "send", color: "#E7C98F" }
];

export const ENLACES_IA = [
  { nombre: "Claude", desc: "Anthropic · conversación y análisis", url: "https://claude.ai/new", icono: "cerebro" },
  { nombre: "ChatGPT", desc: "OpenAI · ideas y redacción", url: "https://chatgpt.com/", icono: "spark" },
  { nombre: "GitHub Copilot", desc: "Código asistido en el editor", url: "https://github.com/features/copilot", icono: "code" },
  { nombre: "Claude Code", desc: "Terminal y proyectos locales", url: "https://docs.anthropic.com/en/docs/claude-code", icono: "code" }
];

export const ENLACES_DEV = [
  { nombre: "VS Code", desc: "Editor principal", url: "https://code.visualstudio.com/" },
  { nombre: "GitHub", desc: "Repositorios y Copilot", url: "https://github.com/" },
  { nombre: "Node.js", desc: "Runtime de SELAH", url: "https://nodejs.org/" },
  { nombre: "MDN", desc: "Referencia web", url: "https://developer.mozilla.org/es/" }
];

export const PREGUNTAS_JUEGO = [
  {
    pregunta: "Si un tren sale a las 8:15 y tarda 1 h 40 min, ¿a qué hora llega?",
    opciones: ["9:55", "9:45", "10:05"], correcta: 0,
    explicacion: "8:15 + 1 h = 9:15; + 40 min = 9:55."
  },
  {
    pregunta: "¿Cuál es el resultado de 7 × 8 − 6?",
    opciones: ["50", "56", "48"], correcta: 0,
    explicacion: "7 × 8 = 56; 56 − 6 = 50."
  },
  {
    pregunta: "En JavaScript, ¿qué devuelve typeof []?",
    opciones: ["'array'", "'object'", "'list'"], correcta: 1,
    explicacion: "Los arreglos son objetos; por eso se usa Array.isArray()."
  },
  {
    pregunta: "¿Qué palabra falta? «Pienso, luego ___».",
    opciones: ["existo", "soy", "vivo"], correcta: 0,
    explicacion: "Es la frase de Descartes: «Pienso, luego existo»."
  },
  {
    pregunta: "¿Cuál es el 20 % de 150?",
    opciones: ["30", "20", "35"], correcta: 0,
    explicacion: "150 × 0.20 = 30."
  }
];

export const COMANDOS_RAPIDOS = [
  { nombre: "Organizar mi día", icono: "check", modulo: "productividad", tab: "metas", mensaje: "Ayúdame a elegir tres prioridades para hoy." },
  { nombre: "Pausa 4-4-4", icono: "onda", modulo: "nucleo", tab: "pausa", mensaje: "Guíame en una pausa de respiración." },
  { nombre: "Cómo estoy", icono: "corazon", modulo: "acompanamiento", tab: "animo", mensaje: "Quiero registrar cómo me siento." },
  { nombre: "Riesgo de mi zona", icono: "globo", modulo: "territorio", tab: "sismos", mensaje: "Revisa sismos y tsunami de hoy." },
  { nombre: "Estudiar con método", icono: "libro", modulo: "aprendizaje", tab: "academico", mensaje: "Armemos un plan de estudio." },
  { nombre: "Modo feria", icono: "spark", modulo: "feria", tab: "crisis", mensaje: "Inicia la demo para la feria." }
];

export const INFOGRAFIA_TEMAS = [
  { id: "oro", nombre: "Oro nocturnal", fondo: "#071320", acento: "#E7C98F", texto: "#F4F0E6" },
  { id: "agua", nombre: "Agua serena", fondo: "#07222A", acento: "#5FD3C4", texto: "#EAF7F5" },
  { id: "aurora", nombre: "Aurora", fondo: "#181129", acento: "#E3A6A0", texto: "#F7EEF0" }
];

export const PREGUNTAS_AYUDA = [
  ["¿Qué puedo pedirle a SELAH?", "Conversar, organizar metas, revisar tu ánimo, estudiar, analizar originalidad, consultar clima y sismos, y medir tu pulso con la cámara."],
  ["¿Mis datos salen de mi computadora?", "No, salvo cuando usas una API externa (clima, sismos, IA o voz). La base de datos es local: selah.db."],
  ["¿Cómo activo la voz de ElevenLabs?", "Pega ELEVENLABS_API_KEY y ELEVENLABS_VOICE_ID en el archivo .env y reinicia SELAH. La clave nunca se escribe en el chat."],
  ["¿Funciona sin internet?", "El panel, las metas, el ánimo, las notas, las rutinas, el antiplagio y los juegos funcionan sin internet. Clima, sismos, IA y voz necesitan conexión."]
];
