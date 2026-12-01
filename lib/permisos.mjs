// ==========================================================
// lib/permisos.mjs · Modo invitado y bloqueo por inactividad
// Reglas pequeñas y puras, usadas por el servidor y probables
// sin levantar la aplicación.
// ==========================================================

import { autorizar } from "./capacidades.mjs";

/** Compatibilidad: el invitado puede leer, salvo datos administrativos o exportables. */
export function puedeInvitado(metodo, ruta) {
  return autorizar("invitado", metodo, ruta);
}

/** minutes = 0 desactiva el bloqueo. Fecha inválida nunca bloquea. */
export function sesionInactiva(ultimaActividad, ahoraMs, minutos) {
  const limite = Number(minutos);
  if (!Number.isFinite(limite) || limite <= 0) return false;
  const ultima = Date.parse(String(ultimaActividad || ""));
  if (!Number.isFinite(ultima)) return false;
  return ahoraMs - ultima > limite * 60_000;
}
