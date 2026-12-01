// Agenda local: fechas relativas resueltas con hora local; sin sincronización externa.
const DIAS = { domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6 };

function fechaLocal(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function resolverFecha(texto, ahora = new Date()) {
  const t = String(texto || "").toLowerCase();
  const hora = t.match(/\b([01]\d|2[0-3]):([0-5]\d)\b/);
  const hhmm = hora ? hora[0] : null;
  const base = new Date(ahora.getTime());
  if (t.includes("mañana")) base.setDate(base.getDate() + 1);
  else if (t.includes("hoy")) {}
  else {
    const dia = Object.entries(DIAS).find(([nombre]) => t.includes(nombre));
    if (dia) {
      const objetivo = dia[1];
      const actual = base.getDay();
      let delta = (objetivo - actual + 7) % 7;
      if (delta === 0) delta = 7;
      base.setDate(base.getDate() + delta);
    } else return { ok: false, motivo: "No pude resolver la fecha; indícala de forma explícita" };
  }
  return {
    ok: true,
    fecha: fechaLocal(base),
    hora: hhmm,
    requiereHora: !hhmm,
    zona: Intl.DateTimeFormat().resolvedOptions().timeZone || "local"
  };
}

export function crearAgenda({ all, get, run, ahora } = {}) {
  function crear(userId, datos = {}) {
    const titulo = String(datos.titulo || "").trim().slice(0, 160);
    const inicio = String(datos.inicio || "");
    if (titulo.length < 2) return { ok: false, motivo: "Título demasiado corto" };
    if (!/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(inicio)) return { ok: false, motivo: "Inicio debe ser YYYY-MM-DDTHH:MM" };
    if (datos.fin && String(datos.fin) <= inicio) return { ok: false, motivo: "El fin debe ser posterior al inicio" };
    const r = run(
      `INSERT INTO agenda_events (user_id, titulo, inicio, fin, descripcion, recordatorio_min, recurrencia, status, fuente, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVO', 'local', ?, ?)`,
      userId, titulo, inicio, datos.fin || null, String(datos.descripcion || "").slice(0, 500) || null,
      Number(datos.recordatorio_min) || null, datos.recurrencia ? String(datos.recurrencia).slice(0, 40) : null, ahora(), ahora()
    );
    const fila = get("SELECT * FROM agenda_events WHERE id = ? AND user_id = ?", r.id, userId);
    return { ok: Boolean(fila), evento: fila };
  }

  function actualizar(userId, id, cambios = {}) {
    const actual = get("SELECT * FROM agenda_events WHERE id = ? AND user_id = ?", Number(id), userId);
    if (!actual) return { ok: false, motivo: "Evento no encontrado" };
    run("UPDATE agenda_events SET titulo = ?, inicio = ?, fin = ?, descripcion = ?, status = ?, updated_at = ? WHERE id = ? AND user_id = ?",
      cambios.titulo !== undefined ? String(cambios.titulo).slice(0, 160) : actual.titulo,
      cambios.inicio || actual.inicio,
      cambios.fin !== undefined ? cambios.fin : actual.fin,
      cambios.descripcion !== undefined ? String(cambios.descripcion).slice(0, 500) : actual.descripcion,
      cambios.status || actual.status, ahora(), id, userId);
    return { ok: true, evento: get("SELECT * FROM agenda_events WHERE id = ? AND user_id = ?", id, userId) };
  }

  function cancelar(userId, id) { return actualizar(userId, id, { status: "CANCELADO" }); }

  function listar(userId, { desde = null, hasta = null, limite = 100 } = {}) {
    let sql = "SELECT * FROM agenda_events WHERE user_id = ? AND status = 'ACTIVO'";
    const params = [userId];
    if (desde) { sql += " AND inicio >= ?"; params.push(desde); }
    if (hasta) { sql += " AND inicio <= ?"; params.push(hasta); }
    sql += " ORDER BY inicio ASC LIMIT ?";
    params.push(Math.max(1, Math.min(300, Number(limite) || 100)));
    return all(sql, ...params);
  }

  function conflictos(userId) {
    const eventos = listar(userId, { limite: 300 });
    const salida = [];
    for (let i = 0; i < eventos.length; i++) {
      for (let j = i + 1; j < eventos.length; j++) {
        const a = eventos[i], b = eventos[j];
        if (String(a.inicio).slice(0, 10) !== String(b.inicio).slice(0, 10)) continue;
        const finA = a.fin || `${a.inicio.slice(0, 10)}T23:59`;
        const finB = b.fin || `${b.inicio.slice(0, 10)}T23:59`;
        if (a.inicio < finB && b.inicio < finA) salida.push({ a: a.id, b: b.id, motivo: "Horarios superpuestos" });
      }
    }
    return salida;
  }

  return { crear, actualizar, cancelar, listar, conflictos, resolverFecha };
}

export function aICS(eventos = []) {
  const esc = (s) => String(s || "").replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
  const lineas = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SELAH//Agenda local//ES"];
  for (const e of eventos) {
    lineas.push("BEGIN:VEVENT", `UID:${e.id}@selah-local`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
      `DTSTART:${String(e.inicio).replace(/[-:]/g, "")}`, `SUMMARY:${esc(e.titulo)}`, "END:VEVENT");
  }
  lineas.push("END:VCALENDAR");
  return lineas.join("\r\n");
}
