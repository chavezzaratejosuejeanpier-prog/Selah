// Adaptador Windows: lista cerrada de operaciones de solo lectura.
import { execFile } from "node:child_process";
import { NO_DISPONIBLE } from "./platform.mjs";
import { senalActiva } from "../cancelacion.mjs";

export const OPERACIONES = Object.freeze({
  gpu: {
    comando: "nvidia-smi",
    args: ["--query-gpu=name,memory.total,memory.used,utilization.gpu,temperature.gpu", "--format=csv,noheader,nounits"]
  },
  bateria: {
    comando: "powershell.exe",
    args: ["-NoProfile", "-NonInteractive", "-Command",
      "Get-CimInstance -ClassName Win32_Battery | Select-Object EstimatedChargeRemaining,BatteryStatus | ConvertTo-Json -Compress"]
  },
  procesos: {
    comando: "powershell.exe",
    args: ["-NoProfile", "-NonInteractive", "-Command",
      "Get-Process | Select-Object ProcessName,Id,WorkingSet64 | Sort-Object WorkingSet64 -Descending | Select-Object -First 20 | ConvertTo-Json -Compress"]
  }
});

export function crearAdaptadorWindows({ execImpl = execFile, ahora = Date.now, timeoutMs = 8000, maxBuffer = 256 * 1024 } = {}) {
  function ejecutar(clave) {
    const operacion = OPERACIONES[clave];
    if (!operacion) return Promise.resolve({ ok: false, tipo: "NO_DISPONIBLE", motivo: "Operación no permitida" });
    return new Promise((resolver) => {
      const inicio = Date.now();
      execImpl(operacion.comando, operacion.args, { timeout: timeoutMs, maxBuffer, windowsHide: true, signal: senalActiva.getStore() }, (error, stdout) => {
        if (error) {
          return resolver({
            ok: false, tipo: "NO_DISPONIBLE", operacion: clave,
            motivo: String(error?.code || error?.message || error).slice(0, 120),
            duracionMs: Date.now() - inicio
          });
        }
        resolver({ ok: true, tipo: "MEDICION", operacion: clave, salida: String(stdout || "").slice(0, 8000), duracionMs: Date.now() - inicio, fecha: new Date(ahora()).toISOString() });
      });
    });
  }

  function parsearJson(salida) {
    try { return JSON.parse(salida); } catch { return null; }
  }

  async function gpu() {
    const r = await ejecutar("gpu");
    if (!r.ok) return { fuente: "nvidia-smi", tipo: "NO_DISPONIBLE", motivo: r.motivo };
    const lineas = r.salida.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const dato = lineas[0]?.split(",").map((x) => x.trim());
    if (!dato || dato.length < 4) return { fuente: "nvidia-smi", tipo: "PARCIAL", motivo: "Formato inesperado" };
    return {
      fuente: "nvidia-smi", tipo: "MEDICION", nombre: dato[0].slice(0, 120),
      memoriaTotalMB: Number(dato[1]) || NO_DISPONIBLE,
      memoriaUsadaMB: Number(dato[2]) || NO_DISPONIBLE,
      utilizacionPorcentual: Number(dato[3]) || NO_DISPONIBLE,
      temperaturaC: dato[4] && dato[4] !== "[Not Supported]" ? Number(dato[4]) : NO_DISPONIBLE,
      duracionMs: r.duracionMs
    };
  }

  async function bateria() {
    const r = await ejecutar("bateria");
    if (!r.ok) return { fuente: "CIM Win32_Battery", tipo: "NO_DISPONIBLE", motivo: r.motivo };
    const dato = parsearJson(r.salida);
    const fila = Array.isArray(dato) ? dato[0] : dato;
    if (!fila) return { fuente: "CIM Win32_Battery", tipo: "NO_DISPONIBLE", motivo: "Sin batería detectable" };
    return {
      fuente: "CIM Win32_Battery", tipo: "MEDICION",
      porcentaje: Number(fila.EstimatedChargeRemaining) || NO_DISPONIBLE,
      estado: fila.BatteryStatus ?? NO_DISPONIBLE,
      duracionMs: r.duracionMs
    };
  }

  async function procesos() {
    const r = await ejecutar("procesos");
    if (!r.ok) return { fuente: "CIM Get-Process", tipo: "NO_DISPONIBLE", motivo: r.motivo };
    const dato = parsearJson(r.salida);
    const lista = Array.isArray(dato) ? dato : dato ? [dato] : [];
    return {
      fuente: "CIM Get-Process", tipo: "MEDICION", duracionMs: r.duracionMs,
      procesos: lista.slice(0, 20).map((p) => ({
        nombre: String(p.ProcessName || "").slice(0, 80),
        pid: Number(p.Id) || null,
        memoriaBytes: Number(p.WorkingSet64) || null
      }))
    };
  }

  return { ejecutar, gpu, bateria, procesos, operaciones: Object.keys(OPERACIONES) };
}
