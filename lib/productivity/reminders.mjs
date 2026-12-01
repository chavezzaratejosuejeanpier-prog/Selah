// Reminder Engine sobre schedules existente: deduplicación, idempotencia y política de reinicio.
export function crearReminderEngine({ all, get, run, ahora } = {}) {
  function crear(userId, datos = {}) {
    const nombre = String(datos.nombre || "").trim().slice(0, 80);
    const hora = String(datos.hora || "");
    if (nombre.length < 2) return { ok: false, motivo: "Nombre demasiado corto" };
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) return { ok: false, motivo: "Hora HH:MM no válida" };
    const accion = ["resumen", "pausa", "texto"].includes(datos.accion) ? datos.accion : "texto";
    const existente = get("SELECT id FROM schedules WHERE user_id = ? AND nombre = ? AND hora = ? AND accion = ? AND activo = 1", userId, nombre, hora, accion);
    if (existente) return { ok: false, motivo: "Ya existe un recordatorio idéntico", id: existente.id, duplicado: true };
    const r = run("INSERT INTO schedules (user_id, nombre, hora, accion, mensaje, activo, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)",
      userId, nombre, hora, accion, String(datos.mensaje || "").slice(0, 400) || null, ahora());
    return { ok: true, id: r.id, persistido: Boolean(get("SELECT 1 AS ok FROM schedules WHERE id = ? AND user_id = ?", r.id, userId)?.ok) };
  }

  function listar(userId) {
    return all("SELECT id, nombre, hora, accion, mensaje, activo, last_run FROM schedules WHERE user_id = ? ORDER BY hora LIMIT 100", userId);
  }

  function cancelar(userId, id) {
    run("UPDATE schedules SET activo = 0 WHERE id = ? AND user_id = ?", Number(id), userId);
    return { ok: true, verificado: get("SELECT activo FROM schedules WHERE id = ? AND user_id = ?", id, userId)?.activo === 0 };
  }

  function proxima(userId, ahoraMs = Date.now()) {
    const actual = new Date(ahoraMs);
    const hhmm = `${String(actual.getHours()).padStart(2, "0")}:${String(actual.getMinutes()).padStart(2, "0")}`;
    return all("SELECT id, nombre, hora FROM schedules WHERE user_id = ? AND activo = 1 AND hora >= ? ORDER BY hora LIMIT 10", userId, hhmm);
  }

  function pendientesRecuperacion(userId, ahoraMs = Date.now()) {
    const fecha = new Date(ahoraMs).toISOString().slice(0, 10);
    const atrasados = all("SELECT id, nombre, hora, last_run FROM schedules WHERE user_id = ? AND activo = 1 AND last_run IS NULL", userId)
      .filter((s) => String(s.hora) < new Date(ahoraMs).toTimeString().slice(0, 5));
    return { fecha, total: atrasados.length, politica: "se informa una sola vez por día; no se disparan todos los avisos atrasados", items: atrasados.slice(0, 1) };
  }

  return { crear, listar, cancelar, proxima, pendientesRecuperacion };
}
