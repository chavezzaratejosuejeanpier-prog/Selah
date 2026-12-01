// Priorización determinista y explicable; funciona sin IA y sin red.
export const PESOS = Object.freeze({ vencimiento: 0.35, prioridad: 0.25, dependencias: 0.20, blockage: 0.10, esfuerzo: 0.10 });

export function priorizar(tareas = [], { ahoraMs = Date.now(), eventos = [], pesos = PESOS } = {}) {
  const manifana = new Date(ahoraMs + 86_400_000).toISOString().slice(0, 10);
  const porId = new Map(tareas.map((t) => [t.id, t]));
  return tareas
    .filter((t) => !["COMPLETED", "CANCELLED", "ARCHIVED"].includes(t.status || (t.done ? "COMPLETED" : "PENDING")))
    .map((t) => {
      const motivos = [];
      const vence = t.due ? String(t.due).slice(0, 10) <= manifana : false;
      if (vence) motivos.push(`vence el ${String(t.due).slice(0, 10)}`);
      const prioridad = t.priority === "alta" ? 1 : t.priority === "media" ? 0.6 : 0.3;
      if (t.priority === "alta") motivos.push("prioridad alta indicada por ti");
      const dependientes = tareas.filter((x) => (x.depends_on || []).includes(t.id)).length;
      if (dependientes) motivos.push(`${dependientes} actividad(es) dependen de esta`);
      const bloqueada = (t.depends_on || []).some((id) => porId.get(id)?.status === "PENDING");
      if (bloqueada) motivos.push("tiene dependencias pendientes");
      const esfuerzo = Number(t.duracion_estimada);
      const corta = Number.isFinite(esfuerzo) && esfuerzo > 0 && esfuerzo <= 30;
      if (corta) motivos.push("duración estimada corta");
      const conflicto = eventos.some((e) => String(e.inicio || "").slice(0, 10) === String(t.due || "").slice(0, 10));
      if (conflicto) motivos.push("hay eventos en la misma fecha");
      const puntaje = (vence ? pesos.vencimiento : 0) + prioridad * pesos.prioridad +
        Math.min(1, dependientes / 3) * pesos.dependencias + (bloqueada ? 0 : pesos.blockage) +
        (corta ? pesos.esfuerzo : 0);
      return { id: t.id, titulo: t.title || t.titulo, puntaje: Number(puntaje.toFixed(3)), motivos };
    })
    .sort((a, b) => b.puntaje - a.puntaje);
}
