// Ciclo de vida: archivar no es borrar; la expiración depende de vigencia explícita.
export const ESTADOS_MEMORIA = Object.freeze(["ACTIVE", "SUPERSEDED", "ARCHIVED", "EXPIRED", "DELETED"]);

const TRANSICIONES = Object.freeze({
  ACTIVE: ["SUPERSEDED", "ARCHIVED", "EXPIRED", "DELETED"],
  SUPERSEDED: ["ARCHIVED", "DELETED", "ACTIVE"],
  ARCHIVED: ["ACTIVE", "DELETED"],
  EXPIRED: ["ARCHIVED", "DELETED", "ACTIVE"],
  DELETED: []
});

export function puedeTransicion(desde, hacia) {
  return ESTADOS_MEMORIA.includes(hacia) && (desde === hacia || Boolean(TRANSICIONES[desde]?.includes(hacia)));
}

export function estadoPorFecha(recuerdo, ahoraMs = Date.now()) {
  const fin = Date.parse(recuerdo.valid_until || "");
  if (Number.isFinite(fin) && fin <= ahoraMs) return "EXPIRED";
  const inicio = Date.parse(recuerdo.valid_from || "");
  if (Number.isFinite(inicio) && inicio > ahoraMs) return "ARCHIVED";
  return recuerdo.status || "ACTIVE";
}

/** Nunca archiva por antigüedad sola: requiere vigencia vencida o decisión del usuario. */
export function evaluarArchivado(recuerdo, ahoraMs = Date.now()) {
  const estado = estadoPorFecha(recuerdo, ahoraMs);
  if (estado === "EXPIRED") return { archivar: true, motivo: "Vigencia vencida" };
  if (estado === "SUPERSEDED") return { archivar: true, motivo: "Fue sustituido por información nueva" };
  return { archivar: false, motivo: "Sin causa de archivado" };
}

export function crearTombstone(id, hash, ahoraMs = Date.now()) {
  return { memory_id: id, hash, creado: new Date(ahoraMs).toISOString() };
}
