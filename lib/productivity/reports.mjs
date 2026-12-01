// Report Engine: combina datos reales con generadores OOXML existentes.
import { generarWordPro, generarExcelPro, generarPowerPointPro, aCSV } from "./documents.mjs";

export function construirDatosReporte({ tipo = "tareas", tareas = [], proyectos = [], eventos = [], analitica = null, telemetria = null, fecha = new Date().toISOString() } = {}) {
  return {
    tipo, fecha,
    fuentes: ["SQLite local", telemetria ? "node:os / Windows adapter" : "sin telemetría"],
    limitaciones: "Solo datos disponibles en la sesión; no se inventaron resultados.",
    tareas, proyectos, eventos, analitica, telemetria
  };
}

export function reporteWord(datos) {
  const secciones = [
    { titulo: "Resumen", parrafos: [`Generado: ${datos.fecha}`, `Fuente: ${datos.fuentes.join(", ")}.`, datos.limitaciones] },
    { titulo: "Tareas", lista: (datos.tareas || []).slice(0, 40).map((t) => `${t.title || t.titulo} · ${t.status || (t.done ? "COMPLETED" : "PENDING")} · ${t.due || "sin vencimiento"}`) },
    { titulo: "Proyectos", lista: (datos.proyectos || []).slice(0, 20).map((p) => `${p.nombre} · ${p.status || "ACTIVE"}`) },
    { titulo: "Observaciones", parrafos: ["Los datos se obtuvieron de la base local. Las recomendaciones de IA, si las hubiera, se presentan por separado."] }
  ];
  const doc = generarWordPro({ titulo: `Informe de ${datos.tipo}`, fecha: datos.fecha, secciones });
  return { ...doc, base64: doc.datos.toString("base64"), fuentes: datos.fuentes };
}

export function reporteExcel(datos) {
  const filas = [["Tarea", "Estado", "Vencimiento", "Proyecto"]];
  for (const t of (datos.tareas || []).slice(0, 500)) {
    filas.push([String(t.title || t.titulo || "").slice(0, 160), t.status || (t.done ? "COMPLETED" : "PENDING"), t.due || "", t.project_id || ""]);
  }
  const doc = generarExcelPro({ titulo: `Reporte ${datos.tipo}`, hojas: [{ nombre: "Tareas", filas, anchos: [40, 18, 18, 12] }] });
  return { ...doc, base64: doc.datos.toString("base64"), fuentes: datos.fuentes };
}

export function reportePPT(datos) {
  const diapos = [
    { titulo: `SELAH · ${datos.tipo}`, lineas: [`Generado: ${datos.fecha}`, "Datos verificables de la sesión"] },
    { titulo: "Resumen", lineas: [`Tareas: ${(datos.tareas || []).length}`, `Proyectos: ${(datos.proyectos || []).length}`, `Eventos: ${(datos.eventos || []).length}`] },
    { titulo: "Limitaciones", lineas: [datos.limitaciones, "No se usaron datos ficticios."] }
  ];
  const doc = generarPowerPointPro({ titulo: `Presentación ${datos.tipo}`, diapos });
  return { ...doc, base64: doc.datos.toString("base64"), fuentes: datos.fuentes };
}

export { aCSV };
