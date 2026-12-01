// ==========================================================
// lib/universal.mjs · Buscador único de SELAH
// Une notas, recuerdos, tareas, acciones y fuentes públicas en
// una sola respuesta. Cada resultado dice de dónde viene.
// Las dependencias se inyectan para poder probarlo sin red.
// ==========================================================

const INTERNAS = [
  { tabla: "notes", titulo: "title", texto: "body", tipo: "nota", fuente: "Este equipo", destino: { modulo: "acompanamiento", tab: "conocimientos" } },
  { tabla: "memory", titulo: "clave", texto: "valor", tipo: "recuerdo", fuente: "Este equipo", destino: { modulo: "acompanamiento", tab: "memoria" } },
  { tabla: "tasks", titulo: "title", texto: "title", tipo: "tarea", fuente: "Este equipo", destino: { modulo: "productividad", tab: "metas" } },
  { tabla: "biblioteca", titulo: "titulo", texto: "texto", tipo: "biblioteca", fuente: "Biblioteca offline", destino: { modulo: "actualidad", tab: "biblioteca" } }
];

export async function buscarUniversal({ q, userId, deps }) {
  const texto = String(q || "").replace(/\s+/g, " ").trim().slice(0, 120);
  if (texto.length < 2) {
    return { ok: false, error: "Escribe al menos 2 caracteres.", resultados: [] };
  }

  const resultados = [];
  const errores = [];
  const patron = `%${texto}%`;

  for (const fuente of INTERNAS) {
    try {
      const filas = deps.all(
        `SELECT id, ${fuente.titulo} AS titulo, ${fuente.texto} AS texto
           FROM ${fuente.tabla}
          WHERE user_id = ? AND (${fuente.titulo} LIKE ? OR ${fuente.texto} LIKE ?)
          ORDER BY id DESC LIMIT 5`,
        userId, patron, patron
      );
      for (const fila of filas) {
        resultados.push({
          tipo: fuente.tipo,
          titulo: String(fila.titulo || "").slice(0, 120),
          texto: String(fila.texto || "").slice(0, 220),
          fuente: fuente.fuente || "Este equipo",
          fecha: null,
          local: true,
          destino: fuente.destino
        });
      }
    } catch (error) {
      errores.push(`${fuente.tabla}: ${error.message}`);
    }
  }

  const accion = deps.detectarIntento(texto);
  if (accion) {
    resultados.push({
      tipo: "accion",
      titulo: accion.resumen,
      texto: "Se ejecutará después de tu aprobación en el chat.",
      fuente: "SELAH",
      fecha: null,
      local: true,
      consulta: texto
    });
  }

  try {
    const noticias = await deps.obtenerNoticias({ tema: texto, limite: 3 });
    for (const noticia of noticias.items || []) {
      resultados.push({
        tipo: "noticia",
        titulo: String(noticia.titulo || "").slice(0, 160),
        texto: noticia.fuente || "Google News",
        fuente: "Google News",
        fecha: noticia.fecha || null,
        local: false,
        enlace: noticia.enlace || "",
        destino: { modulo: "actualidad", tab: "noticias" }
      });
    }
  } catch (error) {
    errores.push(`Noticias: ${error.message}`);
  }

  try {
    const respuesta = await deps.buscarInteligente(texto);
    if (respuesta.ok && respuesta.texto) {
      resultados.push({
        tipo: respuesta.tipo === "resumen" ? "wikipedia" : "noticia",
        titulo: String(respuesta.titulo || texto).slice(0, 160),
        texto: String(respuesta.texto).slice(0, 300),
        fuente: respuesta.fuente || "Wikipedia",
        fecha: null,
        local: false,
        enlace: respuesta.enlace || "",
        destino: { modulo: "actualidad", tab: "buscar" }
      });
    }
  } catch (error) {
    errores.push(`Búsqueda: ${error.message}`);
  }

  return { ok: true, resultados: resultados.slice(0, 20), errores };
}
