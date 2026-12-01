// Monitorización con cálculo real a partir de muestras temporales.
import os from "node:os";
import fs from "node:fs";
import path from "node:path";
import { NO_DISPONIBLE } from "./platform.mjs";

function totalesCpu(lista) {
  return (lista || []).reduce((acc, c) => {
    const t = c.times || {};
    acc.user += t.user || 0; acc.nice += t.nice || 0; acc.sys += t.sys || 0;
    acc.idle += t.idle || 0; acc.irq += t.irq || 0;
    return acc;
  }, { user: 0, nice: 0, sys: 0, idle: 0, irq: 0 });
}

export async function medirCPU({ capturar = os.cpus, esperar = (ms) => new Promise((r) => setTimeout(r, ms)), sampleMs = 500 } = {}) {
  const inicio = totalesCpu(capturar());
  await esperar(sampleMs);
  const fin = totalesCpu(capturar());
  const suma = (t) => t.user + t.nice + t.sys + t.idle + t.irq;
  const totalInicial = suma(inicio);
  const totalFinal = suma(fin);
  const deltaTotal = totalFinal - totalInicial;
  if (deltaTotal <= 0) return { fuente: "node:os", tipo: "MEDICION", usoPorcentual: NO_DISPONIBLE, motivo: "Sin muestras suficientes" };
  const deltaIdle = fin.idle - inicio.idle;
  const uso = Math.max(0, Math.min(100, (1 - deltaIdle / deltaTotal) * 100));
  return {
    fuente: "node:os", tipo: "MEDICION", usoPorcentual: Number(uso.toFixed(2)),
    nucleos: Array.isArray(capturar()) ? capturar().length : NO_DISPONIBLE,
    intervaloMs: sampleMs
  };
}

export function medirRAM({ totalmem = os.totalmem, freemem = os.freemem } = {}) {
  const total = totalmem();
  const libre = freemem();
  if (!Number.isFinite(total) || total <= 0) return { fuente: "node:os", tipo: "MEDICION", totalBytes: NO_DISPONIBLE };
  const usada = total - libre;
  return {
    fuente: "node:os", tipo: "MEDICION",
    totalBytes: total, libreBytes: libre, usadaBytes: usada,
    usoPorcentual: Number(((usada / total) * 100).toFixed(2))
  };
}

export function medirAlmacenamiento({ ruta = process.cwd(), statfs = fs.statfsSync } = {}) {
  try {
    const datos = statfs(ruta);
    const total = datos.blocks * datos.bsize;
    const libre = datos.bavail * datos.bsize;
    return {
      // Solo la unidad: la ruta completa revelaba el usuario de Windows a cualquier cuenta (también invitado).
      fuente: "node:fs", tipo: "MEDICION", rutaAutorizada: path.parse(path.resolve(ruta)).root,
      totalBytes: total, libreBytes: libre, usadaBytes: total - libre,
      usoPorcentual: Number((((total - libre) / total) * 100).toFixed(2))
    };
  } catch (error) {
    return { fuente: "node:fs", tipo: "NO_DISPONIBLE", motivo: String(error?.message || error).slice(0, 120) };
  }
}

export function medirGPU({ consultarGPU = null } = {}) {
  if (typeof consultarGPU !== "function") {
    return { fuente: null, tipo: "NO_DISPONIBLE", motivo: "Sin adaptador de GPU configurado" };
  }
  return consultarGPU();
}

export function medirBateria({ consultarBateria = null } = {}) {
  if (typeof consultarBateria !== "function") {
    return { fuente: null, tipo: "NO_DISPONIBLE", motivo: "Sin adaptador de batería configurado" };
  }
  return consultarBateria();
}
