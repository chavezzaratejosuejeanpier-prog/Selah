// Sugerencias proactivas a partir de eventos reales, con silencio y dedupe.
export function crearSugerencias({
  all, get, run, ahora,
  ahoraMs = Date.now,
  silencio = { inicio: 22, fin: 7 }
} = {}) {
  function enSilencio() {
    const h = new Date(ahoraMs()).getHours();
    return silencio.inicio > silencio.fin ? h >= silencio.inicio || h < silencio.fin : h >= silencio.inicio && h < silencio.fin;
  }

  function agregar(userId, categoria, mensaje, motivo) {
    if (enSilencio()) return { ok: false, motivo: "Horario de silencio" };
    const duplicado = all("SELECT id FROM suggestions WHERE user_id = ? AND categoria = ? AND mensaje = ? AND estado = 'PENDIENTE'", userId, categoria, mensaje)[0];
    if (duplicado) return { ok: false, motivo: "Sugerencia duplicada", id: duplicado.id };
    const r = run("INSERT INTO suggestions (user_id, categoria, mensaje, motivo, estado, creado) VALUES (?, ?, ?, ?, 'PENDIENTE', ?)",
      userId, String(categoria).slice(0, 40), String(mensaje).slice(0, 300), String(motivo).slice(0, 300), ahora());
    return { ok: true, id: r.id };
  }

  function descartar(userId, id) {
    run("UPDATE suggestions SET estado = 'DESCARTADO' WHERE id = ? AND user_id = ?", Number(id), userId);
    return { ok: true };
  }

  function listar(userId, limite = 20) {
    return all("SELECT id, categoria, mensaje, motivo, estado, creado FROM suggestions WHERE user_id = ? AND estado = 'PENDIENTE' ORDER BY id DESC LIMIT ?", userId, Math.max(1, Math.min(100, Number(limite) || 20)));
  }

  function evaluar({ userId, vencidas = [], conflictos = [], recordatorios = [], proyectosSinFecha = [], tareasBloqueadas = [] } = {}) {
    const creadas = [];
    if (vencidas.length) creadas.push(agregar(userId, "vencimiento", `${vencidas.length} tarea(s) vencida(s).`, "Fechas de vencimiento en SQLite."));
    if (conflictos.length) creadas.push(agregar(userId, "agenda", `${conflictos.length} conflicto(s) de horario.`, "Eventos con intervalos superpuestos."));
    if (recordatorios.length) creadas.push(agregar(userId, "recordatorio", `${recordatorios.length} recordatorio(s) activo(s).`, "Programaciones en SQLite."));
    if (proyectosSinFecha.length) creadas.push(agregar(userId, "proyecto", `${proyectosSinFecha.length} proyecto(s) sin fecha objetivo.`, "Datos incompletos en projects."));
    if (tareasBloqueadas.length) creadas.push(agregar(userId, "dependencia", `${tareasBloqueadas.length} tarea(s) bloqueada(s).`, "Dependencias pendientes."));
    return { creadas: creadas.filter((c) => c.ok).length, omitidas: creadas.filter((c) => !c.ok).length, mensaje: enSilencio() ? "Horario de silencio activo" : "" };
  }

  return { agregar, descartar, listar, evaluar, enSilencio };
}
