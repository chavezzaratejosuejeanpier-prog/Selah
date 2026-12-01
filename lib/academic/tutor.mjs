// Tutor: explicaciones deterministas con material autorizado; Gemini solo si se autoriza.
export const NIVELES = Object.freeze(["principiante", "intermedio", "avanzado", "tecnico", "breve", "detallado"]);

export function prepararExplicacion({ tema = "", nivel = "principiante", material = "", curso = "" } = {}) {
  const estilo = NIVELES.includes(nivel) ? nivel : "principiante";
  const fuentes = material ? "Con base en el material proporcionado." : "Sin material aportado: no se inventan ejemplos específicos.";
  return {
    ok: true,
    tipo: "EXPLICACION_DETERMINISTA",
    tema: String(tema).slice(0, 200),
    curso: curso ? String(curso).slice(0, 120) : null,
    nivel: estilo,
    pasos: [
      `1) Definir "${tema}" con palabras sencillas.`,
      "2) Relacionarlo con un ejemplo verificable del material, si existe.",
      "3) Comprobar la comprensión con una pregunta breve."
    ],
    material: String(material).slice(0, 6000),
    nota: `${fuentes} SELAH no simula un tutor generativo sin proveedor.`,
    promptGemini: [
      `Explica el tema "${tema}" para nivel ${estilo}.`,
      curso ? `Curso: ${curso}.` : "",
      material ? `Usa solo este material como fuente:\n${String(material).slice(0, 6000)}` : "No inventes datos fuera del material; si faltan, indícalo."
    ].filter(Boolean).join("\n")
  };
}

export function crearStudySession({ all, get, run, ahora } = {}) {
  function iniciar(userId, datos = {}) {
    const r = run(
      "INSERT INTO study_sessions (user_id, subject_id, tema, objetivo, inicio, estado, created_at) VALUES (?, ?, ?, ?, ?, 'EN_CURSO', ?)",
      userId, Number(datos.subject_id) || null, String(datos.tema || "").slice(0, 200) || null,
      String(datos.objetivo || "").slice(0, 300) || null, ahora(), ahora()
    );
    return { ok: true, sesion: get("SELECT * FROM study_sessions WHERE id = ? AND user_id = ?", r.id, userId) };
  }
  function finalizar(userId, id, resultado = "") {
    const actual = get("SELECT * FROM study_sessions WHERE id = ? AND user_id = ?", Number(id), userId);
    if (!actual) return { ok: false, motivo: "Sesión no encontrada" };
    const fin = ahora();
    run("UPDATE study_sessions SET fin = ?, estado = 'FINALIZADA', resultado = ? WHERE id = ? AND user_id = ?", fin, String(resultado).slice(0, 600), id, userId);
    return { ok: true, sesion: get("SELECT * FROM study_sessions WHERE id = ? AND user_id = ?", id, userId) };
  }
  function cancelar(userId, id) {
    run("UPDATE study_sessions SET estado = 'CANCELADA', fin = ? WHERE id = ? AND user_id = ? AND estado = 'EN_CURSO'", ahora(), Number(id), userId);
    return { ok: true };
  }
  function listar(userId, limite = 50) {
    return all("SELECT * FROM study_sessions WHERE user_id = ? ORDER BY inicio DESC LIMIT ?", userId, Math.max(1, Math.min(200, Number(limite) || 50)));
  }
  return { iniciar, finalizar, cancelar, listar, prepararExplicacion };
}
