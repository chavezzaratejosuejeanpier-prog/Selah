// Validación de parámetros para operaciones del sistema.
import path from "node:path";

export function validarIdAplicacion(id, permitidos) {
  return permitidos.includes(String(id || ""));
}

export function validarVolumen(valor) {
  const n = Number(valor);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n) : null;
}

export function validarPid(valor) {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function validarRutaRelativa(valor) {
  const texto = String(valor || "");
  if (!texto || texto.includes("\0") || path.isAbsolute(texto)) return null;
  if (texto.split(/[\\/]/).includes("..")) return null;
  return texto.slice(0, 240);
}

export function esComandoArbitrario(texto) {
  return /(^|[\s;&|])(cmd|powershell|bash|sh|python|node|npm|git|curl|wget|rm|del|format|reg|sc)\b/i.test(String(texto || ""));
}

export function validarParametrosSistema(herramienta, parametros = {}, opciones = {}) {
  if (esComandoArbitrario(JSON.stringify(parametros))) return { ok: false, motivo: "Se detectó un comando arbitrario" };
  switch (herramienta) {
    case "open_application":
      return validarIdAplicacion(parametros.id, opciones.apps || []) ? { ok: true } : { ok: false, motivo: "Aplicación no autorizada" };
    case "set_system_volume":
      return validarVolumen(parametros.valor) !== null ? { ok: true } : { ok: false, motivo: "Volumen fuera de rango" };
    case "search_authorized_files":
    case "list_authorized_directory":
    case "create_authorized_folder":
      return validarRutaRelativa(parametros.ruta || "") !== null ? { ok: true } : { ok: false, motivo: "Ruta relativa no válida" };
    case "run_automation_profile":
      return opciones.perfiles?.includes(String(parametros.id || "")) ? { ok: true } : { ok: false, motivo: "Perfil no encontrado" };
    default:
      return { ok: true };
  }
}
