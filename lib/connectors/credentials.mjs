// Credenciales: solo presencia/ausencia. Nunca valores, nunca en logs.
export function crearCredentialManager({ claves = {}, ahora = Date.now } = {}) {
  function estado(nombre) {
    const configurada = Boolean(claves[String(nombre || "")]);
    return {
      nombre: String(nombre || "").slice(0, 80),
      estado: configurada ? "CONFIGURADO" : "NO_CONFIGURADO",
      configurada,
      fecha: new Date(ahora()).toISOString(),
      nota: "El valor real permanece en .env en el servidor."
    };
  }
  function listar(nombres = []) { return nombres.map((n) => estado(n)); }
  function revocar(nombre) {
    return {
      ok: true,
      instruccion: `Elimina ${String(nombre || "").slice(0, 80)} de .env y reinicia SELAH. Revoca la clave en el panel del proveedor.`,
      nota: "SELAH no modifica .env automáticamente."
    };
  }
  return { estado, listar, revocar };
}
