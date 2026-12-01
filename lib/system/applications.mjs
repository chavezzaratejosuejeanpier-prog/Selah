// Application Manager sobre el catálogo existente de automation.mjs.
import fs from "node:fs";
import path from "node:path";
import { aplicacionesDisponibles, abrirAplicacion } from "../automation.mjs";

const VALIDOS = new Set(["notepad", "calc", "explorer", "chrome", "edge", "vscode", "pintar"]);

export function crearApplicationManager({ fsImpl = fs, abrir = abrirAplicacion, listar = aplicacionesDisponibles } = {}) {
  const registradas = new Map();

  function listarApps() {
    const base = listar().map((a) => ({ ...a, origen: "catalogo", permiteCierre: false }));
    const extra = [...registradas.entries()].map(([id, d]) => ({ id, nombre: d.nombre, origen: "administrador", permiteCierre: false }));
    return [...base, ...extra];
  }

  function validarId(id) {
    return VALIDOS.has(String(id || "")) || registradas.has(String(id || ""));
  }

  function registrar({ id, nombre, ruta }, userId) {
    if (!userId) return { ok: false, motivo: "Usuario requerido" };
    const clave = String(id || "").toLowerCase().replace(/[^a-z0-9_-]/g, "");
    if (!clave || clave.length < 3) return { ok: false, motivo: "Identificador inválido" };
    const abs = path.resolve(String(ruta || ""));
    if (!path.isAbsolute(abs) || !fsImpl.existsSync(abs)) return { ok: false, motivo: "Ruta no válida o inexistente" };
    registradas.set(clave, { nombre: String(nombre || clave).slice(0, 80), ruta: abs, registradoPor: userId });
    return { ok: true, id: clave, nombre: String(nombre || clave).slice(0, 80) };
  }

  function abrirApp(id, userId) {
    if (!userId || !validarId(id)) return { ok: false, motivo: "Aplicación no autorizada" };
    try {
      const r = abrir(String(id));
      return {
        ok: Boolean(r?.ok), id, nombre: r?.nombre || String(id), pid: r?.pid || null,
        verificado: Boolean(r?.pid), nota: "Proceso iniciado; visibilidad de ventana no comprobada."
      };
    } catch (error) {
      return { ok: false, motivo: String(error?.message || error).slice(0, 160) };
    }
  }

  return {
    listarApps, validarId, registrar, abrir: abrirApp, registradas,
    cerrar: () => ({ ok: false, tipo: "NO_DISPONIBLE", motivo: "Cierre de aplicaciones deshabilitado en esta fase" })
  };
}
