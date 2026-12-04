// Registro centralizado de conectores. Los estados son configuración, no verificación.
export const ESTADOS = Object.freeze([
  "NO_CONFIGURADO", "CONFIGURADO", "DISPONIBLE", "PENDIENTE_VALIDACION",
  "ERROR_AUTENTICACION", "LIMITE_ALCANZADO", "SIN_CONEXION", "NO_DISPONIBLE", "DESHABILITADO"
]);

const conector = (datos) => ({
  categoria: "general", dependencias: [], credenciales: [], capacidades: [],
  permisos: ["usuario"], offline: false, datos: "no-confidenciales", limite: null,
  timeoutMs: 15000, cancelable: false, coste: "DESCONOCIDO", verificable: false,
  desconexion: "sin sesión persistente", ...datos
});

export const CONECTORES = Object.freeze([
  conector({ id: "gemini", nombre: "Google Gemini", categoria: "ia", proveedor: "Google", url: "https://ai.google.dev/", credenciales: ["GEMINI_API_KEY", "AI_API_KEY"], capacidades: ["TEXT_GENERATION", "STRUCTURED_OUTPUT", "FUNCTION_CALLING", "VISION"], estado: "PENDIENTE_VALIDACION", datos: "mensaje y contexto autorizado", verificable: true, desconexion: "quitar clave de .env" }),
  conector({ id: "openai", nombre: "OpenAI", categoria: "ia", proveedor: "OpenAI", url: "https://platform.openai.com/", credenciales: ["OPENAI_API_KEY"], capacidades: ["TEXT_GENERATION", "STRUCTURED_OUTPUT"], estado: "NO_CONFIGURADO", datos: "mensaje y contexto autorizado", verificable: false }),
  conector({ id: "anthropic", nombre: "Anthropic", categoria: "ia", proveedor: "Anthropic", url: "https://www.anthropic.com/", credenciales: ["ANTHROPIC_API_KEY"], capacidades: ["TEXT_GENERATION"], estado: "NO_CONFIGURADO", verificable: false }),
  conector({ id: "github-models", nombre: "GitHub Models", categoria: "ia", proveedor: "GitHub", url: "https://github.com/marketplace/models", credenciales: ["GITHUB_TOKEN"], capacidades: ["TEXT_GENERATION"], estado: "NO_CONFIGURADO", verificable: false }),
  conector({ id: "ollama", nombre: "Ollama (local)", categoria: "ia-local", proveedor: "local", url: "http://127.0.0.1:11434", credenciales: [], capacidades: ["TEXT_GENERATION", "EMBEDDINGS"], estado: "NO_DISPONIBLE", offline: true, datos: "permanece local", verificable: true, desconexion: "detener servicio local" }),
  conector({ id: "local-rules", nombre: "Núcleo local de reglas", categoria: "ia-local", proveedor: "SELAH", url: null, credenciales: [], capacidades: ["TEXT_GENERATION"], estado: "DISPONIBLE", offline: true, datos: "permanece local", verificable: true }),
  conector({ id: "elevenlabs", nombre: "ElevenLabs", categoria: "voz", proveedor: "ElevenLabs", url: "https://elevenlabs.io/", credenciales: ["ELEVENLABS_API_KEY"], capacidades: ["TEXT_TO_SPEECH"], estado: "NO_CONFIGURADO", datos: "texto a leer", verificable: false }),
  conector({ id: "local-voice", nombre: "Voz local", categoria: "voz", proveedor: "local", url: null, credenciales: [], capacidades: ["SPEECH_TO_TEXT", "TEXT_TO_SPEECH"], estado: "NO_DISPONIBLE", offline: true, datos: "permanece local" }),
  conector({ id: "local-ocr", nombre: "OCR local", categoria: "vision", proveedor: "local", url: null, credenciales: [], capacidades: ["OCR"], estado: "NO_DISPONIBLE", offline: true, datos: "permanece local" }),
  conector({ id: "telegram", nombre: "Telegram", categoria: "mensajeria", proveedor: "Telegram", url: "https://telegram.org/", credenciales: ["TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID"], capacidades: ["READ_ONLY_QUERIES"], estado: "DESHABILITADO", datos: "consultas informativas", verificable: false, desconexion: "quitar token y reiniciar" }),
  conector({ id: "gmail", nombre: "Gmail", categoria: "productividad", proveedor: "Google", url: "https://mail.google.com/", credenciales: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_REFRESH_TOKEN"], capacidades: ["READ_ONLY_QUERIES", "DRAFTS"], estado: "DESHABILITADO", permisos: ["admin"], datos: "borradores y metadatos", verificable: false }),
  conector({ id: "calendar", nombre: "Google Calendar", categoria: "productividad", proveedor: "Google", url: "https://calendar.google.com/", credenciales: ["GOOGLE_REFRESH_TOKEN"], capacidades: ["READ_ONLY_QUERIES"], estado: "DESHABILITADO", datos: "eventos autorizados", verificable: false }),
  conector({ id: "mcp", nombre: "Model Context Protocol", categoria: "extensiones", proveedor: "estándar abierto", url: "https://modelcontextprotocol.io/", credenciales: [], capacidades: ["TOOL_DISCOVERY"], estado: "DESHABILITADO", permisos: ["admin"], datos: "según servidor registrado", verificable: false }),
  conector({ id: "iot", nombre: "IoT / domótica", categoria: "dispositivos", proveedor: "local", url: null, credenciales: [], capacidades: ["READ_ONLY_QUERIES"], estado: "DESHABILITADO", permisos: ["admin"], datos: "dispositivos autorizados", verificable: false }),
  conector({ id: "openstreetmap", nombre: "OpenStreetMap", categoria: "territorio", proveedor: "OSM", url: "https://www.openstreetmap.org/", credenciales: [], capacidades: ["MAP_TILES"], estado: "DISPONIBLE", datos: "coordenadas de consulta", verificable: true }),
  conector({ id: "open-meteo", nombre: "Open-Meteo", categoria: "territorio", proveedor: "Open-Meteo", url: "https://open-meteo.com/", credenciales: [], capacidades: ["WEATHER"], estado: "DISPONIBLE", datos: "coordenadas", verificable: true }),
  conector({ id: "usgs", nombre: "USGS", categoria: "territorio", proveedor: "USGS", url: "https://earthquake.usgs.gov/", credenciales: [], capacidades: ["SEISMIC"], estado: "DISPONIBLE", datos: "ninguno", verificable: true }),
  conector({ id: "noaa-ptwc", nombre: "NOAA/PTWC", categoria: "territorio", proveedor: "NOAA", url: "https://www.tsunami.gov/", credenciales: [], capacidades: ["TSUNAMI"], estado: "DISPONIBLE", datos: "ninguno", verificable: true })
]);

export function crearConnectorRegistry({ claves = {}, ahora = Date.now } = {}) {
  const validaciones = new Map();
  function listar() {
    return CONECTORES.map((c) => {
      const configurado = c.credenciales.length ? c.credenciales.some((k) => Boolean(claves[k])) : true;
      let estado = c.estado;
      if (estado === "NO_CONFIGURADO" && configurado) estado = "CONFIGURADO";
      return {
        ...c,
        configurado,
        estado,
        ultimaValidacion: validaciones.get(c.id)?.hora || null,
        ultimoMotivo: validaciones.get(c.id)?.motivo || null
      };
    });
  }
  function obtener(id) { return listar().find((c) => c.id === String(id || "")) || null; }
  function validar(id, { estado = "DISPONIBLE", motivo = "" } = {}) {
    if (!ESTADOS.includes(estado)) return { ok: false, motivo: "Estado no válido" };
    if (!obtener(id)) return { ok: false, motivo: "Conector no registrado" };
    validaciones.set(String(id), { hora: new Date(ahora()).toISOString(), estado, motivo: String(motivo).slice(0, 160) });
    return { ok: true, ...obtener(id) };
  }
  function resumen() {
    const lista = listar();
    return {
      total: lista.length,
      porEstado: lista.reduce((acc, c) => { acc[c.estado] = (acc[c.estado] || 0) + 1; return acc; }, {}),
      configureLas: lista.filter((c) => c.configurado).map((c) => c.id),
      verificadas: [...validaciones.keys()],
      nota: "Configurado no significa verificado: la clave existe, pero aún no respondió a una prueba."
    };
  }
  return { listar, obtener, validar, resumen, estados: ESTADOS };
}
