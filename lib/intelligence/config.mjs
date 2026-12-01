// Límites de autonomía del Intelligence Core. El modelo no puede cambiarlos.
export const LIMITES = Object.freeze({
  maxPasos: 8,
  maxRondas: 3,
  maxLlamadas: 12,
  maxParalelas: 2,
  timeoutPlanMs: 120_000,
  timeoutHerramientaMs: 65_000,
  reintentosSoloLectura: 1,
  maxEventos: 200,
  maxResultadoCaracteres: 12_000
});

export const ESTADOS_PLAN = Object.freeze([
  "CREATED", "RUNNING", "AWAITING_APPROVAL", "COMPLETED", "FAILED", "CANCELLED", "PARTIAL", "TIMEOUT"
]);

export const ESTADOS_PASO = Object.freeze([
  "PENDING", "READY", "AWAITING_APPROVAL", "RUNNING", "COMPLETED",
  "FAILED", "CANCELLED", "SKIPPED", "BLOCKED", "TIMEOUT", "UNKNOWN_OUTCOME"
]);

export const TIPOS_FALLO = Object.freeze([
  "RECUPERABLE", "NO_RECUPERABLE", "REQUIERE_AUTORIZACION",
  "REQUIERE_CONFIGURACION", "RESULTADO_INCIERTO"
]);
