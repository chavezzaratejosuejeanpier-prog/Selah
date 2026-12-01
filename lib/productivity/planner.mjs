// Smart Planner: propuestas con tiempos declarados como propuestas, sin guardar cambios.
export function planearDia({ tareas = [], eventos = [], ventana = { inicio: 9, fin: 18 }, duracionPorTarea = 30, descansoMin = 5, ahoraMs = Date.now() } = {}) {
  const ocupados = eventos
    .filter((e) => e.inicio)
    .map((e) => ({ inicio: e.inicio, fin: e.fin || `${String(e.inicio).slice(0, 10)}T23:59` }));
  let reloj = new Date(ahoraMs);
  reloj.setHours(ventana.inicio || 9, 0, 0, 0);
  const fin = new Date(ahoraMs);
  fin.setHours(ventana.fin || 18, 0, 0, 0);
  const pasos = [];
  for (const t of tareas) {
    const estimada = Number(t.duracion_estimada) > 0 ? Number(t.duracion_estimada) : duracionPorTarea;
    const inicio = new Date(reloj.getTime());
    const termino = new Date(inicio.getTime() + estimada * 60_000);
    if (termino > fin) { pasos.push({ tarea: t.id, estado: "FUERA_DE_VENTANA", motivo: "No cabe en la ventana indicada" }); continue; }
    const conflicto = ocupados.some((o) => inicio < new Date(o.fin) && termino > new Date(o.inicio));
    pasos.push({
      tarea: t.id, titulo: t.title || t.titulo,
      inicio: inicio.toTimeString().slice(0, 5), fin: termino.toTimeString().slice(0, 5),
      duracionMin: estimada, duracionPropuesta: !(Number(t.duracion_estimada) > 0),
      conflicto, estado: conflicto ? "CONFLICTO" : "PROPUESTO"
    });
    reloj = new Date(termino.getTime() + descansoMin * 60_000);
  }
  return {
    tipo: "PROPUESTA", origin: "datos locales", pasos,
    nota: "Ningún cambio se guardó. Revisa y aprueba antes de crear eventos o tareas.",
    suposiciones: ["No se asume disponibilidad personal", "Las duraciones sin declarar son propuestas"]
  };
}

export function planearSemana({ tareas = [], eventos = [], maxHorasDia = 6 } = {}) {
  const dias = ["lunes", "martes", "miércoles", "jueves", "viernes"];
  const reparto = dias.map((dia) => ({ dia, tareas: [], minutos: 0 }));
  const ordenadas = [...tareas].sort((a, b) => (a.priority === "alta" ? -1 : 1) - (b.priority === "alta" ? -1 : 1));
  for (const t of ordenadas) {
    const destino = reparto.reduce((a, b) => (a.minutos <= b.minutos ? a : b));
    const min = Number(t.duracion_estimada) > 0 ? Number(t.duracion_estimada) : 30;
    if (destino.minutos + min > maxHorasDia * 60) continue;
    destino.tareas.push(t.id);
    destino.minutos += min;
  }
  return { tipo: "PROPUESTA", dias: reparto, eventosConsiderados: eventos.length, nota: "Distribución sugerida; requiere revisión." };
}
