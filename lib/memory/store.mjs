// Acceso a datos del Memory Engine. Usa tablas existentes + columnas migradas.
import { hashContenido, normalizarContenido } from "./deduplication.mjs";
import { crearTombstone, puedeTransicion } from "./lifecycle.mjs";

export function normalizarFila(fila) {
  if (!fila) return null;
  const contenido = fila.content || fila.valor || "";
  let tags = [];
  try { tags = typeof fila.tags === "string" ? JSON.parse(fila.tags || "[]") : (fila.tags || []); } catch {}
  return {
    ...fila,
    contenido,
    valor: contenido,
    tags: Array.isArray(tags) ? tags : [],
    categoria: fila.category || "personal",
    estado: fila.status || "ACTIVE"
  };
}

export function crearMemoryStore({ all, get, run, ahora, diagnostico = null } = {}) {
  function listar(userId, { estado = "ACTIVE", categoria = null, limite = 60, q = null } = {}) {
    let sql = "SELECT * FROM memory WHERE user_id = ?";
    const params = [userId];
    if (estado && estado !== "TODOS") { sql += " AND status = ?"; params.push(estado); }
    if (categoria) { sql += " AND category = ?"; params.push(categoria); }
    if (q) { sql += " AND (valor LIKE ? OR content LIKE ?)"; const like = `%${String(q).slice(0, 80)}%`; params.push(like, like); }
    sql += " ORDER BY updated_at DESC LIMIT ?";
    params.push(Math.max(1, Math.min(200, limite)));
    return all(sql, ...params).map(normalizarFila);
  }

  function obtener(userId, id) {
    return normalizarFila(get("SELECT * FROM memory WHERE id = ? AND user_id = ?", Number(id), userId));
  }

  function crear(userId, datos = {}) {
    const contenido = String(datos.contenido || datos.valor || "").slice(0, 240);
    const clave = String(datos.clave || normalizarContenido(contenido).slice(0, 60));
    const momento = ahora();
    const r = run(
      `INSERT INTO memory (user_id, clave, valor, category, title, content, normalized_content, source_type, source_reference, tags, importance, verification_status, sensitivity, status, supersedes_id, valid_from, valid_until, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      userId, clave, contenido, datos.category || "personal", datos.title || null, contenido,
      normalizarContenido(contenido), datos.source_type || "usuario", datos.source_reference || null,
      JSON.stringify(datos.tags || []), Number(datos.importance ?? 0.5),
      datos.verification_status || "NO_CONFIRMADO", datos.sensitivity || "normal",
      datos.status || "ACTIVE", datos.supersedes_id || null,
      datos.valid_from || null, datos.valid_until || null, momento, momento
    );
    return obtener(userId, r.id);
  }

  function actualizar(userId, id, cambios = {}) {
    const actual = obtener(userId, id);
    if (!actual) return null;
    const contenido = cambios.contenido !== undefined ? String(cambios.contenido).slice(0, 240) : actual.contenido;
    run(
      `UPDATE memory SET valor = ?, content = ?, normalized_content = ?, category = ?, title = ?, tags = ?,
        importance = ?, verification_status = ?, sensitivity = ?, status = ?, supersedes_id = ?,
        valid_from = ?, valid_until = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
      contenido, contenido, normalizarContenido(contenido),
      cambios.category ?? actual.category, cambios.title !== undefined ? cambios.title : actual.title,
      JSON.stringify(cambios.tags ?? actual.tags),
      Number(cambios.importance ?? actual.importance),
      cambios.verification_status ?? actual.verification_status,
      cambios.sensitivity ?? actual.sensitivity,
      cambios.status ?? actual.status,
      cambios.supersedes_id !== undefined ? cambios.supersedes_id : actual.supersedes_id,
      cambios.valid_from !== undefined ? cambios.valid_from : actual.valid_from,
      cambios.valid_until !== undefined ? cambios.valid_until : actual.valid_until,
      ahora(), id, userId
    );
    return obtener(userId, id);
  }

  function cambiarEstado(userId, id, estado, motivo = "") {
    const actual = obtener(userId, id);
    if (!actual || !puedeTransicion(actual.estado, estado)) return { ok: false, motivo: "Transición no permitida" };
    if (estado === "DELETED") {
      const tumba = crearTombstone(id, hashContenido(actual.contenido));
      run("INSERT OR IGNORE INTO memory_tombstones (user_id, hash, memory_id, creado) VALUES (?, ?, ?, ?)", userId, tumba.hash, id, tumba.creado);
      // Purga: solo quedan id, dueño, categoría, fechas y estado. `clave` contenía el texto normalizado.
      run(`UPDATE memory SET clave = ?, valor = '', content = '', normalized_content = '', title = NULL, tags = '[]',
             source_reference = NULL, valid_from = NULL, valid_until = NULL, supersedes_id = NULL, status = 'DELETED', updated_at = ?
           WHERE id = ? AND user_id = ?`, `eliminado:${id}`, ahora(), id, userId);
      diagnostico?.registrar({ eliminaciones: (diagnostico.instantanea().eliminaciones || 0) + 1 });
      return { ok: true, motivo, estado };
    }
    actualizar(userId, id, { status: estado });
    return { ok: true, motivo, estado };
  }

  function esTombstone(userId, contenido) {
    return Boolean(get("SELECT 1 AS ok FROM memory_tombstones WHERE user_id = ? AND hash = ?", userId, hashContenido(contenido))?.ok);
  }

  function categorias(userId) {
    return all("SELECT category AS categoria, COUNT(*) AS total FROM memory WHERE user_id = ? AND status = 'ACTIVE' GROUP BY category ORDER BY total DESC", userId);
  }

  function configuracion(userId) {
    const fila = get("SELECT mode, use_in_chat, updated_at FROM memory_settings WHERE user_id = ?", userId);
    return fila || { mode: "EXPLICITA", use_in_chat: 1, updated_at: null };
  }

  function guardarConfiguracion(userId, { mode, use_in_chat } = {}) {
    const actual = configuracion(userId);
    run(
      `INSERT INTO memory_settings (user_id, mode, use_in_chat, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET mode = excluded.mode, use_in_chat = excluded.use_in_chat, updated_at = excluded.updated_at`,
      userId, mode || actual.mode, use_in_chat === undefined ? actual.use_in_chat : (use_in_chat ? 1 : 0), ahora()
    );
    return configuracion(userId);
  }

  return { listar, obtener, crear, actualizar, cambiarEstado, esTombstone, categorias, configuracion, guardarConfiguracion };
}
