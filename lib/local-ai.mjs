// ==========================================================
// lib/local-ai.mjs · Núcleo de conversación SIN API externa
// Si no hay claves de IA, SELAH sigue siendo útil: reconoce la
// intención del mensaje y responde con un plan breve y humano.
// Es un motor de reglas, no un modelo generativo: por eso avisa.
// ==========================================================

const sinTildes = (t) =>
  String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function horaDelDia() {
  const h = new Date().getHours();
  if (h < 6) return "madrugada";
  if (h < 12) return "mañana";
  if (h < 19) return "tarde";
  return "noche";
}

const INTENCIONES = [
  {
    id: "saludo",
    // También «hola selah, ¿cómo estás?» (el reconocimiento de voz suele oír «cela» o «sela»).
    prueba: /^(hola|buenas|hey|saludos|buenos dias|buenas tardes|buenas noches|que tal)([\s!.,¿?]+(selah|sela|cela|sella))?([\s!.,¿?]+(como estas|que tal|como te va))?[\s!.,¿?]*$/,
    respuesta: ({ nombre, hora }) =>
      `${hora === "mañana" ? "Buenos días" : hora === "tarde" ? "Buenas tardes" : "Buenas noches"}, ${nombre}. Aquí estoy. ¿Revisamos tus tareas, lo que recuerdo o el estado de tu zona?`
  },
  {
    id: "fecha",
    prueba: /^(que|cual)( es la)? (fecha|dia|hora)( es| estamos| es hoy| tenemos)?( hoy)?[\s?]*$|^(que dia es hoy|en que fecha estamos|que hora es)[\s?]*$/,
    respuesta: ({ nombre }) => {
      const ahora = new Date();
      const fecha = ahora.toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
      const hora = ahora.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });
      return `Hoy es ${fecha} y son las ${hora}, ${nombre}.`;
    }
  },
  {
    id: "identidad",
    prueba: /(quien eres|que eres|como te llamas|que puedes hacer|para que sirves|ayuda general)/,
    respuesta: ({ nombre }) =>
      `Soy SELAH, tu asistente local. Desde este chat puedo consultar y guardar recuerdos («recuerda que…»), gestionar tareas («crea una tarea: …»), generar documentos Word, Excel o PowerPoint, abrir aplicaciones con tu autorización y llevarte a cualquier módulo («abre bienestar»). Clima y sismos requieren internet. Ahora respondo con el motor local de reglas, sin IA externa.`
  },
  {
    id: "demo",
    prueba: /(\bdemo\b|demostracion|feria)/,
    respuesta: ({ nombre }) =>
      `Todo listo, ${nombre}. La demostración está en Sala de Crisis: dura 90 segundos y combina datos reales con telemetría simulada. Di «protocolo de presentación» para hacerla con guía o «abre sala de crisis» para ir directo.`
  },
  {
    id: "animo",
    prueba: /(animo|ansios|ansiedad|triste|deprim|estres|estresado|agobiad|nervios|panico|saturad|emocion)/,
    respuesta: ({ nombre }) =>
      `Te escucho, ${nombre}. No tienes que resolver todo ahora: elige una sola cosa que sí puedas hacer en los próximos 10 minutos. Si quieres, hacemos la pausa 4-4-4 juntos y luego registras cómo estabas en Chequeo de ánimo. ¿Prefieres respirar primero o contarme qué pasó?`
  },
  {
    id: "sueno",
    prueba: /(dormi|sueno|insomnio|cansad|descans|agotad|siesta)/,
    respuesta: ({ nombre }) =>
      `El cansancio no se arregla con más cafeína, ${nombre}. Si dormiste menos de 6 horas, hoy conviene bajar la exigencia: una tarea importante, pausas de 10 minutos y nada de pantallas 45 minutos antes de dormir. Registra tus horas en Sueño y energía para que SELAH calcule tu deuda. ¿A qué hora te acostaste anoche?`
  },
  {
    id: "estudio",
    prueba: /(estudiar|examen|aprender|tarea|universidad|colegio|primaria|secundaria|tesis|monografia|exposicion)/,
    respuesta: ({ nombre, modulo }) =>
      `Vamos por partes, ${nombre}. Dime el tema y el tiempo que tienes; te lo divido en bloques de 25 minutos con una pregunta de repaso al final. En Aprendizaje puedes elegir tu nivel (primaria, secundaria, universidad o programador) y guardar el plan. ¿Cuál es el tema exacto y para cuándo lo necesitas?`
  },
  {
    id: "clima",
    prueba: /(clima|lluvia|llover|inundacion|tormenta|temperatura|calor|frio|viento)/,
    respuesta: ({ nombre }) =>
      `Puedo consultar el clima de tu zona, ${nombre}. Dime la ciudad y te traigo el pronóstico con su fuente.`
  },
  {
    id: "sismo",
    prueba: /(sismo|terremoto|temblor|tsunami|maremoto|epicentro|magnitud)/,
    respuesta: ({ nombre }) =>
      `Puedo consultar sismos del USGS y alertas de tsunami, ${nombre}. Dime «sismos» y te traigo datos recientes con su fuente.`
  },
  {
    id: "plagio",
    prueba: /(plagio|originalidad|similitud|copiar|cita|referencia|turnitin)/,
    respuesta: ({ nombre }) =>
      `Puedo comparar tu texto contra las fuentes que me des y mostrarte las frases coincidentes, ${nombre}. En Aprendizaje → Antiplagio pega tu texto y hasta tres fuentes: te doy porcentaje, fragmentos y una lista de citas para corregir. No reemplaza a Turnitin, pero te ayuda a detectar copia literal antes de entregar. ¿Quieres probar con un párrafo?`
  },
  {
    id: "codigo",
    prueba: /(codigo|programar|python|javascript|html|css|api|base de datos|sql|error|bug|git)/,
    respuesta: ({ nombre }) =>
      `Vamos a depurar con método, ${nombre}. Cuéntame tres cosas: qué esperabas que pasara, qué pasó y el mensaje de error completo. Mientras tanto, en Conexiones → Herramientas de desarrollo tienes accesos a Claude Code, ChatGPT, Copilot y VS Code. ¿Pegas el error o prefieres que te explique el concepto paso a paso?`
  },
  {
    id: "metas",
    prueba: /(meta|objetivo|organiz|ordenar|planific|priorid|pendiente|agenda|procrastin)/,
    respuesta: ({ nombre }) =>
      `Ordenemos, ${nombre}. Elige UNA meta que mueva el día, define la primera acción de 15 minutos y ponle hora. Las demás quedan en espera. Dime «crea una tarea: …» y la anoto en Productividad.`
  },
  {
    id: "seguridad",
    prueba: /(contrasena|password|seguridad|phishing|estafa|hackeo|cuenta|privacidad|virus)/,
    respuesta: ({ nombre }) =>
      `Tu seguridad empieza por tres gestos, ${nombre}: contraseñas largas y distintas, verificación en dos pasos y desconfiar de enlaces con prisa o premios. En Seguridad hay un auditor de contraseñas y el catálogo real de vulnerabilidades explotadas (CISA). ¿Quieres revisar una contraseña o aprender a detectar un phishing?`
  },
  {
    id: "gratitud",
    prueba: /(gracias|te agradezco|muy amable|excelente|genial)/,
    respuesta: ({ nombre }) =>
      `Con gusto, ${nombre}.`
  },
  {
    id: "pausa",
    prueba: /(pausa|respirar|respiracion|calma|meditar|relajar)/,
    respuesta: ({ nombre }) =>
      `Hagamos una pausa, ${nombre}: inhala 4 segundos, sostén 4 y exhala 6, cuatro veces. Si quieres, te guío con voz desde el Núcleo. ¿Empezamos?`
  }
];

