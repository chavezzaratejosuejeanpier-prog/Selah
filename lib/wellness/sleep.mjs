// Sueño registrado manualmente con diferencia correcta entre días.
export function calcularMinutos(inicioISO, finISO) {
  const a = Date.parse(String(inicioISO || ""));
  const b = Date.parse(String(finISO || ""));
  if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) return null;
  return Math.round((b - a) / 60000);
}

export function crearSleep({ all, get, run, ahora } = {}) {
  function registrar(userId, datos = {}) {
    const minutos = calcularMinutos(datos.inicio, datos.fin);
    if (!minutos || minutos > 1440) return { ok: false, motivo: "Horas de sueño no válidas" };
    const r = run(
      "INSERT INTO sleep_logs (user_id, inicio, fin, minutos, interrupciones, calidad, notas, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      userId, datos.inicio, datos.fin, minutos,
      Number.isFinite(Number(datos.interrupciones)) ? Math.max(0, Number(datos.interrupciones)) : null,
      String(datos.calidad || "").slice(0, 40) || null,
      String(datos.notas || "").slice(0, 400) || null, ahora()
    );
    return { ok: true, registro: get("SELECT * FROM sleep_logs WHERE id = ? AND user_id = ?", r.id, userId) };
  }
  function resumen(userId, limite = 30) {
    const filas = all("SELECT inicio, fin, minutos, calidad, interrupciones FROM sleep_logs WHERE user_id = ? ORDER BY inicio DESC LIMIT ?", userId, Math.max(1, Math.min(200, Number(limite) || 30)));
    const validas = filas.filter((f) => Number(f.minutos) > 0);
    const promedio = validas.length ? validas.reduce((s, f) => s + Number(f.minutos), 0) / validas.length : null;
    return {
      tipo: "CALCULADO", registros: filas.length,
      promedioMinutos: promedio === null ? null : Number(promedio.toFixed(1)),
      formula: promedio === null ? "sin datos" : "suma de minutos registrados / número de registros",
      nota: "Datos autodeclarados. No se detectan fases del sueño ni se diagnostican trastornos."
    };
  }
  return { registrar, resumen, calcularMinutos };
}
