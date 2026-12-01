// Knowledge Engine: reutiliza biblioteca offline y notas; búsqueda textual, sin vectores.
import { esAntigua, validarEntrada } from "../biblioteca.mjs";

export function crearKnowledge({ all } = {}) {
  function buscar(userId, q = "", limite = 40) {
    const like = `%${String(q).slice(0, 120)}%`;
    const biblioteca = all("SELECT id, titulo, texto, fuente, actualizado FROM biblioteca WHERE user_id = ? AND (titulo LIKE ? OR texto LIKE ?) ORDER BY actualizado DESC LIMIT ?",
      userId, like, like, Math.max(1, Math.min(100, Number(limite) || 40)))
      .map((f) => ({ ...f, origen: "biblioteca", antigua: esAntigua(f.actualizado) }));
    const notas = all("SELECT id, title AS titulo, body AS texto, tags, created_at FROM notes WHERE user_id = ? AND (title LIKE ? OR body LIKE ?) ORDER BY id DESC LIMIT ?",
      userId, like, like, Math.max(1, Math.min(100, Number(limite) || 40)))
      .map((f) => ({ ...f, origen: "nota" }));
    return {
      ok: true, motor: "TEXTUAL", resultados: [...biblioteca, ...notas].slice(0, Math.max(1, Math.min(100, Number(limite) || 40))),
      nota: "Embeddings NO_DISPONIBLE; no se afirma búsqueda vectorial."
    };
  }
  function porCategoria(userId, categoria = "") {
    return all("SELECT id, title AS titulo, tags FROM notes WHERE user_id = ? ORDER BY id DESC LIMIT 100", userId)
      .filter((n) => !categoria || String(n.tags || "").toLowerCase().includes(categoria.toLowerCase()));
  }
  return { buscar, porCategoria, validarEntrada, esAntigua };
}
