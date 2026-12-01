// Información real del sistema con node:os. Sin identificadores de hardware.
import os from "node:os";

export const NO_DISPONIBLE = "NO_DISPONIBLE";

export function plataforma({ platform = process.platform, arch = process.arch } = {}) {
  return {
    sistema: platform === "win32" ? "Windows" : platform === "darwin" ? "macOS" : platform === "linux" ? "Linux" : NO_DISPONIBLE,
    plataforma: platform || NO_DISPONIBLE,
    arquitectura: arch || NO_DISPONIBLE,
    version: platform === "win32" ? (os.release() || NO_DISPONIBLE) : (os.release() || NO_DISPONIBLE)
  };
}

export function informacionSistema({ ahora = Date.now, cpus = os.cpus, totalmem = os.totalmem, freemem = os.freemem } = {}) {
  const nucleos = cpus();
  return {
    fuente: "node:os",
    fecha: new Date(ahora()).toISOString(),
    ...plataforma(),
    procesador: nucleos?.[0]?.model || NO_DISPONIBLE,
    nucleosLogicos: Array.isArray(nucleos) ? nucleos.length : NO_DISPONIBLE,
    ramTotalBytes: Number.isFinite(totalmem()) ? totalmem() : NO_DISPONIBLE,
    ramLibreBytes: Number.isFinite(freemem()) ? freemem() : NO_DISPONIBLE,
    uptimeSeg: Math.round(process.uptime())
  };
}
