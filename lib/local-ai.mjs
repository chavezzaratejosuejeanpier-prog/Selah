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
    prueba: /^(hola|buenas|hey|saludos|buenos dias|buenas tardes|buenas noches|que tal)[\s!.,¿?]*$/,
    respuesta: ({ nombre }) =>
      `Hola, ${nombre}. Soy SELAH, tu pausa que guía. Estoy contigo para ordenar el día, cuidar tu energía, estudiar contigo o revisar el riesgo de tu zona. ¿Por dónde empezamos: mente, cuerpo o tareas?`
  },
  {
    id: "identidad",
    prueba: /(quien eres|que eres|como te llamas|que puedes hacer|para que sirves|ayuda general)/,
    respuesta: ({ nombre }) =>
      `Soy SELAH, ${nombre}: un centro de mando local. Puedo escucharte y responderte con voz, chequear tu ánimo, medir tu pulso con la cámara, revisar lluvia y sismos, analizar originalidad de un texto, ordenar tus metas y conectar tus herramientas. Todo se guarda en tu computadora, no en la nube. ¿Quieres que te muestre el Panel Principal o el Núcleo de voz?`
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
      `Puedo revisar el pronóstico de tu zona ahora mismo, ${nombre}. Abre Territorio y riesgo → Clima y lluvia: verás probabilidad de lluvia por hora, temperatura y avisos. Si hay lluvia fuerte, evita cruzar quebradas y ten lista una ruta alta. ¿Quieres que consulte Piura o cambio la ubicación?`
  },
  {
    id: "sismo",
    prueba: /(sismo|terremoto|temblor|tsunami|maremoto|epicentro|magnitud)/,
    respuesta: ({ nombre }) =>
      `Reviso sismos reales del USGS y el boletín de tsunami, ${nombre}. En Territorio y riesgo → Sismos y tsunami verás magnitud, lugar y hora. Recuerda: si el movimiento es fuerte y estás en la costa, aléjate de la playa y busca un punto alto sin esperar la alerta oficial. ¿Te muestro los últimos sismos cerca del Perú?`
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
      `Ordenemos, ${nombre}. Elige UNA meta que mueva el día, define la primera acción de 15 minutos y ponle hora. Las demás van a una lista de espera: no desaparecen, solo dejan de hacer ruido. En Productividad puedes crearlas y marcar el avance. ¿Cuál es esa meta única de hoy?`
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
      `Con gusto, ${nombre}. Lo importante no es que yo responda bien, sino que tú salgas con un paso claro. ¿Quieres que lo dejemos anotado en tu progreso?`
  },
  {
    id: "pausa",
    prueba: /(pausa|respirar|respiracion|calma|meditar|relajar)/,
    respuesta: ({ nombre }) =>
      `Hagamos una pausa real, ${nombre}: inhala 4 segundos, sostén 4, exhala 6. Repite cuatro veces y suelta los hombros. Si quieres, abro el Núcleo y te guío con voz mientras la esfera respira contigo. ¿Empezamos?`
  }
];

function respuestaGenerica({ nombre, modulo }) {
  return `Te sigo, ${nombre}. Para darte algo útil y no relleno, dime si esto es (1) una decisión que tienes que tomar, (2) un problema que quieres resolver o (3) algo que necesitas estudiar. Con eso te armo un plan de tres pasos. Mientras tanto, el módulo ${modulo} puede guardar el contexto.`;
}

/**
 * Genera una respuesta local.
 * @param {object} opciones { mensaje, nombre, modulo }
 * @returns {{ texto: string, intencion: string, local: true }}
 */
export function responderLocal({ mensaje, nombre = "amigo", modulo = "Panel Principal" }) {
  const limpio = sinTildes(mensaje).trim();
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
      texto: `Buena pregunta, ${contexto.nombre}. Para responderla con precisión necesito dos datos: el contexto exacto y qué resultado quieres obtener. Si te parece, la dividimos en una respuesta corta (lo esencial) y un ejemplo aplicado a tu caso. ¿Me das ese contexto?`,
      intencion: "pregunta",
      local: true
    };
  }

  return { texto: respuestaGenerica(contexto), intencion: "general", local: true };
}
