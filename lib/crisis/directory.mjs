// Directorio: la tabla existente se amplió con procedencia; nunca se inventan teléfonos.
export function crearDirectory({ all, get, run, ahora } = {}) {
  function listar() {
    return all(`SELECT id, nombre, categoria, telefono, direccion, enlace, notas, fuente, verificado, fecha_verificacion, updated_at
                 FROM directorio ORDER BY categoria, nombre LIMIT 200`);
  }
  function verificar(userId, id, { fuente = null } = {}) {
    if (!userId) return { ok: false, motivo: "Usuario requerido" };
    const fila = get("SELECT id FROM directorio WHERE id = ?", Number(id));
    if (!fila) return { ok: false, motivo: "Contacto no encontrado" };
    run("UPDATE directorio SET fuente = ?, verificado = 1, fecha_verificacion = ?, updated_at = ? WHERE id = ?",
      fuente ? String(fuente).slice(0, 200) : null, ahora(), ahora(), id);
    return { ok: true, verificado: Boolean(get("SELECT verificado FROM directorio WHERE id = ?", id)?.verificado) };
  }
  function resumen() {
    const filas = listar();
    return {
      total: filas.length,
      verificados: filas.filter((f) => f.verificado === 1).length,
      nota: "Los contactos los carga el administrador. SELAH no inventa números ni confirma disponibilidad."
    };
  }
  return { listar, verificar, resumen };
}
