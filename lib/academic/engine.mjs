// Academic Engine: compone servicios existentes sin duplicarlos.
import { crearAcademicProfile } from "./profile.mjs";
import { crearStudySession, prepararExplicacion, NIVELES } from "./tutor.mjs";
import { crearAssessment } from "./assessments.mjs";
import { crearRepetition } from "./repetition.mjs";
import { compararTextos } from "./integrity.mjs";
import { crearKnowledge } from "./knowledge.mjs";
import { planearEstudio } from "./study-planner.mjs";
import { crearAcademicAnalytics } from "./analytics.mjs";

export function crearAcademicEngine({ all, get, run, ahora, diagnostico = null } = {}) {
  const cursos = crearAcademicProfile({ all, get, run, ahora });
  const sesiones = crearStudySession({ all, get, run, ahora });
  const evaluaciones = crearAssessment({ all, get, run, ahora });
  const repaso = crearRepetition({ all, get, run, ahora });
  const conocimiento = crearKnowledge({ all });
  const analytics = crearAcademicAnalytics({ all });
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
    cursos,
    sesiones,
    tutor: {
      explicar: (datos) => prepararExplicacion(datos),
      niveles: NIVELES
    },
    evaluaciones: {
      crear: (userId, datos) => { const r = evaluaciones.crear(userId, datos); if (r.ok) diagnostico?.evaluacion?.(); return r; },
      responder: (userId, id, respuestas) => evaluaciones.responder(userId, id, respuestas),
      resultados: (userId) => evaluaciones.resultados(userId)
    },
    repaso,
    integridad: compararTextos,
    conocimiento,
    planear: (userId, opciones = {}) => medir("planear", async () => {
      const tareas = all("SELECT id, title, duracion_estimada FROM tasks WHERE user_id = ? AND status != 'COMPLETED' LIMIT 50", userId);
      const eventos = all("SELECT id, inicio FROM agenda_events WHERE user_id = ? AND status = 'ACTIVO' LIMIT 50", userId);
      return planearEstudio({
        tareas,
        tarjetasPendientes: repaso.pendientes(userId),
        cursos: cursos.listar(userId),
        eventos,
        ...opciones
      });
    }),
    analytics,
    diagnostico: () => diagnostico?.instantanea?.() || {}
  };
}
