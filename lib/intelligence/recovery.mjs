// Clasificación de fallos y decisiones de recuperación conservadoras.
import { TIPOS_FALLO } from "./config.mjs";

export function clasificarFallo(error, { respuesta = null, disponible = true } = {}) {
  const texto = String(error?.message || error || "").toLowerCase();
  if (!disponible) return { tipo: "REQUIERE_CONFIGURACION", detalle: "Herramienta no disponible" };
  if (/abort|cancel|timeout|tiempo|etimedout/.test(texto)) return { tipo: "RECUPERABLE", detalle: "Operación cancelada o agotó el tiempo" };
  if (/401|403|autentic|api key|token/.test(texto)) return { tipo: "REQUIERE_CONFIGURACION", detalle: "Credencial rechazada" };
  if (/429|límite|limite/.test(texto)) return { tipo: "RECUPERABLE", detalle: "Límite de solicitudes" };
  if (respuesta && respuesta.ok === false && !respuesta.error) return { tipo: "RESULTADO_INCIERTO", detalle: "La herramienta no confirmó el resultado" };
  if (/red|network|fetch|econn|offline|sin conexión/.test(texto)) return { tipo: "RECUPERABLE", detalle: "Sin conexión" };
  return { tipo: "NO_RECUPERABLE", detalle: String(error?.message || "Fallo no recuperable").slice(0, 200) };
}

/** Solo se reintenta una consulta de solo lectura, una vez. */
export function decidirRecuperacion({ fallo, paso = {}, reintentos = 0, limites }) {
  const maximo = limites?.reintentosSoloLectura ?? 1;
  const soloLectura = paso.riesgo === "READ_ONLY";
  if (fallo.tipo === "REQUIERE_AUTORIZACION") return { accion: "AUTORIZAR", motivo: fallo.detalle };
  if (fallo.tipo === "REQUIERE_CONFIGURACION") return { accion: "BLOQUEAR", motivo: fallo.detalle };
  if (soloLectura && fallo.tipo === "RECUPERABLE" && reintentos < maximo) {
    return { accion: "REINTENTAR", motivo: `Reintento ${reintentos + 1}/${maximo} de consulta de solo lectura` };
  }
  if (fallo.tipo === "RESULTADO_INCIERTO") return { accion: "INFORMAR", motivo: "No se puede afirmar que la acción se completó" };
  if (soloLectura) return { accion: "OMITIR", motivo: fallo.detalle };
  return { accion: "BLOQUEAR", motivo: fallo.detalle };
}

export function estadosFallo() {
  return [...TIPOS_FALLO];
}
