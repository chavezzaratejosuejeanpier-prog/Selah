// Capacidades por proveedor/modelo. No se asume soporte universal.
export const CAPACIDADES = Object.freeze([
  "TEXT_GENERATION", "STRUCTURED_OUTPUT", "FUNCTION_CALLING", "VISION", "EMBEDDINGS",
  "STREAMING", "SPEECH_TO_TEXT", "TEXT_TO_SPEECH", "LOCAL_EXECUTION"
]);

export const ESTADOS_CAPACIDAD = Object.freeze([
  "SOPORTADO", "NO_SOPORTADO", "DESCONOCIDO", "IMPLEMENTADO_SIN_VALIDAR", "VERIFICADO"
]);

const matriz = {
  gemini: { TEXT_GENERATION: "IMPLEMENTADO_SIN_VALIDAR", STRUCTURED_OUTPUT: "IMPLEMENTADO_SIN_VALIDAR", FUNCTION_CALLING: "IMPLEMENTADO_SIN_VALIDAR", VISION: "IMPLEMENTADO_SIN_VALIDAR", EMBEDDINGS: "DESCONOCIDO", STREAMING: "DESCONOCIDO" },
  openai: { TEXT_GENERATION: "IMPLEMENTADO_SIN_VALIDAR", STRUCTURED_OUTPUT: "DESCONOCIDO", FUNCTION_CALLING: "DESCONOCIDO", VISION: "DESCONOCIDO" },
  anthropic: { TEXT_GENERATION: "IMPLEMENTADO_SIN_VALIDAR", STRUCTURED_OUTPUT: "DESCONOCIDO", FUNCTION_CALLING: "DESCONOCIDO", VISION: "DESCONOCIDO" },
  "github-models": { TEXT_GENERATION: "IMPLEMENTADO_SIN_VALIDAR", FUNCTION_CALLING: "DESCONOCIDO" },
  ollama: { TEXT_GENERATION: "NO_SOPORTADO", EMBEDDINGS: "NO_SOPORTADO", FUNCTION_CALLING: "DESCONOCIDO" },
  "local-rules": { TEXT_GENERATION: "VERIFICADO", FUNCTION_CALLING: "NO_SOPORTADO", LOCAL_EXECUTION: "VERIFICADO" },
  elevenlabs: { TEXT_TO_SPEECH: "IMPLEMENTADO_SIN_VALIDAR" },
  "local-voice": { SPEECH_TO_TEXT: "NO_SOPORTADO", TEXT_TO_SPEECH: "NO_SOPORTADO" },
  "local-ocr": { OCR: "NO_SOPORTADO" }
};

export function crearCapabilities() {
  function paraProveedor(id) {
    const datos = matriz[String(id)] || {};
    return CAPACIDADES.map((capacidad) => ({
      proveedor: id,
      capacidad,
      estado: datos[capacidad] || "DESCONOCIDO"
    }));
  }
  function soporta(id, capacidad) {
    return ["SOPORTADO", "VERIFICADO", "IMPLEMENTADO_SIN_VALIDAR"].includes(
      (matriz[String(id)] || {})[capacidad] || "DESCONOCIDO"
    );
  }
  return { paraProveedor, soporta, capacidades: CAPACIDADES, estados: ESTADOS_CAPACIDAD };
}
