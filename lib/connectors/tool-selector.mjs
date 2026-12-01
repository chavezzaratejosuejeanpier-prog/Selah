// Selección contextual de herramientas antes del modelo; NO sustituye permisos.
const REGLAS = {
  clima: ["clima", "lluvia", "temperatura", "weather", "meteorolog"],
  territorio: ["sismo", "tsunami", "mapa", "territorio", "riesgo", "alerta"],
  academia: ["estudi", "curso", "examen", "tarea", "flashcard", "repaso", "evaluacion", "tutor"],
  bienestar: ["habito", "dormi", "sueno", "respir", "diario", "ánimo", "animo", "bienestar"],
  productividad: ["meta", "agenda", "proyecto", "documento", "informe", "calendario", "reporte"],
  sistema: ["computadora", "sistema", "cpu", "ram", "gpu", "aplicacion", "aplicación", "proceso", "volumen"],
  memoria: ["recuerda", "recuerdo", "memoria"],
  conexiones: ["proveedor", "conector", "gemini", "ollama", "conexion", "integracion"],
  crisis: ["crisis", "emergencia", "simulacro", "directorio"]
};

export function seleccionarHerramientas({
  objetivo = "", herramientas = new Map(), rol = "usuario", modulo = "", maximo = 12,
  ahoraMs = Date.now
} = {}) {
  const inicio = Date.now();
  const texto = `${objetivo} ${modulo}`.toLowerCase();
  const categorias = new Set();
  for (const [categoria, palabras] of Object.entries(REGLAS)) {
    if (palabras.some((p) => texto.includes(p))) categorias.add(categoria);
  }
  if (!categorias.size) categorias.add("productividad");
  const candidatas = [];
  for (const [id, h] of herramientas) {
    if (!h.disponible) continue;
    if (!(h.roles || ["admin", "usuario"]).includes(rol)) continue;
    if (!h.parametros || !h.descripcion) continue;
    const categoria = h.categoria || "general";
    const relevante = categorias.has(categoria) ||
      String(h.descripcion).toLowerCase().split(" ").some((p) => p.length > 4 && texto.includes(p));
    if (relevante) candidatas.push({ id, categoria, riesgo: h.riesgo || "READ_ONLY" });
  }
  const enviadas = candidatas
    .sort((a, b) => Number(a.riesgo === "READ_ONLY") < Number(b.riesgo === "READ_ONLY") ? 1 : -1)
    .slice(0, Math.max(1, Math.min(40, Number(maximo) || 12)));
  const peso = enviadas.reduce((s, h) => s + JSON.stringify(h).length, 0);
  return {
    ok: true,
    objetivo: String(objetivo).slice(0, 200),
    categorias: [...categorias],
    candidatas: candidatas.length,
    enviadas: enviadas.map((h) => h.id),
    totales: herramientas.size,
    longitudContexto: String(herramientas.size) === String(enviadas.length) ? 0 : enviadas.length,
    bytesEsquemas: peso,
    ms: Date.now() - inicio,
    nota: "La selección no concede permisos: el executor valida cada herramienta."
  };
}
