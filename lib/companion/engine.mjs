// Personal Companion: organiza objetivos y rutinas existentes sin fomentar dependencia.
import { crearSpiritual } from "./spiritual.mjs";

export function crearCompanion({ all, get, run, ahora } = {}) {
  const espiritual = crearSpiritual({ all, get, run, ahora });
  function resumen(userId) {
    const tareas = all("SELECT id, title, status, due FROM tasks WHERE user_id = ? AND status NOT IN ('COMPLETED','CANCELLED') ORDER BY due LIMIT 20", userId);
    const rutinas = all("SELECT id, title, streak FROM routines WHERE user_id = ? ORDER BY id DESC LIMIT 10", userId);
    return {
      ok: true,
      objetivos: tareas.map((t) => ({ id: t.id, titulo: t.title, estado: t.status, vencimiento: t.due || null })),
      rutinas: rutinas.map((r) => ({ id: r.id, titulo: r.title, racha: r.streak })),
      nota: "SELAH acompaña, no sustituye relaciones personales ni profesionales de salud. Ante peligro inmediato, busca apoyo humano y servicios apropiados."
    };
  }
  return { resumen, espiritual };
}
