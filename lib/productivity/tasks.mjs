// Task Intelligence sobre la tabla tasks existente (columnas aditivas).
const ESTADOS = ["PENDING", "IN_PROGRESS", "BLOCKED", "COMPLETED", "CANCELLED", "ARCHIVED"];

export function estadoValido(estado) { return ESTADOS.includes(String(estado || "").toUpperCase()); }

export function crearTaskManager({ all, get, run, ahora } = {}) {
  function obtener(userId, id) {
    return get("SELECT * FROM tasks WHERE id = ? AND user_id = ?", Number(id), userId) || null;
  }

  function crear(userId, datos = {}) {
    const titulo = String(datos.titulo || "").trim().slice(0, 160);
    if (titulo.length < 2) return { ok: false, motivo: "Título demasiado corto" };
    const estado = estadoValido(datos.status) ? datos.status.toUpperCase() : "PENDING";
    const r = run(
      `INSERT INTO tasks (user_id, title, done, priority, due, descripcion, categoria, duracion_estimada, status, project_id, depends_on, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      userId, titulo, estado === "COMPLETED" ? 1 : 0,
      ["alta", "media", "baja"].includes(datos.priority) ? datos.priority : "media",
      datos.due || null, String(datos.descripcion || "").slice(0, 800) || null,
      String(datos.categoria || "").slice(0, 60) || null,
      Number.isFinite(Number(datos.duracion_estimada)) ? Math.max(1, Number(datos.duracion_estimada)) : null,
      estado, Number(datos.project_id) || null,
      JSON.stringify(Array.isArray(datos.depends_on) ? datos.depends_on.slice(0, 10) : []),
      ahora(), ahora()
    );
    const fila = obtener(userId, r.id);
    return { ok: Boolean(fila), tarea: fila };
  }

  function actualizar(userId, id, cambios = {}) {
    const actual = obtener(userId, id);
    if (!actual) return { ok: false, motivo: "Tarea no encontrada" };
    const estado = cambios.status !== undefined ? String(cambios.status).toUpperCase() : actual.status;
    if (!estadoValido(estado)) return { ok: false, motivo: "Estado no válido" };
    run(
      `UPDATE tasks SET title = ?, done = ?, priority = ?, due = ?, descripcion = ?, categoria = ?,
        duracion_estimada = ?, status = ?, project_id = ?, depends_on = ?, updated_at = ?, done_at = ?
       WHERE id = ? AND user_id = ?`,
      cambios.titulo !== undefined ? String(cambios.titulo).slice(0, 160) : actual.title,
      estado === "COMPLETED" ? 1 : 0,
      cambios.priority || actual.priority,
      cambios.due !== undefined ? cambios.due : actual.due,
      cambios.descripcion !== undefined ? String(cambios.descripcion).slice(0, 800) : actual.descripcion,
      cambios.categoria !== undefined ? String(cambios.categoria).slice(0, 60) : actual.categoria,
      cambios.duracion_estimada !== undefined ? Number(cambios.duracion_estimada) || null : actual.duracion_estimada,
      estado,
      cambios.project_id !== undefined ? Number(cambios.project_id) || null : actual.project_id,
      cambios.depends_on !== undefined ? JSON.stringify(cambios.depends_on.slice(0, 10)) : actual.depends_on,
      ahora(), estado === "COMPLETED" ? ahora() : null, id, userId
    );
    const fila = obtener(userId, id);
    return { ok: Boolean(fila), tarea: fila };
  }

  function completar(userId, id) { return actualizar(userId, id, { status: "COMPLETED" }); }
  function archivar(userId, id) { return actualizar(userId, id, { status: "ARCHIVED" }); }

  function listar(userId, { estado = null, categoria = null, proyecto = null, q = null, limite = 50, offset = 0 } = {}) {
    let sql = "SELECT * FROM tasks WHERE user_id = ?";
    const params = [userId];
    if (estado) { sql += " AND status = ?"; params.push(String(estado).toUpperCase()); }
    if (categoria) { sql += " AND categoria = ?"; params.push(String(categoria).slice(0, 60)); }
    if (proyecto) { sql += " AND project_id = ?"; params.push(Number(proyecto)); }
    if (q) { sql += " AND (title LIKE ? OR descripcion LIKE ?)"; const like = `%${String(q).slice(0, 80)}%`; params.push(like, like); }
    sql += " ORDER BY CASE WHEN due IS NULL THEN 1 ELSE 0 END, due ASC, id DESC LIMIT ? OFFSET ?";
    params.push(Math.max(1, Math.min(200, Number(limite) || 50)), Math.max(0, Number(offset) || 0));
    return all(sql, ...params).map((f) => ({ ...f, depends_on: (() => { try { return JSON.parse(f.depends_on || "[]"); } catch { return []; } })() }));
  }

  function vencimientos(userId, ahoraMs = Date.now()) {
    const filas = all("SELECT id, title, due, status FROM tasks WHERE user_id = ? AND due IS NOT NULL AND status NOT IN ('COMPLETED','CANCELLED','ARCHIVED')", userId);
    const hoy = new Date(ahoraMs).toISOString().slice(0, 10);
    return filas.filter((f) => String(f.due).slice(0, 10) < hoy).map((f) => ({ id: f.id, titulo: f.title, vencimiento: f.due }));
  }

  function dependenciasCirculares(tareas) {
    const grafo = new Map(tareas.map((t) => [t.id, t.depends_on || []]));
    const vistos = new Set();
    const visitando = new Set();
    let ciclo = false;
    function visita(id) {
      if (visitando.has(id)) { ciclo = true; return; }
      if (vistos.has(id)) return;
      visitando.add(id);
      for (const dep of grafo.get(id) || []) if (grafo.has(dep)) visita(dep);
      visitando.delete(id);
      vistos.add(id);
    }
    for (const id of grafo.keys()) visita(id);
    return ciclo;
  }

  return { crear, actualizar, completar, archivar, listar, obtener, vencimientos, dependenciasCirculares, estados: ESTADOS };
}