function respuestaGenerica({ nombre, modulo }) {
  // Sin IA externa el motor local solo entiende órdenes concretas: lo dice en vez de fingir una conversación.
  return `Con el motor local entiendo órdenes concretas, no conversación libre. Puedo crear una tarea («crea una tarea: …»), guardar un recuerdo («recuerda que …») o abrir un módulo («abre bienestar»). Para respuestas abiertas, configura Gemini en Conexiones.`;
}

/**
 * Genera una respuesta local.
 * @param {object} opciones { mensaje, nombre, modulo }
 * @returns {{ texto: string, intencion: string, local: true }}
 */
export function responderLocal({ mensaje, nombre = "amigo", modulo = "Panel Principal" }) {
  const limpio = sinTildes(mensaje).trim().replace(/^[¿¡]+/, "");
  const contexto = { nombre: nombre || "amigo", modulo, hora: horaDelDia() };

  if (!limpio) {
    return {
      texto: `Estoy aquí, ${contexto.nombre}. Escríbeme o toca el micrófono y hablamos.`,
      intencion: "silencio",
      local: true
    };
  }

  const encontrada = INTENCIONES.find((i) => i.prueba.test(limpio));
  if (encontrada) {
    return { texto: encontrada.respuesta(contexto), intencion: encontrada.id, local: true };
  }

  // Si es una pregunta corta y directa, ofrecer un marco de respuesta.
  if (/\b(como|que|por que|cuando|donde|quien|cual)\b/.test(limpio) && limpio.length < 120) {
    return {
      texto: `Sin IA externa activa no puedo responder eso con certeza, ${contexto.nombre}, y prefiero no inventar. Puedo buscarlo en Actualidad («busca …») o ayudarte con tus tareas, recuerdos y documentos.`,
      intencion: "pregunta",
      local: true
    };
  }

  return { texto: respuestaGenerica(contexto), intencion: "general", local: true };
}
