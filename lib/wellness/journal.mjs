// Diario: reutiliza moods y notes; sin puntuaciones psicológicas.
export function crearJournal({ all, get, run, ahora } = {}) {
  function registrar(userId, datos = {}) {
    const score = Number(datos.score);
    const texto = String(datos.texto || "").trim().slice(0, 3000);
    if ((!Number.isInteger(score) || score < 1 || score > 5) && texto.length < 3) {
      return { ok: false, motivo: "Registra un ánimo del 1 al 5 o una nota breve" };
    }
    const r = run(
      "INSERT INTO moods (user_id, score, energy, tags, note, created_at) VALUES (?, ?, ?, '[]', ?, ?)",
      userId, Number.isInteger(score) && score >= 1 && score <= 5 ? score : null,
      null, texto || null, ahora()
    );
    return { ok: true, entrada: get("SELECT * FROM moods WHERE id = ? AND user_id = ?", r.id, userId) };
  }
  function listar(userId, limite = 50) {
    return all("SELECT id, score, note, created_at FROM moods WHERE user_id = ? ORDER BY id DESC LIMIT ?", userId, Math.max(1, Math.min(200, Number(limite) || 50)));
  }
  return {
    registrar, listar,
    nota: "El ánimo es autodeclarado. No se infiere emoción desde el rostro ni se diagnostican trastornos."
  };
}
