// Analítica académica: contadores reales y fórmula de resultado observable.
export function crearAcademicAnalytics({ all } = {}) {
  function conteo(sql, ...params) {
    try { return Number(all(sql, ...params)?.[0]?.c || 0); } catch { return 0; }
  }
  function resumen(userId) {
    const sesiones = conteo("SELECT COUNT(*) AS c FROM study_sessions WHERE user_id = ?", userId);
    const evaluaciones = all("SELECT resultado FROM assessments WHERE user_id = ?", userId)
      .map((f) => { try { return JSON.parse(f.resultado || "null"); } catch { return null; } })
      .filter(Boolean);
    const respuestas = evaluaciones.reduce((s, e) => s + (e.respondidas || 0), 0);
    const correctas = evaluaciones.reduce((s, e) => s + (e.correctas || 0), 0);
    const tarjetas = all("SELECT fase FROM flashcards WHERE user_id = ?", userId);
    return {
      tipo: "CALCULADO",
      cursos: conteo("SELECT COUNT(*) AS c FROM academic_subjects WHERE user_id = ?", userId),
      sesiones,
      evaluaciones: evaluaciones.length,
      respuestas, correctas,
      tasaAciertos: respuestas ? Number(((correctas / respuestas) * 100).toFixed(2)) : null,
      formula: correctas ? "aciertos / respuestas evaluadas × 100" : "sin datos suficientes",
      tarjetas: tarjetas.length,
      tarjetasDominadas: tarjetas.filter((t) => t.fase >= 3).length,
      nota: "No se calcula inteligencia, CI ni porcentaje de dominio de memoria."
    };
  }
  return { resumen };
}
