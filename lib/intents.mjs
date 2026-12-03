// ==========================================================
// lib/intents.mjs · Intenciones accionables de SELAH
// Detecta órdenes en lenguaje natural y las ejecuta con
// dependencias inyectadas (fácil de probar y sin efectos ocultos).
// Toda acción sensible pasa por aprobación en el chat.
// ==========================================================

const APPS = {
  "bloc de notas": "notepad", notepad: "notepad",
  calculadora: "calc", calc: "calc",
  explorador: "explorer", "explorador de archivos": "explorer",
  chrome: "chrome", edge: "edge", "google chrome": "chrome", "microsoft edge": "edge",
  "visual studio code": "vscode", vscode: "vscode", "vs code": "vscode",
  paint: "pintar", pintar: "pintar"
};

export function detectarIntento(mensaje) {
  const texto = String(mensaje || "").replace(/\s+/g, " ").trim();

  const abrir = texto.match(/^abre\s+(.+)$/i);
  if (abrir) {
    const nombre = abrir[1].trim().toLowerCase().replace(/[.!?]+$/, "");
    const id = APPS[nombre];
    if (!id) return null;
    return { tipo: "abrir_app", params: { id }, resumen: `Abrir ${nombre}.` };
  }

  const tarea = texto.match(/^(?:crea|agrega|añade)\s+(?:una\s+)?tarea\s*[: ]\s*(.+)$/i)
    || texto.match(/^recuérdame hacer\s+(.+)$/i);
  if (tarea) {
    const titulo = tarea[1].trim().replace(/[.!?]+$/, "").slice(0, 160);
    if (!titulo) return null;
    return { tipo: "crear_tarea", params: { titulo }, resumen: `Crear la tarea «${titulo}».` };
  }

  const nota = texto.match(/^(?:guarda|anota)\s+(?:una\s+)?nota\s*[: ]\s*(.+)$/i);
  if (nota) {
    const titulo = nota[1].trim().replace(/[.!?]+$/, "").slice(0, 120);
    if (!titulo) return null;
    return { tipo: "crear_nota", params: { titulo, cuerpo: titulo }, resumen: `Guardar la nota «${titulo}».` };
  }

  const telegram = texto.match(/^(?:telegram\s*[: ]|envía(?: un)? mensaje (?:por|de) telegram\s*[: ])\s*(.+)$/i);
  if (telegram) {
    const mensajeEnviar = telegram[1].trim().slice(0, 3000);
    if (!mensajeEnviar) return null;
    return {
      tipo: "mensaje_telegram",
      params: { texto: mensajeEnviar },
      resumen: `Enviar por Telegram: «${mensajeEnviar.slice(0, 90)}».`
    };
  }

  if (/^(?:clima|pronóstico del tiempo|tiempo)\b/i.test(texto)) {
    return { tipo: "clima", params: {}, resumen: "Consultar el clima actual." };
  }
  if (/^noticias\b/i.test(texto)) {
    return { tipo: "noticias", params: {}, resumen: "Leer las noticias más recientes." };
  }
  if (/^estado\b/i.test(texto)) {
    return { tipo: "estado", params: {}, resumen: "Mostrar el estado de tu espacio." };
  }
  return null;
}

export async function ejecutarIntento({ intento, userId, deps }) {
  const { run, ahora, abrirAplicacion, enviarTelegram, obtenerClima, obtenerNoticias, prefs, estado } = deps;

  switch (intento.tipo) {
    case "abrir_app": {
      const datos = abrirAplicacion(intento.params.id);
      return { ejecutado: true, texto: `Listo, abrí ${datos.nombre}.` };
    }
    case "crear_tarea": {
      const titulo = intento.params.titulo;
      run("INSERT INTO tasks (user_id, title, priority, created_at) VALUES (?, ?, 'media', ?)", userId, titulo, ahora());
      return { ejecutado: true, texto: `Tarea agregada: ${titulo}.` };
    }
    case "crear_nota": {
      const { titulo, cuerpo } = intento.params;
      run("INSERT INTO notes (user_id, title, body, created_at) VALUES (?, ?, ?, ?)", userId, titulo, cuerpo, ahora());
      return { ejecutado: true, texto: `Nota guardada: ${titulo}.` };
    }
    case "mensaje_telegram": {
      await enviarTelegram(intento.params.texto, "");
      return { ejecutado: true, texto: "Mensaje enviado por Telegram." };
    }
    case "clima": {
      const datos = await obtenerClima(prefs.lat, prefs.lon);
      const actual = datos.actual || {};
      const temp = actual.temperature_2m;
      const lluvia = actual.precipitation;
      const texto = temp === undefined
        ? "No pude leer el clima ahora mismo."
        : `Ahora hay ${temp} °C y ${lluvia ?? 0} mm de lluvia en tu zona.`;
      return { ejecutado: true, texto };
    }
    case "noticias": {
      const datos = await obtenerNoticias({ limite: 3 });
      const texto = (datos.items || []).map((n) => n.titulo).join(". ");
      return { ejecutado: true, texto: texto ? `Titulares: ${texto}.` : "No hay titulares disponibles ahora." };
    }
    case "estado": {
      const datos = estado(userId);
      return {
        ejecutado: true,
        texto: `Tienes ${datos.mensajes} mensajes, ${datos.metas} tareas y ${datos.notas} notas guardadas en este equipo.`
      };
    }
    default:
      return { ejecutado: false, texto: "No reconocí esa acción." };
  }
}
