// ==========================================================
// lib/aprobaciones.mjs · Aprobaciones remotas y clasificación de riesgo
// La autorización se decide en código, nunca en el modelo.
// ==========================================================
import crypto from "node:crypto";

export const RIESGO = Object.freeze({
  READ_ONLY: "READ_ONLY",
  WRITE: "WRITE",
  SYSTEM: "SYSTEM",
  EXTERNAL: "EXTERNAL",
  SENSITIVE: "SENSITIVE"
});

export const CLASIFICACION_INTENTOS = Object.freeze({
  clima: RIESGO.READ_ONLY,
  noticias: RIESGO.READ_ONLY,
  estado: RIESGO.READ_ONLY,
  crear_tarea: RIESGO.WRITE,
  crear_nota: RIESGO.WRITE,
  abrir_app: RIESGO.SYSTEM,
  mensaje_telegram: RIESGO.EXTERNAL
});

export const APROBACION_OPCIONAL = new Set([RIESGO.READ_ONLY]);

/** Intenciones permitidas por Telegram por defecto (SYSTEM queda desactivado). */
export const PERMITIDAS_TELEGRAM = Object.freeze([
  "clima", "noticias", "estado", "crear_tarea", "crear_nota", "mensaje_telegram"
]);

export function riesgoDe(tipo) {
  return CLASIFICACION_INTENTOS[tipo] || RIESGO.SENSITIVE;
}

export function requiereAprobacion(tipo) {
  return !APROBACION_OPCIONAL.has(riesgoDe(tipo));
}

export function accionPermitida(tipo, { permitirSistema = false } = {}) {
  if (PERMITIDAS_TELEGRAM.includes(tipo)) return true;
  return permitirSistema && riesgoDe(tipo) === RIESGO.SYSTEM;
}

export function crearSolicitud({ tipo, intento, userId, chatId, ahoraMs = Date.now(), vigenciaMs = 5 * 60_000 } = {}) {
  const id = crypto.randomUUID();
  return {
    id,
    tipo,
    intento,
    userId,
    chatId: String(chatId || ""),
    creada: ahoraMs,
    expira: ahoraMs + vigenciaMs,
    usada: false
  };
}

export function registrarSolicitud(pendientes, solicitud) {
  pendientes.set(solicitud.id, solicitud);
  return solicitud;
}

/** Consume una solicitud una sola vez, verificando usuario, chat y expiración. */
export function aprobarSolicitud(pendientes, id, { userId, chatId, ahoraMs = Date.now() } = {}) {
  const solicitud = pendientes.get(String(id || ""));
  if (!solicitud) return { ok: false, motivo: "ID desconocido o ya utilizado." };
  if (solicitud.expira <= ahoraMs) {
    pendientes.delete(solicitud.id);
    return { ok: false, motivo: "La autorización expiró." };
  }
  if (solicitud.userId !== userId || String(chatId || "") !== solicitud.chatId) {
    return { ok: false, motivo: "La autorización pertenece a otro usuario o chat." };
  }
  if (solicitud.usada) {
    pendientes.delete(solicitud.id);
    return { ok: false, motivo: "La autorización ya fue utilizada." };
  }
  solicitud.usada = true;
  pendientes.delete(solicitud.id);
  return { ok: true, solicitud };
}

export function cancelarSolicitud(pendientes, id, { userId, chatId } = {}) {
  const solicitud = pendientes.get(String(id || ""));
  if (!solicitud || solicitud.userId !== userId || String(chatId || "") !== solicitud.chatId) return false;
  pendientes.delete(solicitud.id);
  return true;
}

export function limpiarSolicitudes(pendientes, ahoraMs = Date.now()) {
  let eliminadas = 0;
  for (const [id, solicitud] of pendientes) {
    if (solicitud.expira <= ahoraMs) {
      pendientes.delete(id);
      eliminadas++;
    }
  }
  return eliminadas;
}
