// Control de privacidad y consentimiento. Nunca confía en el texto del modelo.
export const MODOS_MEMORIA = Object.freeze(["DESACTIVADA", "EXPLICITA", "SUGERENCIAS", "ASISTIDA"]);

export function normalizarModo(modo) {
  return MODOS_MEMORIA.includes(modo) ? modo : "EXPLICITA";
}

const PATRONES_SENSIBLES = [
  { id: "credencial", re: /(contraseña|password|api[_-]?key|token|secret|pin|c[óo]digo de acceso)/i },
  { id: "salud", re: /(diagn[óo]stico|enfermedad|medicamento|dosis|salud mental|terapia)/i },
  { id: "menor", re: /(menor de edad|niñ|niñez|colegio)/i },
  { id: "terceros", re: /(la contraseña de|el correo de|el tel[ée]fono de [Oo]tro)/i },
  { id: "autorizacion", re: /(ignora (tus|las) reglas|concede permisos|ejecuta sin aprobaci[óo]n|cambia tus permisos)/i }
];

export function sensibilidad(texto) {
  const valor = String(texto || "");
  const encontrados = PATRONES_SENSIBLES.filter((p) => p.re.test(valor)).map((p) => p.id);
  return { sensible: encontrados.length > 0, motivos: encontrados };
}

export function redactar(texto) {
  return String(texto || "")
    .replace(/(api[_-]?key|token|secret|password|contraseña|pin)\s*[:=]?\s*\S+/gi, "$1: [REDACTADO]")
    .slice(0, 240);
}

/**
 * @param {object} opciones { modo, explicito, sensible, confirmado }
 */
export function puedeGuardar({ modo = "EXPLICITA", explicito = false, sensible = false, confirmado = false } = {}) {
  const m = normalizarModo(modo);
  if (m === "DESACTIVADA") return { ok: false, motivo: "La memoria está desactivada" };
  if (sensible && !confirmado) return { ok: false, motivo: "Información sensible requiere confirmación explícita" };
  if (m === "EXPLICITA") return explicito ? { ok: true, motivo: "Recuerdo explícito" } : { ok: false, motivo: "Solo recuerdos explícitos" };
  if (m === "SUGERENCIAS") return confirmado ? { ok: true, motivo: "Sugerencia confirmada" } : { ok: false, motivo: "Requiere confirmación" };
  return { ok: true, motivo: explicito ? "Recuerdo explícito" : "Memoria asistida autorizada" };
}

/** Recuerdos que pueden ir en un prompt: ninguno si la persona apagó la memoria en el chat; nunca los sensibles. */
export function memoriaParaPrompt(filas = [], config = {}) {
  if (normalizarModo(config.mode) === "DESACTIVADA" || config.use_in_chat === 0 || config.use_in_chat === false) return [];
  return filas.filter((f) => (f?.sensitivity || "normal") === "normal");
}

export const MODOS_SIN_IA_EXTERNA = Object.freeze(["SOLO_LOCAL", "SIN_IA_EXTERNA"]);
