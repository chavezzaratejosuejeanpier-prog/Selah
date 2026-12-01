// Registro de fuentes. Solo se declaran endpoints ya implementados y verificados en el código.
export const FUENTES = Object.freeze([
  { id: "open-meteo", nombre: "Open-Meteo", institucion: "Open-Meteo", url: "https://open-meteo.com/", tipo: "meteorología", cobertura: "global", formato: "JSON", frecuencia: "no declarada por la fuente en esta integración", timeoutMs: 15000, estado: "DISPONIBLE", dependencia: "lib/providers.mjs", limites: "sin clave; uso público", notas: "Pronóstico y observaciones; no equivale a aviso oficial." },
  { id: "usgs", nombre: "USGS Earthquake Hazards", institucion: "USGS", url: "https://earthquake.usgs.gov/", tipo: "sismicidad", cobertura: "internacional", formato: "GeoJSON", frecuencia: "feed diario", timeoutMs: 15000, estado: "DISPONIBLE", dependencia: "lib/providers.mjs", limites: "sin clave", notas: "Magnitud ≠ intensidad; no predice sismos." },
  { id: "noaa-ptwc", nombre: "NOAA / NWS / PTWC / NTWC", institucion: "NOAA", url: "https://www.tsunami.gov/", tipo: "tsunami", cobertura: "internacional", formato: "JSON/Atom", frecuencia: "según boletín", timeoutMs: 12000, estado: "DISPONIBLE", dependencia: "lib/providers.mjs", limites: "sin clave", notas: "Los boletines internacionales no son necesariamente aplicables a Perú." },
  { id: "openstreetmap", nombre: "OpenStreetMap", institucion: "OpenStreetMap", url: "https://www.openstreetmap.org/", tipo: "cartografía", cobertura: "global", formato: "teselas PNG", frecuencia: "no declarada", timeoutMs: 15000, estado: "DISPONIBLE", dependencia: "lib/providers.mjs", limites: "respetar atribución y condiciones de uso", notas: "Mapa base, no mapa oficial de riesgo." },
  { id: "google-news", nombre: "Google News RSS", institucion: "Google", url: "https://news.google.com/", tipo: "titulares", cobertura: "español", formato: "RSS", frecuencia: "no declarada", timeoutMs: 12000, estado: "DISPONIBLE", dependencia: "lib/providers.mjs", limites: "sin clave", notas: "Titulares, no boletines oficiales." },
  { id: "wikipedia", nombre: "Wikipedia", institucion: "Wikimedia", url: "https://es.wikipedia.org/", tipo: "contexto general", cobertura: "global", formato: "JSON", frecuencia: "no declarada", timeoutMs: 9000, estado: "DISPONIBLE", dependencia: "lib/providers.mjs", limites: "sin clave", notas: "No fuente oficial de emergencias." },
  { id: "senamhi", nombre: "SENAMHI", institucion: "SENAMHI Perú", url: null, tipo: "meteorología nacional", cobertura: "Perú", formato: "sin integrar", frecuencia: "no verificada", timeoutMs: null, estado: "NO_DISPONIBLE", dependencia: "sin integración", limites: "requiere verificar condiciones de acceso", notas: "No se inventa endpoint ni se afirma API pública." },
  { id: "igp", nombre: "IGP", institucion: "Instituto Geofísico del Perú", url: null, tipo: "sismicidad nacional", cobertura: "Perú", formato: "sin integrar", frecuencia: "no verificada", timeoutMs: null, estado: "NO_DISPONIBLE", dependencia: "sin integración", limites: "requiere verificar condiciones de acceso", notas: "No se afirma integración oficial." },
  { id: "indeci", nombre: "INDECI", institucion: "INDECI Perú", url: null, tipo: "emergencias nacional", cobertura: "Perú", formato: "sin integrar", frecuencia: "no verificada", timeoutMs: null, estado: "NO_DISPONIBLE", dependencia: "sin integración", limites: "requiere verificar condiciones", notas: "No se emiten alertas propias." },
  { id: "cenepred", nombre: "CENEPRED / SIGRID", institucion: "CENEPRED Perú", url: null, tipo: "riesgo nacional", cobertura: "Perú", formato: "sin integrar", frecuencia: "no verificada", timeoutMs: null, estado: "NO_DISPONIBLE", dependencia: "sin integración", limites: "requiere verificar acceso", notas: "No se dibujan zonas de riesgo propias." },
  { id: "dhnameh", nombre: "Dirección de Hidrografía y Navegación", institucion: "Marina de Guerra del Perú", url: null, tipo: "tsunami nacional", cobertura: "Perú", formato: "sin integrar", frecuencia: "no verificada", timeoutMs: null, estado: "NO_DISPONIBLE", dependencia: "sin integración", limites: "requiere verificar acceso", notas: "Sin boletines nacionales integrados." },
  { id: "ana", nombre: "ANA", institucion: "Autoridad Nacional del Agua", url: null, tipo: "hidrología nacional", cobertura: "Perú", formato: "sin integrar", frecuencia: "no verificada", timeoutMs: null, estado: "NO_DISPONIBLE", dependencia: "sin integración", limites: "requiere verificar acceso", notas: "Sin niveles de río ni caudales." },
  { id: "coen", nombre: "COEN", institucion: "COEN Perú", url: null, tipo: "emergencias nacional", cobertura: "Perú", formato: "sin integrar", frecuencia: "no verificada", timeoutMs: null, estado: "NO_DISPONIBLE", dependencia: "sin integración", limites: "requiere verificar acceso", notas: "No se contacta automáticamente." },
  { id: "cisa", nombre: "CISA KEV", institucion: "CISA", url: "https://www.cisa.gov/", tipo: "ciberseguridad", cobertura: "global", formato: "JSON", frecuencia: "catálogo", timeoutMs: 20000, estado: "DISPONIBLE", dependencia: "lib/providers.mjs", limites: "sin clave", notas: "No es fuente de emergencias físicas." }
]);

export function crearRegistroFuentes({ ahora = Date.now } = {}) {
  const memorias = new Map();
  function listar() {
    return FUENTES.map((f) => ({ ...f, ultimaConsulta: memorias.get(f.id)?.consulta || null, ultimoEstado: memorias.get(f.id)?.estado || f.estado }));
  }
  function obtener(id) { return listar().find((f) => f.id === String(id || "")) || null; }
  function registrarConsulta(id, { estado = "DISPONIBLE", fechaDato = null, eventos = 0 } = {}) {
    memorias.set(String(id), { consulta: new Date(ahora()).toISOString(), estado, fechaDato, eventos });
    return obtener(id);
  }
  function estadoGeneral() {
    const lista = listar();
    return {
      total: lista.length,
      disponibles: lista.filter((f) => f.estado === "DISPONIBLE").length,
      noDisponibles: lista.filter((f) => f.estado === "NO_DISPONIBLE").map((f) => f.id),
      nota: "Las fuentes NO_DISPONIBLE no tienen integración verificada."
    };
  }
  return { listar, obtener, registrarConsulta, estadoGeneral };
}
