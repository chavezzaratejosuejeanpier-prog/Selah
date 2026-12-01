// Detección conservadora de actualizaciones frente a recuerdos existentes.
import { similitudTextual } from "./deduplication.mjs";

const CAMBIO = /(ya no|ahora uso|ahora estoy|dej[ée] de|ya no estoy|cambi[ée] a|actualizo)/i;

export function detectarActualizacion(nuevo, existentes = []) {
  const contenido = nuevo.contenido || nuevo.valor || "";
  const esCambio = CAMBIO.test(contenido);
  if (!esCambio) return { tipo: "COEXISTE", candidatoId: null, confianza: 0, motivo: "Sin marcadores de cambio" };
  let mejor = null;
  for (const fila of existentes) {
    if (fila.user_id !== undefined && nuevo.user_id !== undefined && fila.user_id !== nuevo.user_id) continue;
    if (fila.category && nuevo.category && fila.category !== nuevo.category) continue;
    const similitud = similitudTextual(contenido, fila.contenido || fila.valor || "");
    if (!mejor || similitud > mejor.similitud) mejor = { fila, similitud };
  }
  if (!mejor || mejor.similitud < 0.25) {
    return { tipo: "COEXISTE", candidatoId: null, confianza: 0, motivo: "No hay candidato suficientemente parecido" };
  }
  return {
    tipo: "ACTUALIZACION",
    candidatoId: mejor.fila.id,
    confianza: Number(mejor.similitud.toFixed(3)),
    motivo: "Marcador de cambio con contenido relacionado"
  };
}

export function resolverConflicto({ detectado, confirmado = false, confianzaMinima = 0.35 } = {}) {
  if (detectado.tipo !== "ACTUALIZACION") return { accion: "CREAR", motivo: detectado.motivo };
  if (!confirmado && detectado.confianza < confianzaMinima) {
    return { accion: "CONSULTAR", motivo: "Se requiere confirmación antes de sustituir" };
  }
  return { accion: "SUPERSEDER", motivo: "Actualización confirmada" };
}
