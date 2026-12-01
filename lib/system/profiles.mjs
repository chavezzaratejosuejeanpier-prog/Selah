// Perfiles de automatización: solo referencias a herramientas registradas.
export const PERFILES = Object.freeze({
  programacion: {
    nombre: "Modo programación", descripcion: "Abre el entorno de desarrollo y muestra el estado del sistema.",
    pasos: [
      { herramienta: "get_system_information", parametros: {} },
      { herramienta: "list_available_apps", parametros: {} },
      { herramienta: "open_application", parametros: { id: "vscode" } },
      { herramienta: "get_system_status", parametros: {} }
    ]
  },
  estudio: {
    nombre: "Modo estudio", descripcion: "Muestra tareas académicas y prepare una rutina existente.",
    pasos: [
      { herramienta: "get_user_goals", parametros: {} },
      { herramienta: "get_study_progress", parametros: {} },
      { herramienta: "list_available_apps", parametros: {} }
    ]
  },
  feria: {
    nombre: "Modo feria", descripcion: "Comprueba el estado del servidor y muestra el diagnóstico.",
    pasos: [
      { herramienta: "get_system_status", parametros: {} },
      { herramienta: "get_provider_status", parametros: {} },
      { herramienta: "get_security_alerts", parametros: { limite: 5 } }
    ]
  },
  concentracion: {
    nombre: "Modo concentración", descripcion: "Muestra tareas prioritarias y el estado de recursos.",
    pasos: [
      { herramienta: "list_tasks", parametros: { limite: 10 } },
      { herramienta: "get_memory_status", parametros: {} },
      { herramienta: "get_cpu_status", parametros: {} }
    ]
  }
});

export function listarPerfiles() {
  return Object.entries(PERFILES).map(([id, p]) => ({ id, ...p, aprobaciones: p.pasos.filter((s) => s.herramienta === "open_application").length }));
}

export function validarPerfil(id, registro) {
  const perfil = obtenerPerfil(id);
  if (!perfil) return { ok: false, motivo: "Perfil no encontrado" };
  const invalidos = perfil.pasos.filter((p) => !registro.has(p.herramienta)).map((p) => p.herramienta);
  return invalidos.length ? { ok: false, motivo: `Herramientas no registradas: ${invalidos.join(", ")}` } : { ok: true, pasos: perfil.pasos.length };
}

export function obtenerPerfil(id) {
  return PERFILES[String(id || "")] || null;
}

export function aPasos(id) {
  const perfil = obtenerPerfil(id);
  if (!perfil) return null;
  return perfil.pasos.map((p, i) => ({
    id: `step-${i + 1}`, herramienta: p.herramienta, parametros: p.parametros, dependsOn: [], estado: "PENDING"
  }));
}
