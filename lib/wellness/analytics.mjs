// Analítica de bienestar descriptiva con fórmulas simples y sin puntajes de salud.
export function crearWellnessAnalytics({ all } = {}) {
  function resumen(userId) {
    const conteo = (tabla) => {
      try { return Number(all(`SELECT COUNT(*) AS c FROM ${tabla} WHERE user_id = ?`, userId)?.[0]?.c || 0); } catch { return 0; }
    };
    const habitoDias = all("SELECT habit_id, COUNT(DISTINCT fecha) AS dias FROM habit_logs WHERE user_id = ? GROUP BY habit_id", userId);
    const sueno = all("SELECT minutos FROM sleep_logs WHERE user_id = ?", userId).map((f) => Number(f.minutos)).filter(Number.isFinite);
    const actividad = all("SELECT minutos FROM activity_logs WHERE user_id = ?", userId).map((f) => Number(f.minutos)).filter(Number.isFinite);
    const promedio = (arr) => arr.length ? Number((arr.reduce((s, n) => s + n, 0) / arr.length).toFixed(1)) : null;
    return {
      tipo: "CALCULADO",
      habitos: conteo("habits"),
      diasPorHabito: habitoDias.map((h) => ({ habitId: h.habit_id, dias: h.dias })),
      registrosSueno: sueno.length,
      promedioSuenoMin: promedio(sueno),
      registrosActividad: actividad.length,
      minutosActividad: actividad.reduce((s, n) => s + n, 0),
      sesionesRespiracion: conteo("breathing_sessions"),
      entradasDiario: conteo("moods"),
      nota: "No se genera puntuación de salud, energía ni estrés clínico."
    };
  }
  return { resumen };
}
