// Projects y hitos: progreso derivado de datos reales, nunca estimado.
export function calcularProgreso({ tareas = [], hitos = [] } = {}) {
  const unidades = tareas.length + hitos.length;
  if (!unidades) return { tipo: "SIN_DATOS", porcentaje: null, formula: "sin actividades" };
  const hechas = tareas.filter((t) => t.status === "COMPLETED" || t.done === 1).length +
    hitos.filter((h) => h.estado === "COMPLETED").length;
  return {
    tipo: "CALCULADO",
    porcentaje: Number(((hechas / unidades) * 100).toFixed(2)),
    formula: "(tareas completadas + hitos completados) / (tareas + hitos) × 100",
    unidades, hechas
  };
}

export function crearProjectManager({ all, get, run, ahora } = {}) {
  function crear(userId, datos = {}) {
    const nombre = String(datos.nombre || "").trim().slice(0, 120);
    if (nombre.length < 2) return { ok: false, motivo: "Nombre demasiado corto" };
    const r = run(
      `INSERT INTO projects (user_id, nombre, descripcion, objetivo, status, fecha_inicio, fecha_objetivo, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'ACTIVE', ?, ?, ?, ?)`,
      userId, nombre, String(datos.descripcion || "").slice(0, 800) || null,
      String(datos.objetivo || "").slice(0, 500) || null,
      datos.fecha_inicio || null, datos.fecha_objetivo || null, ahora(), ahora()
    );
    const fila = get("SELECT * FROM projects WHERE id = ? AND user_id = ?", r.id, userId);
    return { ok: Boolean(fila), proyecto: fila };
  }

  function listar(userId) {
    return all("SELECT * FROM projects WHERE user_id = ? AND status = 'ACTIVE' ORDER BY id DESC LIMIT 100", userId);
  }

  function obtener(userId, id) {
    return get("SELECT * FROM projects WHERE id = ? AND user_id = ?", Number(id), userId);
  }

  function agregarHito(userId, { project_id, nombre, fecha }) {
    if (!obtener(userId, project_id)) return { ok: false, motivo: "Proyecto no encontrado" };
    const titulo = String(nombre || "").trim().slice(0, 120);
    if (titulo.length < 2) return { ok: false, motivo: "Hito inválido" };
    const r = run("INSERT INTO milestones (user_id, project_id, nombre, fecha, estado, created_at) VALUES (?, ?, ?, ?, 'PENDING', ?)",
      userId, Number(project_id), titulo, fecha || null, ahora());
    return { ok: true, hito: get("SELECT * FROM milestones WHERE id = ? AND user_id = ?", r.id, userId) };
  }

  function actualizarHito(userId, id, estado) {
    const permitidos = ["PENDING", "IN_PROGRESS", "COMPLETED", "BLOCKED"];
    if (!permitidos.includes(String(estado))) return { ok: false, motivo: "Estado de hito no válido" };
    run("UPDATE milestones SET estado = ? WHERE id = ? AND user_id = ?", estado, Number(id), userId);
    return { ok: Boolean(get("SELECT 1 AS ok FROM milestones WHERE id = ? AND user_id = ?", id, userId)?.ok) };
  }

  function estado(userId, id) {
    const proyecto = obtener(userId, id);
    if (!proyecto) return null;
    const tareas = all("SELECT id, status, done FROM tasks WHERE user_id = ? AND project_id = ?", userId, id);
    const hitos = all("SELECT id, estado FROM milestones WHERE user_id = ? AND project_id = ?", userId, id);
    return { proyecto, progreso: calcularProgreso({ tareas, hitos: hitos.map((h) => ({ estado: h.estado })) }), tareas: tareas.length, hitos: hitos.length };
  }

  function cronograma(userId, id) {
    const hitos = all("SELECT id, nombre, fecha, estado FROM milestones WHERE user_id = ? AND project_id = ? AND fecha IS NOT NULL ORDER BY fecha", userId, id);
    return { tipo: hitos.length ? "CALCULADO" : "SIN_DATOS", hitos };
  }

  return { crear, listar, obtener, agregarHito, actualizarHito, estado, cronograma, calcularProgreso };
}
