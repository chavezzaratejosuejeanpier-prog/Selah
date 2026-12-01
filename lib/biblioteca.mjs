// ==========================================================
// lib/biblioteca.mjs · Ayudas puras para la biblioteca offline
// ==========================================================

const DIA = 24 * 60 * 60 * 1000;

/** Un resumen se considera antiguo después de N días. */
export function esAntigua(iso, ahoraMs = Date.now(), dias = 7) {
  const fecha = Date.parse(String(iso || ""));
  if (!Number.isFinite(fecha)) return false;
  return ahoraMs - fecha > Math.max(0, dias) * DIA;
}

/** Valida los datos que se guardan sin salir a internet. */
export function validarEntrada(datos = {}) {
  const consulta = String(datos.consulta || "").replace(/\s+/g, " ").trim().slice(0, 120);
  const titulo = String(datos.titulo || "").replace(/\s+/g, " ").trim().slice(0, 160);
  const texto = String(datos.texto || "").trim().slice(0, 4000);
  const tipo = datos.tipo === "noticia" ? "noticia" : "wikipedia";
  const fuente = String(datos.fuente || (tipo === "noticia" ? "Google News" : "Wikipedia")).slice(0, 80);
  const enlace = String(datos.enlace || "").slice(0, 500);

  if (consulta.length < 2) return { ok: false, error: "La consulta es demasiado corta." };
  if (!titulo) return { ok: false, error: "Falta el título." };
  if (texto.length < 10) return { ok: false, error: "El texto es demasiado corto." };

  return { ok: true, valor: { consulta, titulo, texto, tipo, fuente, enlace } };
}
