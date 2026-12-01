// Privacidad de bienestar: consentimiento específico y ningún dato usado para permisos.
export function crearPrivacyWellness({ ahora = Date.now } = {}) {
  const consentimientos = new Map();
  function registrar(userId, categoria, valor) {
    consentimientos.set(`${userId}:${categoria}`, { valor: Boolean(valor), fecha: new Date(ahora()).toISOString() });
    return { ok: true, categoria, valor: Boolean(valor) };
  }
  function autorizado(userId, categoria) {
    return Boolean(consentimientos.get(`${userId}:${categoria}`)?.valor);
  }
  function puedeEnviarAProveedor(userId, categoria) {
    return autorizado(userId, `envio:${categoria}`);
  }
  return {
    registrar, autorizado, puedeEnviarAProveedor,
    nota: "Los datos de bienestar jamás conceden permisos ni modifican roles."
  };
}
