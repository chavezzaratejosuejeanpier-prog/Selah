// Hábitos: rachas derivadas de registros reales, sin mensajes punitivos.
export function crearHabits({ all, get, run, ahora } = {}) {
  function crear(userId, datos = {}) {
    const nombre = String(datos.nombre || "").trim().slice(0, 120);
    if (nombre.length < 2) return { ok: false, motivo: "Nombre de hábito inválido" };
    const r = run("INSERT INTO habits (user_id, nombre, frecuencia, objetivo, unidad, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      userId, nombre, String(datos.frecuencia || "diaria").slice(0, 40),
      Number.isFinite(Number(datos.objetivo)) ? Number(datos.objetivo) : null,
      String(datos.unidad || "").slice(0, 30) || null, ahora());
    return { ok: true, habito: get("SELECT * FROM habits WHERE id = ? AND user_id = ?", r.id, userId) };
  }
  function registrar(userId, id, { fecha = ahora(), valor = 1 } = {}) {
    const habito = get("SELECT * FROM habits WHERE id = ? AND user_id = ? AND activo = 1", Number(id), userId);
    if (!habito) return { ok: false, motivo: "Hábito no encontrado" };
    const dia = String(fecha).slice(0, 10);
    const existe = get("SELECT id FROM habit_logs WHERE user_id = ? AND habit_id = ? AND fecha = ?", userId, id, dia);
    if (existe) run("UPDATE habit_logs SET valor = ? WHERE id = ?", Number(valor) || 1, existe.id);
    else run("INSERT INTO habit_logs (user_id, habit_id, fecha, valor, created_at) VALUES (?, ?, ?, ?, ?)", userId, id, dia, Number(valor) || 1, ahora());
    return { ok: true, registrado: true, fecha: dia, racha: racha(userId, id) };
  }
  function racha(userId, id) {
    const filas = all("SELECT fecha FROM habit_logs WHERE user_id = ? AND habit_id = ? ORDER BY fecha DESC", userId, id);
    if (!filas.length) return 0;
    const dias = new Set(filas.map((f) => String(f.fecha).slice(0, 10)));
    let conteo = 0;
    const d = new Date();
    for (;;) {
      const clave = d.toISOString().slice(0, 10);
      if (!dias.has(clave)) break;
      conteo++;
      d.setDate(d.getDate() - 1);
    }
    return conteo;
  }
  function listar(userId) {
    return all("SELECT * FROM habits WHERE user_id = ? AND activo = 1 ORDER BY id DESC LIMIT 100", userId)
      .map((h) => ({ ...h, racha: racha(userId, h.id) }));
  }
  function desactivar(userId, id) {
    run("UPDATE habits SET activo = 0 WHERE id = ? AND user_id = ?", Number(id), userId);
    return { ok: true };
  }
  return { crear, registrar, listar, racha, desactivar };
}
