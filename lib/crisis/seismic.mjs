// Seismic Intelligence: filtros y distancia documentada; sin predicción.
import { distanciaAproximadaKm } from "./normalizer.mjs";

export function filtrarSismos(sismos = [], { minMagnitud = 0, min = null, desde = null, hasta = null, texto = null, limite = 20 } = {}) {
  const umbral = Number(min ?? minMagnitud ?? 0);
  return sismos.filter((s) => {
    const mag = Number(s.magnitud);
    if (Number.isFinite(mag) && mag < umbral) return false;
    const t = Date.parse(s.hora || "");
    if (desde && Number.isFinite(t) && t < Date.parse(desde)) return false;
    if (hasta && Number.isFinite(t) && t > Date.parse(hasta)) return false;
    if (texto && !String(s.lugar || "").toLowerCase().includes(String(texto).toLowerCase())) return false;
    return true;
  }).slice(0, Math.max(1, Math.min(100, Number(limite) || 20)));
}

export function enriquecerDistancia(sismos = [], referencia = null) {
  if (!referencia || !Number.isFinite(Number(referencia.lat)) || !Number.isFinite(Number(referencia.lon))) {
    return sismos.map((s) => ({ ...s, distanciaKm: null }));
  }
  return sismos.map((s) => ({
    ...s,
    distanciaKm: distanciaAproximadaKm(referencia.lat, referencia.lon, s.lat, s.lon)
  }));
}

export function resumenSismico(sismos = [], referencia = null) {
  const lista = enriquecerDistancia(sismos, referencia);
  return {
    tipo: "REGISTROS_REALES_O_FUENTE_NO_DISPONIBLE",
    total: lista.length,
    maximaMagnitud: lista.reduce((m, s) => Math.max(m, Number(s.magnitud) || 0), 0) || null,
    eventos: lista,
    nota: "La distancia al epicentro NO determina por sí sola el riesgo. Magnitud no es intensidad. No se predicen sismos."
  };
}
