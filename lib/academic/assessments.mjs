// Evaluaciones: preguntas aportadas y resultado calculado; sin notas oficiales.
export function crearAssessment({ all, get, run, ahora } = {}) {
  function crear(userId, datos = {}) {
    const preguntas = Array.isArray(datos.preguntas) ? datos.preguntas.slice(0, 40) : [];
    if (!preguntas.length) return { ok: false, motivo: "Se necesitan preguntas para evaluar" };
    const normalizadas = preguntas.map((p, i) => ({
      id: i + 1,
      enunciado: String(p.enunciado || "").slice(0, 500),
      opciones: Array.isArray(p.opciones) ? p.opciones.slice(0, 6).map((o) => String(o).slice(0, 200)) : [],
      respuesta: p.respuesta === undefined || p.respuesta === null ? null : String(p.respuesta).slice(0, 200),
      explicacion: String(p.explicacion || "").slice(0, 500),
      tema: String(p.tema || datos.tema || "").slice(0, 120) || null,
      dificultadDeclarada: String(p.dificultad || "no-declarada").slice(0, 40),
      tipo: ["opcion_multiple", "verdadero_falso", "respuesta_corta"].includes(p.tipo) ? p.tipo : "respuesta_corta"
    })).filter((p) => p.enunciado.length >= 3);
    if (!normalizadas.length) return { ok: false, motivo: "Ninguna pregunta válida" };
    const r = run(
      "INSERT INTO assessments (user_id, subject_id, tema, preguntas, respuestas, created_at) VALUES (?, ?, ?, ?, '[]', ?)",
      userId, Number(datos.subject_id) || null, String(datos.tema || "").slice(0, 120) || null,
      JSON.stringify(normalizadas), ahora()
    );
    return { ok: true, evaluacion: get("SELECT * FROM assessments WHERE id = ? AND user_id = ?", r.id, userId) };
  }

  function responder(userId, id, respuestas = []) {
    const fila = get("SELECT * FROM assessments WHERE id = ? AND user_id = ?", Number(id), userId);
    if (!fila) return { ok: false, motivo: "Evaluación no encontrada" };
    const preguntas = JSON.parse(fila.preguntas || "[]");
    const dadas = new Map(respuestas.map((r) => [Number(r.id), String(r.respuesta ?? "")]));
    const detalle = preguntas.map((p) => {
      const respuesta = dadas.get(p.id);
      const respondida = respuesta !== undefined && respuesta.trim() !== "";
      const correcta = respondida && p.respuesta !== null &&
        respuesta.trim().toLocaleLowerCase() === String(p.respuesta).trim().toLocaleLowerCase();
      return {
        id: p.id, tema: p.tema, respondida, correcta,
        estado: !respondida ? "OMITIDA" : p.respuesta === null ? "PENDIENTE_REVISION" : correcta ? "CORRECTA" : "INCORRECTA"
      };
    });
    const evaluables = detalle.filter((d) => d.estado !== "PENDIENTE_REVISION");
    const correctas = evaluables.filter((d) => d.correcta).length;
    const resultado = {
      tipo: "CALCULADO",
      formula: "aciertos / preguntas evaluables × 100 (excluye pendientes de revisión)",
      preguntas: preguntas.length, respondidas: detalle.filter((d) => d.respondida).length,
      correctas, incorrectas: evaluables.filter((d) => d.estado === "INCORRECTA").length,
      omitidas: detalle.filter((d) => !d.respondida).length,
      pendientesRevision: detalle.filter((d) => d.estado === "PENDIENTE_REVISION").length,
      porcentaje: evaluables.length ? Number(((correctas / evaluables.length) * 100).toFixed(2)) : null,
      detalle,
      nota: "SELAH no emite calificaciones oficiales."
    };
    run("UPDATE assessments SET respuestas = ?, resultado = ? WHERE id = ? AND user_id = ?", JSON.stringify(respuestas), JSON.stringify(resultado), id, userId);
    return { ok: true, resultado };
  }

  function resultados(userId, limite = 50) {
    return all("SELECT id, tema, resultado, created_at FROM assessments WHERE user_id = ? ORDER BY id DESC LIMIT ?", userId, Math.max(1, Math.min(200, Number(limite) || 50)))
      .map((f) => ({ ...f, resultado: (() => { try { return JSON.parse(f.resultado || "null"); } catch { return null; } })() }));
  }
  return { crear, responder, resultados };
}
