// Narrador operativo: resume sin leer JSON ni cadenas de pensamiento.
function primerasFrases(texto, maximo = 2, longitud = 220) {
  const limpio = String(texto || "").trim();
  if (!limpio) return "";
  if (limpio.startsWith("{") || limpio.startsWith("[")) return "Tengo el resultado disponible en pantalla.";
  const frases = limpio.split(/(?<=[.!?])\s+/).slice(0, maximo).join(" ");
  if (frases.length <= longitud) return frases;
  const corte = frases.lastIndexOf(" ", longitud);
  return frases.slice(0, corte > longitud * 0.6 ? corte : longitud).trimEnd() + "…";
}

export function narrarRespuesta({ respuesta = "", documento = false, modo = "equilibrado", estado = "SUCCESS", error = "" } = {}) {
  if (estado === "ERROR" || error) return `No pude completar la acción. ${primerasFrases(error || respuesta, 1, 100)}`.trim();
  if (documento) return "El documento está listo y disponible para descargar.";
  if (modo === "sin-voz") return "";
  if (modo === "solo-resultados") return primerasFrases(respuesta, 1, 120);
  if (modo === "breve") return primerasFrases(respuesta, 1, 140);
  return primerasFrases(respuesta, modo === "detallado" ? 3 : 2, modo === "detallado" ? 300 : 220);
}

/** Devuelve null cuando el evento no merece interrumpir la narración. */
export function narrarEvento(evento = {}, { modo = "breve", planActivo = null } = {}) {
  if (modo === "sin-voz" || modo === "solo-resultados") return null;
  switch (evento.tipo) {
    case "plan.created":
    case "plan.started":
      return modo === "detallado" ? "He preparado un plan de trabajo." : "Comenzando.";
    case "approval.required":
      return "Se requiere tu autorización para continuar.";
    case "step.failed":
      return "Una parte de la tarea falló. Revisa el detalle en pantalla.";
    case "plan.cancelled":
      return "Plan cancelado. Los pasos pendientes no se ejecutaron.";
    case "plan.completed":
      return "La tarea terminó. El resultado está disponible.";
    case "plan.failed":
      return "La tarea no se completó. Revisa el detalle en pantalla.";
    default:
      return null;
  }
}
