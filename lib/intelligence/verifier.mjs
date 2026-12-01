// Verificación central: una acción solo es exitosa con evidencia comprobable.
export const ESTADOS_VERIFICACION = Object.freeze([
  "NO_VERIFICADO", "VERIFICADO", "PARCIAL", "FALLIDO"
]);

export function verificarPorDefecto(salida) {
  if (!salida || typeof salida !== "object") return false;
  if (salida.ok === false) return false;
  if (salida.base64) return typeof salida.base64 === "string" && salida.base64.length > 40;
  if (salida.persistido) return Boolean(salida.id);
  if (salida.fuente) return true;
  return salida.ok === true;
}

export function verificarCon(salida, contexto, fn) {
  if (typeof fn !== "function") return verificarPorDefecto(salida);
  try { return Boolean(fn(salida, contexto)); } catch { return false; }
}
