// Incidentes registrados manualmente. Estado interno ≠ estado oficial de emergencia.
const ESTADOS = ["REGISTRADO", "EN_REVISION", "EN_SEGUIMIENTO", "CERRADO"];

export function crearIncidentManager({ all, get, run, ahora } = {}) {
  function crear(userId, datos = {}) {
    const titulo = String(datos.titulo || "").trim().slice(0, 160);
    if (titulo.length < 3) return { ok: false, motivo: "Título demasiado corto" };
    const estado = ESTADOS.includes(datos.estado) ? datos.estado : "REGISTRADO";
    const r = run(
      `INSERT INTO crisis_incidents (user_id, titulo, tipo, ubicacion, fecha, descripcion, fuente, estado, responsable, notas, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      userId, titulo, String(datos.tipo || "").slice(0, 60) || null,
      String(datos.ubicacion || "").slice(0, 160) || null, datos.fecha || null,
      String(datos.descripcion || "").slice(0, 1000) || null,
      String(datos.fuente || "").slice(0, 200) || null, estado,
      String(datos.responsable || "").slice(0, 120) || null,
      String(datos.notas || "").slice(0, 1000) || null, ahora(), ahora()
    );
    return { ok: true, incidente: get("SELECT * FROM crisis_incidents WHERE id = ? AND user_id = ?", r.id, userId) };
  }

  function actualizar(userId, id, cambios = {}) {
    const actual = get("SELECT * FROM crisis_incidents WHERE id = ? AND user_id = ?", Number(id), userId);
    if (!actual) return { ok: false, motivo: "Incidente no encontrado" };
    const estado = cambios.estado || actual.estado;
    if (!ESTADOS.includes(estado)) return { ok: false, motivo: "Estado no válido" };
    run(`UPDATE crisis_incidents SET titulo = ?, estado = ?, responsable = ?, notas = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
      cambios.titulo !== undefined ? String(cambios.titulo).slice(0, 160) : actual.titulo,
      estado, cambios.responsable !== undefined ? String(cambios.responsable).slice(0, 120) : actual.responsable,
      cambios.notas !== undefined ? String(cambios.notas).slice(0, 1000) : actual.notas,
      ahora(), id, userId);
    return { ok: true, incidente: get("SELECT * FROM crisis_incidents WHERE id = ? AND user_id = ?", id, userId) };
  }

  function listar(userId, limite = 50) {
    return all("SELECT * FROM crisis_incidents WHERE user_id = ? ORDER BY id DESC LIMIT ?", userId, Math.max(1, Math.min(200, Number(limite) || 50)));
  }

  return { crear, actualizar, listar, estados: ESTADOS };
}
