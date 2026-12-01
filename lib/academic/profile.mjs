// Perfil académico y cursos: datos declarados por el usuario, sin inferencias cognitivas.
export function crearAcademicProfile({ all, get, run, ahora } = {}) {
  function crear(userId, datos = {}) {
    const nombre = String(datos.nombre || "").trim().slice(0, 120);
    if (nombre.length < 2) return { ok: false, motivo: "Nombre de curso demasiado corto" };
    const r = run(
      "INSERT INTO academic_subjects (user_id, nombre, descripcion, objetivo, nivel, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      userId, nombre, String(datos.descripcion || "").slice(0, 500) || null,
      String(datos.objetivo || "").slice(0, 500) || null,
      ["primaria", "secundaria", "universidad", "programador"].includes(datos.nivel) ? datos.nivel : null,
      ahora(), ahora()
    );
    return { ok: true, curso: get("SELECT * FROM academic_subjects WHERE id = ? AND user_id = ?", r.id, userId) };
  }
  function listar(userId) {
    return all("SELECT * FROM academic_subjects WHERE user_id = ? ORDER BY id DESC LIMIT 100", userId);
  }
  function obtener(userId, id) {
    return get("SELECT * FROM academic_subjects WHERE id = ? AND user_id = ?", Number(id), userId) || null;
  }
  function actualizar(userId, id, cambios = {}) {
    const actual = obtener(userId, id);
    if (!actual) return { ok: false, motivo: "Curso no encontrado" };
    run("UPDATE academic_subjects SET nombre = ?, descripcion = ?, objetivo = ?, nivel = ?, updated_at = ? WHERE id = ? AND user_id = ?",
      cambios.nombre !== undefined ? String(cambios.nombre).slice(0, 120) : actual.nombre,
      cambios.descripcion !== undefined ? String(cambios.descripcion).slice(0, 500) : actual.descripcion,
      cambios.objetivo !== undefined ? String(cambios.objetivo).slice(0, 500) : actual.objetivo,
      cambios.nivel !== undefined ? cambios.nivel : actual.nivel, ahora(), id, userId);
    return { ok: true, curso: obtener(userId, id) };
  }
  function eliminar(userId, id) {
    if (!obtener(userId, id)) return { ok: false, motivo: "Curso no encontrado" };
    run("DELETE FROM academic_subjects WHERE id = ? AND user_id = ?", Number(id), userId);
    return { ok: true, eliminado: !obtener(userId, id) };
  }
  function perfil(userId) {
    const cursos = listar(userId);
    return {
      tipo: "DECLARADO", cursos: cursos.length, niveles: [...new Set(cursos.map((c) => c.nivel).filter(Boolean))],
      nota: "No se infieren capacidades intelectuales ni se clasifica al estudiante."
    };
  }
  return { crear, listar, obtener, actualizar, eliminar, perfil };
}
