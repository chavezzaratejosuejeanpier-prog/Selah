// Actividad física declarada manualmente; sin calorías exactas ni pasos inventados.
export function crearActivity({ all, get, run, ahora } = {}) {
  function registrar(userId, datos = {}) {
    const tipo = String(datos.tipo || "").trim().slice(0, 80);
    if (tipo.length < 2) return { ok: false, motivo: "Tipo de actividad inválido" };
    const minutos = Number(datos.minutos);
    const distancia = Number(datos.distancia);
    const r = run(
      "INSERT INTO activity_logs (user_id, tipo, minutos, distancia, notas, fuente, created_at) VALUES (?, ?, ?, ?, ?, 'manual', ?)",
      userId, tipo, Number.isFinite(minutos) && minutos > 0 ? Math.round(minutos) : null,
      Number.isFinite(distancia) && distancia >= 0 ? distancia : null,
      String(datos.notas || "").slice(0, 400) || null, ahora()
    );
    return { ok: true, registro: get("SELECT * FROM activity_logs WHERE id = ? AND user_id = ?", r.id, userId) };
  }
  function resumen(userId, limite = 30) {
    const filas = all("SELECT tipo, minutos, distancia, created_at, fuente FROM activity_logs WHERE user_id = ? ORDER BY id DESC LIMIT ?", userId, Math.max(1, Math.min(200, Number(limite) || 30)));
    const totalMin = filas.reduce((s, f) => s + (Number(f.minutos) || 0), 0);
    const totalKm = filas.reduce((s, f) => s + (Number(f.distancia) || 0), 0);
    return {
      tipo: "CALCULADO", registros: filas.length,
      minutosDeclarados: totalMin, distanciaDeclarada: Number(totalKm.toFixed(2)),
      fuentes: [...new Set(filas.map((f) => f.fuente))],
      nota: "No se calculan calorías ni pasos sin datos suficientes."
    };
  }
  return { registrar, resumen };
}
