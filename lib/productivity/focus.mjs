// Focus Engine: tiempos reales por marcas de tiempo, no por "feeling".
export function crearFocusEngine({ all, get, run, ahora } = {}) {
  function iniciar(userId, { task_id = null, duracion_min = 25 } = {}) {
    const abierta = get("SELECT id FROM focus_sessions WHERE user_id = ? AND status = 'RUNNING' ORDER BY id DESC LIMIT 1", userId);
    if (abierta) return { ok: false, motivo: "Ya hay una sesión activa", id: abierta.id };
    const minutos = Math.max(1, Math.min(180, Number(duracion_min) || 25));
    const r = run("INSERT INTO focus_sessions (user_id, task_id, inicio, pausa_ms, status, creado) VALUES (?, ?, ?, 0, 'RUNNING', ?)",
      userId, Number(task_id) || null, ahora(), ahora());
    return { ok: true, id: r.id, duracionObjetivoMin: minutos, inicio: ahora() };
  }

  function pausar(userId, id) {
    const sesion = get("SELECT * FROM focus_sessions WHERE id = ? AND user_id = ?", Number(id), userId);
    if (!sesion || sesion.status !== "RUNNING") return { ok: false, motivo: "Sesión no activa" };
    run("UPDATE focus_sessions SET status = 'PAUSED', fin = ? WHERE id = ? AND user_id = ?", ahora(), id, userId);
    return { ok: true, estado: "PAUSED" };
  }

  function reanudar(userId, id) {
    const sesion = get("SELECT * FROM focus_sessions WHERE id = ? AND user_id = ?", Number(id), userId);
    if (!sesion || sesion.status !== "PAUSED") return { ok: false, motivo: "Sesión no pausada" };
    const pausa = Math.max(0, Date.parse(ahora()) - Date.parse(sesion.fin || ahora()));
    run("UPDATE focus_sessions SET status = 'RUNNING', pausa_ms = pausa_ms + ?, fin = NULL WHERE id = ? AND user_id = ?", pausa, id, userId);
    return { ok: true, pausaMs: pausa };
  }

  function finalizar(userId, id) {
    const sesion = get("SELECT * FROM focus_sessions WHERE id = ? AND user_id = ?", Number(id), userId);
    if (!sesion) return { ok: false, motivo: "Sesión no encontrada" };
    const finISO = ahora();
    const bruto = Math.max(0, Date.parse(finISO) - Date.parse(sesion.inicio));
    const duracion = Math.max(0, bruto - (sesion.pausa_ms || 0));
    run("UPDATE focus_sessions SET status = 'COMPLETED', fin = ?, duracion_ms = ? WHERE id = ? AND user_id = ?", finISO, duracion, id, userId);
    return { ok: true, duracionMs: duracion, verificado: Boolean(get("SELECT duracion_ms FROM focus_sessions WHERE id = ?", id)?.duracion_ms === duracion) };
  }

  function cancelar(userId, id) {
    run("UPDATE focus_sessions SET status = 'CANCELLED', fin = ? WHERE id = ? AND user_id = ? AND status IN ('RUNNING','PAUSED')", ahora(), Number(id), userId);
    return { ok: true };
  }

  function historial(userId, limite = 50) {
    return all("SELECT * FROM focus_sessions WHERE user_id = ? ORDER BY inicio DESC LIMIT ?", userId, Math.max(1, Math.min(200, Number(limite) || 50)));
  }

  return { iniciar, pausar, reanudar, finalizar, cancelar, historial };
}
