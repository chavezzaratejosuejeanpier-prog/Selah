// Smart Productivity Engine: compone servicios existentes sin duplicarlos.
import { crearTaskManager } from "./tasks.mjs";
import { priorizar } from "./priorities.mjs";
import { crearAgenda, aICS } from "./agenda.mjs";
import { crearProjectManager } from "./projects.mjs";
import { planearDia, planearSemana } from "./planner.mjs";
import { crearFocusEngine } from "./focus.mjs";
import { crearReminderEngine } from "./reminders.mjs";
import { construirBriefing } from "./briefing.mjs";
import { crearAnalytics } from "./analytics.mjs";
import { crearSugerencias } from "./suggestions.mjs";
import { construirDatosReporte, reporteWord, reporteExcel, reportePPT, aCSV } from "./reports.mjs";
import { listarFlujos, prepararFlujo } from "./workflows.mjs";

export function crearProductivityEngine({ all, get, run, ahora, ahoraMs = Date.now, diagnostico = null } = {}) {
  const tareas = crearTaskManager({ all, get, run, ahora });
  const agenda = crearAgenda({ all, get, run, ahora });
  const proyectos = crearProjectManager({ all, get, run, ahora });
  const foco = crearFocusEngine({ all, get, run, ahora });
  const recordatorios = crearReminderEngine({ all, get, run, ahora });
  const analytics = crearAnalytics({ all });
  const sugerencias = crearSugerencias({ all, get, run, ahora, ahoraMs });
  const medir = async (nombre, fn) => {
    const inicio = diagnostico?.inicio?.(nombre) || Date.now();
    try {
      const r = await fn();
      diagnostico?.fin?.(inicio, true);
      return r;
    } catch (error) {
      diagnostico?.fin?.(inicio, false, error?.message || String(error));
      return { ok: false, motivo: String(error?.message || error).slice(0, 160) };
    }
  };

  return {
    tareas,
    priorizar: (userId, opciones = {}) => medir("priorizar", () => Promise.resolve(priorizar(tareas.listar(userId, { limite: 200 }), opciones))),
    agenda,
    aICS,
    proyectos,
    planearDia: (userId, opciones = {}) => medir("planearDia", () => Promise.resolve(planearDia({
      tareas: tareas.listar(userId, { limite: 100 }),
      eventos: agenda.listar(userId, { limite: 100 }),
      ...opciones
    }))),
    planearSemana: (userId, opciones = {}) => medir("planearSemana", () => Promise.resolve(planearSemana({
      tareas: tareas.listar(userId, { limite: 200 }),
      eventos: agenda.listar(userId, { limite: 200 }),
      ...opciones
    }))),
    foco,
    recordatorios,
    briefing: (userId, opciones = {}) => medir("briefing", () => Promise.resolve(construirBriefing({
      tareas: tareas.listar(userId, { estado: "PENDING", limite: 50 }),
      vencidas: tareas.vencimientos(userId),
      eventos: agenda.listar(userId, { limite: 20 }),
      proyectos: proyectos.listar(userId),
      recordatorios: recordatorios.listar(userId),
      sesiones: foco.historial(userId, 20),
      ...opciones
    }))),
    analytics,
    sugerencias,
    reportes: {
      datos: (userId, tipo, extra = {}) => construirDatosReporte({
        tipo,
        tareas: tareas.listar(userId, { limite: 500 }),
        proyectos: proyectos.listar(userId),
        eventos: agenda.listar(userId, { limite: 200 }),
        analitica: analytics.resumen(userId),
        ...extra
      }),
      word: (userId, tipo) => {
        const r = reporteWord(construirDatosReporte({ tipo, tareas: tareas.listar(userId, { limite: 500 }), proyectos: proyectos.listar(userId) }));
        diagnostico?.documento();
        return r;
      },
      excel: (userId, tipo) => {
        const r = reporteExcel(construirDatosReporte({ tipo, tareas: tareas.listar(userId, { limite: 500 }) }));
        diagnostico?.documento();
        return r;
      },
      ppt: (userId, tipo) => {
        const r = reportePPT(construirDatosReporte({ tipo, tareas: tareas.listar(userId, { limite: 500 }), proyectos: proyectos.listar(userId) }));
        diagnostico?.documento();
        return r;
      },
      csv: (userId) => aCSV({ filas: [["Tarea", "Estado", "Vencimiento"], ...tareas.listar(userId, { limite: 500 }).map((t) => [t.title, t.status, t.due || ""])] })
    },
    flujos: { listar: listarFlujos, preparar: (id, registro) => prepararFlujo(id, registro) },
    diagnostico: () => diagnostico?.instantanea?.() || {}
  };
}
