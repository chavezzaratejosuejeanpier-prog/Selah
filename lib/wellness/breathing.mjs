// Respiración: patrones verificables con marcas de tiempo reales.
export const PATRONES = Object.freeze({
  "4-4-4": { inhala: 4, sostiene: 4, exhala: 4 },
  "4-4-6": { inhala: 4, sostiene: 4, exhala: 6 },
  "5-5": { inhala: 5, sostiene: 0, exhala: 5 }
});

export function crearBreathing({ all, get, run, ahora } = {}) {
  function iniciar(userId, { patron = "4-4-4", ciclos = 4 } = {}) {
    const def = PATRONES[String(patron)];
    if (!def) return { ok: false, motivo: "Patrón no disponible" };
    const segundos = (def.inhala + def.sostiene + def.exhala) * Math.max(1, Math.min(20, Number(ciclos) || 4));
    const r = run(
      "INSERT INTO breathing_sessions (user_id, patron, duracion_seg, inicio, estado, created_at) VALUES (?, ?, ?, ?, 'EN_CURSO', ?)",
      userId, patron, segundos, ahora(), ahora()
    );
    return { ok: true, id: r.id, patron, fases: def, ciclos, duracionSeg: segundos, inicio: ahora() };
  }
  function cancelar(userId, id) {
    run("UPDATE breathing_sessions SET estado = 'CANCELADO', fin = ? WHERE id = ? AND user_id = ? AND estado = 'EN_CURSO'", ahora(), Number(id), userId);
    return { ok: true, estado: "CANCELADO" };
  }
  function finalizar(userId, id) {
    run("UPDATE breathing_sessions SET estado = 'FINALIZADO', fin = ? WHERE id = ? AND user_id = ? AND estado = 'EN_CURSO'", ahora(), Number(id), userId);
    return { ok: true, estado: "FINALIZADO" };
  }
  function historial(userId, limite = 30) {
    return all("SELECT * FROM breathing_sessions WHERE user_id = ? ORDER BY inicio DESC LIMIT ?", userId, Math.max(1, Math.min(200, Number(limite) || 30)));
  }
  return { iniciar, cancelar, finalizar, historial, patrones: Object.keys(PATRONES) };
}
