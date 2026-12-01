// Flujos de productividad: reutilizan perfiles de System Control y herramientas registradas.
export const FLUJOS = Object.freeze({
  estudio: {
    nombre: "Modo estudio", descripcion: "Consulta tareas académicas, prioridades y temporizador.",
    pasos: [
      { herramienta: "list_tasks", parametros: { limite: 20 } },
      { herramienta: "prioritize_tasks", parametros: {} },
      { herramienta: "create_focus_session", parametros: { duracion_min: 25 } }
    ]
  },
  proyecto: {
    nombre: "Modo proyecto", descripcion: "Muestra proyectos, tareas y ayuda a organizar.",
    pasos: [
      { herramienta: "list_projects", parametros: {} },
      { herramienta: "list_tasks", parametros: { limite: 20 } },
      { herramienta: "get_productivity_summary", parametros: {} }
    ]
  },
  feria: {
    nombre: "Modo feria", descripcion: "Diagnóstico, tareas y material preparado.",
    pasos: [
      { herramienta: "get_system_status", parametros: {} },
      { herramienta: "get_daily_agenda", parametros: {} },
      { herramienta: "get_proactive_suggestions", parametros: {} }
    ]
  }
});

export function listarFlujos() {
  return Object.entries(FLUJOS).map(([id, f]) => ({ id, ...f }));
}

export function prepararFlujo(id, registro) {
  const flujo = FLUJOS[String(id || "")];
  if (!flujo) return { ok: false, motivo: "Flujo no encontrado" };
  const faltan = flujo.pasos.filter((p) => !registro.has(p.herramienta)).map((p) => p.herramienta);
  if (faltan.length) return { ok: false, motivo: `Herramientas no registradas: ${faltan.join(", ")}` };
  return { ok: true, id, pasos: flujo.pasos.map((p, i) => ({ id: `step-${i + 1}`, ...p, estado: "PENDING" })), nota: "No ejecuta nada automáticamente." };
}
