// ==========================================================
// lib/capacidades.mjs · Registro centralizado de capacidades
// El servidor es la autoridad final. El frontend solo consume
// la lista devuelta por /api/me para ocultar acciones.
// ==========================================================

export const ROLES = Object.freeze(["admin", "usuario", "invitado"]);

export const CAPACIDADES = Object.freeze({
  chat: ["admin", "usuario"],
  escribir: ["admin", "usuario"],
  borrarHistorial: ["admin", "usuario"],
  exportar: ["admin", "usuario"],
  herramientas: ["admin", "usuario"],
  conectores: ["admin", "usuario"],
  administrar: ["admin"]
});

/** Devuelve un objeto { capacidad: boolean } para el rol indicado. */
export function capacidadesDe(rol) {
  const salida = {};
  for (const [capacidad, permitidos] of Object.entries(CAPACIDADES)) {
    salida[capacidad] = permitidos.includes(rol);
  }
  return salida;
}

/** Comprobación puntual de una capacidad. */
export function puede(rol, capacidad) {
  return Boolean(CAPACIDADES[capacidad]?.includes(rol));
}

/** Autorización de ruta equivalente a la aplicada en el middleware. */
export function autorizar(rol, metodo, ruta) {
  const limpia = String(ruta || "").split("?")[0];
  if (rol === "admin") return true;
  if (limpia.startsWith("/api/admin")) return false;
  if (rol === "invitado") {
    if (metodo === "GET") {
      if (limpia === "/api/reports/export") return false;
      return true;
    }
    return limpia === "/api/auth/logout";
  }
  return true;
}
