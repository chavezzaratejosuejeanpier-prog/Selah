// Plan de estudio: propuestas con datos reales de tareas y tarjetas; sin guardar sin aprobación.
export function planearEstudio({ tareas = [], tarjetasPendientes = [], cursos = [], eventos = [], horasDisponibles = 2, descansoMin = 5 } = {}) {
  const minutos = Math.max(30, Math.min(480, Number(horasDisponibles) * 60 || 120));
  const pasos = [];
  let usados = 0;
  for (const t of tareas.slice(0, 10)) {
    const dur = Number(t.duracion_estimada) > 0 ? Number(t.duracion_estimada) : 30;
    if (usados + dur > minutos) continue;
    pasos.push({ tipo: "tarea", id: t.id, titulo: t.title || t.titulo, minutos: dur, proposicion: true });
    usados += dur + descansoMin;
  }
  const repaso = Math.min(tarjetasPendientes.length, 10);
  if (repaso && usados + 15 <= minutos) {
    pasos.push({ tipo: "repaso", tarjetas: repaso, minutos: 15, proposicion: true });
  }
  return {
    tipo: "PROPUESTA",
    cursos: cursos.map((c) => c.nombre),
    eventosConsiderados: eventos.length,
    minutosDisponibles: minutos,
    minutosPlanificados: usados,
    pasos,
    nota: "No se asume disponibilidad del usuario. Ningún cambio se guardó sin aprobación."
  };
}
