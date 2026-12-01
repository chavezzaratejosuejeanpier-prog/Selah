// Contrato común de eventos. Conserva escalas originales y separa fechas.
import crypto from "node:crypto";

export function normalizarEvento({ sourceId = null, eventType = "desconocido", title = "", description = "", eventTime = null, publishedAt = null, location = null, latitude = null, longitude = null, severityOriginal = null, status = "INFORMACION", sourceUrl = null, simulated = false, retrievedAt = null, ahoraMs = Date.now() } = {}) {
  const lat = latitude === null || latitude === "" ? null : Number(latitude);
  const lon = longitude === null || longitude === "" ? null : Number(longitude);
  const latOk = lat === null || (Number.isFinite(lat) && lat >= -90 && lat <= 90);
  const lonOk = lon === null || (Number.isFinite(lon) && lon >= -180 && lon <= 180);
  return {
    id: crypto.createHash("sha1").update(`${sourceId}|${eventType}|${title}|${eventTime || publishedAt || ""}`).digest("hex").slice(0, 16),
    source_id: sourceId,
    event_type: String(eventType).slice(0, 60),
    title: String(title).slice(0, 200),
    description: String(description).slice(0, 1000),
    event_time: eventTime || null,
    published_at: publishedAt || null,
    retrieved_at: retrievedAt || new Date(ahoraMs).toISOString(),
    location: location ? String(location).slice(0, 160) : null,
    latitude: latOk ? lat : null,
    longitude: lonOk ? lon : null,
    geographic_scope: location ? "local" : "no-especificado",
    severity_original: severityOriginal ? String(severityOriginal).slice(0, 80) : null,
    status: String(status).slice(0, 60),
    source_url: sourceUrl || null,
    expires_at: null,
    data_quality: latOk && lonOk && (eventTime || publishedAt) ? "BASICA" : "INCOMPLETA",
    is_simulated: Boolean(simulated),
    coordenadas_validas: latOk && lonOk
  };
}

export function deduplicar(eventos = []) {
  const vistos = new Set();
  return eventos.filter((e) => {
    if (vistos.has(e.id)) return false;
    vistos.add(e.id);
    return true;
  });
}

export function estadoVigencia(evento, { ahoraMs = Date.now(), antiguoMs = 3600000, vencidoMs = 86400000 } = {}) {
  const referencia = Date.parse(evento.event_time || evento.published_at || "");
  if (!Number.isFinite(referencia)) return { estado: "FECHA_DESCONOCIDA", antiguedadMs: null };
  const antiguedad = Math.max(0, ahoraMs - referencia);
  if (evento.expires_at && Date.parse(evento.expires_at) <= ahoraMs) return { estado: "VENCIDO", antiguedadMs: antiguedad };
  if (antiguedad > vencidoMs) return { estado: "DATOS_ANTIGUOS", antiguedadMs: antiguedad };
  if (antiguedad > antiguoMs) return { estado: "ACTUALIZAR", antiguedadMs: antiguedad };
  return { estado: "RECIENTE", antiguedadMs: antiguedad };
}

export function distanciaAproximadaKm(lat1, lon1, lat2, lon2) {
  if (![lat1, lon1, lat2, lon2].every((n) => Number.isFinite(Number(n)))) return null;
  const R = 6371;
  const rad = (x) => x * Math.PI / 180;
  const dLat = rad(Number(lat2) - Number(lat1));
  const dLon = rad(Number(lon2) - Number(lon1));
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(Number(lat1))) * Math.cos(rad(Number(lat2))) * Math.sin(dLon / 2) ** 2;
  return Number((2 * R * Math.asin(Math.sqrt(a))).toFixed(1));
}
