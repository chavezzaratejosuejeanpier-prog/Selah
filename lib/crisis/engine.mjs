// Crisis Engine: compone fuentes y módulos existentes; no sustituye autoridades oficiales.
import { crearRegistroFuentes } from "./sources.mjs";
import { normalizarEvento, deduplicar, estadoVigencia, distanciaAproximadaKm } from "./normalizer.mjs";
import { organizarClima } from "./weather.mjs";
import { filtrarSismos, enriquecerDistancia, resumenSismico } from "./seismic.mjs";
import { organizarTsunami } from "./tsunami.mjs";
import { estadoHidrologico } from "./hydrology.mjs";
import { crearAlertEngine } from "./alerts.mjs";
import { crearDirectory } from "./directory.mjs";
import { crearIncidentManager } from "./incidents.mjs";
import { crearSimulationEngine, ETIQUETA_SIMULACION } from "./simulation.mjs";
import { evaluarSituacion } from "./assessment.mjs";
import { reporteSituacion, reporteExcel, reportePresentacion } from "./reports.mjs";

export function crearCrisisEngine({
  all, get, run, ahora, diagnostico = null, clima = null, sismos = null, tsunami = null
} = {}) {
  const fuentes = crearRegistroFuentes({ ahora });
  const alertas = crearAlertEngine({ ahora });
  const directorio = crearDirectory({ all, get, run, ahora });
  const incidentes = crearIncidentManager({ all, get, run, ahora });
  const simulaciones = crearSimulationEngine({ all, get, run, ahora });

  async function medir(nombre, fuenteId, fn) {
    const inicio = diagnostico?.inicio?.(fuenteId || nombre) || Date.now();
    try {
      const r = await fn();
      diagnostico?.fin?.(inicio, true);
      fuentes.registrarConsulta(fuenteId || nombre, { estado: "DISPONIBLE" });
      return r;
    } catch (error) {
      const motivo = String(error?.message || error).slice(0, 160);
      diagnostico?.fin?.(inicio, false, motivo);
      fuentes.registrarConsulta(fuenteId || nombre, { estado: "ERROR" });
      return { ok: false, estado: "FUENTE_NO_DISPONIBLE", motivo, nota: "La ausencia de datos no implica ausencia de peligro." };
    }
  }

  return {
    fuentes,
    normalizar: (datos) => {
      const evento = normalizarEvento(datos);
      diagnostico?.evento?.();
      return evento;
    },
    deduplicar: (eventos) => {
      const salida = deduplicar(eventos);
      if (salida.length !== (eventos || []).length) diagnostico?.duplicado?.();
      return salida;
    },
    vigencia: estadoVigencia,
    distancia: distanciaAproximadaKm,
    clima: (opciones = {}) => medir("clima", "open-meteo", async () => {
      if (!clima) return { ok: false, estado: "NO_DISPONIBLE", motivo: "Sin adaptador meteorológico" };
      return organizarClima(await clima(opciones), { ahoraMs: ahora });
    }),
    sismos: (opciones = {}) => medir("sismos", "usgs", async () => {
      if (!sismos) return { ok: false, estado: "NO_DISPONIBLE", motivo: "Sin adaptador sísmico" };
      const datos = await sismos(opciones);
      if (!datos?.ok && !datos?.sismos) return { ok: false, estado: "FUENTE_NO_DISPONIBLE", motivo: datos?.error || "Sin datos" };
      const filtrados = filtrarSismos(datos.sismos || [], {
        ...opciones,
        minMagnitud: opciones.minMagnitud ?? opciones.min ?? 0
      });
      const conDistancia = enriquecerDistancia(filtrados, opciones.referencia);
      const resumen = resumenSismico(conDistancia, opciones.referencia);
      return { ...resumen, fuente: datos.fuente || "USGS", actualizado: datos.actualizado || null };
    }),
    tsunami: () => medir("tsunami", "noaa-ptwc", async () => {
      if (!tsunami) return { ok: false, estado: "NO_DISPONIBLE", motivo: "Sin adaptador de tsunami" };
      return organizarTsunami(await tsunami(), { ahoraMs: ahora });
    }),
    hidrologia: () => Promise.resolve(estadoHidrologico()),
    alertas,
    directorio,
    incidentes,
    simulaciones,
    evaluar: (datos = {}) => evaluarSituacion({ ...datos, ahoraMs: ahora }),
    reportes: {
      word: (datos) => { diagnostico?.informe?.(); return reporteSituacion(datos); },
      excel: (datos) => { diagnostico?.informe?.(); return reporteExcel(datos); },
      ppt: (datos) => { diagnostico?.informe?.(); return reportePresentacion(datos); }
    },
    diagnostico: () => diagnostico?.instantanea?.() || {},
    etiquetaSimulacion: ETIQUETA_SIMULACION
  };
}
