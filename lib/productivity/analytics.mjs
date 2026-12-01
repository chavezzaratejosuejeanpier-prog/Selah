// Analítica con contadores reales y fórmula explícita.
export function crearAnalytics({ all } = {}) {
  function conteo(tabla, userId, extra = "", params = []) {
    try { return getCount(`SELECT COUNT(*) AS c FROM ${tabla} WHERE user_id = ? ${extra}`, userId, ...params); } catch { return 0; }
  }
  function getCount(sql, ...params) {
    const fila = all(sql, ...params)?.[0];
    return Number(fila?.c || 0);
  }

  function resumen(userId, { desde = null, hasta = null } = {}) {
    const rango = desde && hasta ? " AND created_at BETWEEN ? AND ?" : "";
    const params = rango ? [userId, desde, hasta] : [userId];
    const creadas = getCount(`SELECT COUNT(*) AS c FROM tasks WHERE user_id = ?${rango}`, ...params);
    const completadas = getCount(`SELECT COUNT(*) AS c FROM tasks WHERE user_id = ? AND done = 1${rango}`, ...params);
    const sesiones = getCount(`SELECT COUNT(*) AS c FROM focus_sessions WHERE user_id = ?${rango}`, ...params);
    const duracion = all(`SELECT COALESCE(SUM(duracion_ms),0) AS total FROM focus_sessions WHERE user_id = ?${rango}`, ...params)?.[0]?.total || 0;
    const documentos = getCount(`SELECT COUNT(*) AS c FROM generated_documents WHERE user_id = ?${rango}`, ...params);
    const proyectos = getCount(`SELECT COUNT(*) AS c FROM projects WHERE user_id = ? AND status = 'ACTIVE'${rango}`, ...params);
    const eventos = getCount(`SELECT COUNT(*) AS c FROM agenda_events WHERE user_id = ?${rango}`, ...params);
    return {
      tipo: "CALCULADO",
      periodo: desde && hasta ? { desde, hasta } : "completo",
      tareasCreadas: creadas, tareasCompletadas: completadas,
      tasaFinalizacion: creadas ? Number(((completadas / creadas) * 100).toFixed(2)) : null,
      formulaTasa: completadas > 0 ? "tareas completadas / tareas creadas × 100" : "sin datos suficientes",
      sesiones, duracionRegistradaMs: Number(duracion),
      documentosGenerados: documentos, proyectosActivos: proyectos, eventos,
      nota: "No se calculan productividad mental, eficiencia ni horas ahorradas."
    };
  }

  return { resumen, conteo };
}
