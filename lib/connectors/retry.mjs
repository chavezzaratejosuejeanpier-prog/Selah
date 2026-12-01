// Reintentos limitados y circuit breaker en memoria.
export function crearRetryPolicy({ ahora = Date.now, baseMs = 300, maxIntentos = 2, umbral = 3, enfriamientoMs = 30000 } = {}) {
  const fallos = new Map();
  const abiertos = new Map();
  function clasificar(error) {
    const texto = String(error?.message || error || "").toLowerCase();
    if (/401|403|auth|token|credencial/.test(texto)) return "AUTENTICACION";
    if (/429|cuota|rate/.test(texto)) return "CUOTA";
    if (/timeout|abort|tiempo/.test(texto)) return "TRANSITORIO";
    if (/http 5|502|503|504/.test(texto)) return "PROVEEDOR";
    return "SOLICITUD_INVALIDA";
  }
  function debeReintentar(clave, error, intento) {
    const tipo = clasificar(error);
    if (tipo === "AUTENTICACION" || tipo === "SOLICITUD_INVALIDA" || tipo === "CUOTA") return false;
    if (abiertos.get(clave) && ahora() - abiertos.get(clave) < enfriamientoMs) return false;
    return intento < maxIntentos;
  }
  function registrarFallo(clave, error) {
    const n = (fallos.get(clave) || 0) + 1;
    fallos.set(clave, n);
    if (n >= umbral) abiertos.set(clave, ahora());
    return { fallos: n, abierto: Boolean(abiertos.get(clave)) };
  }
  function registrarExito(clave) { fallos.set(clave, 0); abiertos.delete(clave); }
  function espera(intento) { return Math.min(5000, baseMs * 2 ** Math.max(0, intento)); }
  function estado(clave) {
    const abierto = abiertos.get(clave);
    return {
      clave, fallos: fallos.get(clave) || 0,
      circuito: abierto && ahora() - abierto < enfriamientoMs ? "ABIERTO" : "CERRADO",
      reanudacion: abierto ? new Date(abierto + enfriamientoMs).toISOString() : null
    };
  }
  return { clasificar, debeReintentar, registrarFallo, registrarExito, espera, estado };
}
