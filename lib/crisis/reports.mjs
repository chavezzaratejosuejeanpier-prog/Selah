// Reportes de situación con fuentes, fechas, limitaciones y separación de simulación.
import { generarWordPro, generarExcelPro, generarPowerPointPro } from "../productivity/documents.mjs";

function etiquetaModo(simulacion) {
  return simulacion ? "SIMULACIÓN — EJERCICIO DEMOSTRATIVO" : "INFORMACIÓN REAL CONSULTADA";
}

export function reporteSituacion({ region = "Piura", evaluacion = null, fuentes = [], simulation = false, fecha = new Date().toISOString() } = {}) {
  const obs = (evaluacion?.observaciones || []).map((o) => `${o.dato} · fuente: ${o.fuente} · fecha: ${o.fecha || "no disponible"} · ${o.tipo}`);
  const secciones = [
    {
      titulo: etiquetaModo(simulation),
      parrafos: [
        `Región: ${region}`,
        `Generado: ${fecha}`,
        simulation
          ? "Los datos de este informe son ficticios y están aislados de información oficial."
          : "Los datos se obtuvieron de fuentes consultadas; se conserva su procedencia."
      ]
    },
    { titulo: "Información obtenida", lista: obs.length ? obs : ["Sin información disponible en esta consulta."] },
    { titulo: "Fuentes", lista: fuentes.map((f) => `${f.nombre} · ${f.estado} · ${f.url || "sin URL verificada"}`) },
    { titulo: "Limitaciones", lista: evaluacion?.limitaciones || ["No se emiten alertas propias.", "La ausencia de datos no implica ausencia de riesgo."] }
  ];
  const doc = generarWordPro({ titulo: `Informe de situación · ${region}`, fecha, secciones });
  return { ...doc, base64: doc.datos.toString("base64"), region, simulacion: Boolean(simulation), etiqueta: etiquetaModo(simulation) };
}

export function reporteExcel({ region = "Piura", observaciones = [], fecha = new Date().toISOString() } = {}) {
  const filas = [["Dato", "Fuente", "Fecha", "Tipo"]];
  for (const o of observaciones) filas.push([o.dato, o.fuente, o.fecha || "", o.tipo || ""]);
  const doc = generarExcelPro({ titulo: `Situación ${region}`, hojas: [{ nombre: "Observaciones", filas, anchos: [60, 25, 25, 20] }] });
  return { ...doc, base64: doc.datos.toString("base64"), region };
}

export function reportePresentacion({ region = "Piura", evaluacion = null, simulation = false } = {}) {
  const diapos = [
    { titulo: `SELAH · ${region}`, lineas: [etiquetaModo(simulation), "Centro informativo y educativo"] },
    { titulo: "Resumen", lineas: (evaluacion?.observaciones || []).slice(0, 6).map((o) => `${o.dato} (${o.fuente})`) },
    { titulo: "Limitaciones", lineas: (evaluacion?.limitaciones || []).slice(0, 6) }
  ];
  const doc = generarPowerPointPro({ titulo: `Situación ${region}`, diapos });
  return { ...doc, base64: doc.datos.toString("base64"), region, simulacion: Boolean(simulation) };
}
