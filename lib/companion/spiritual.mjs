// Guía espiritual voluntaria: nunca inventa versículos ni impone creencias.
export const TEMAS = Object.freeze([
  { id: "paz", nombre: "Paz interior", reflexion: "Haz una pausa breve y nombra una cosa que esté bajo tu control." },
  { id: "gratitud", nombre: "Gratitud", reflexion: "Piensa en algo que hoy funcionó y puedes agradecer sin obligarte." },
  { id: "servicio", nombre: "Servicio", reflexion: "Considera un gesto pequeño y voluntario que puedas ofrecer a alguien." }
]);

export function lectura({ tema = "paz", usuarioAportoTexto = null } = {}) {
  const entry = TEMAS.find((t) => t.id === tema) || TEMAS[0];
  return {
    ok: true,
    tema: entry.nombre,
    tipo: "REFLEXION_GENERADA_POR_SELAH",
    texto: entry.reflexion,
    citaBiblica: null,
    motivoSinCita: "No hay fuente verificada de traducción en esta instalación; SELAH no inventa referencias.",
    materialDelUsuario: usuarioAportoTexto ? String(usuarioAportoTexto).slice(0, 2000) : null,
    nota: "Voluntaria. No sustituye ayuda médica, psicológica ni espiritual profesional."
  };
}

export function crearSpiritual({ all, get, run, ahora } = {}) {
  function registrar(userId, datos = {}) {
    const texto = String(datos.texto || "").trim().slice(0, 2000);
    if (texto.length < 3) return { ok: false, motivo: "Reflexión demasiado corta" };
    const r = run(
      "INSERT INTO spiritual_reflections (user_id, tipo, texto, fuente, created_at) VALUES (?, ?, ?, ?, ?)",
      userId, String(datos.tipo || "reflexion").slice(0, 40), texto,
      datos.fuente ? String(datos.fuente).slice(0, 200) : null, ahora()
    );
    return { ok: true, reflexion: get("SELECT * FROM spiritual_reflections WHERE id = ? AND user_id = ?", r.id, userId) };
  }
  function listar(userId, limite = 30) {
    return all("SELECT id, tipo, texto, fuente, created_at FROM spiritual_reflections WHERE user_id = ? ORDER BY id DESC LIMIT ?", userId, Math.max(1, Math.min(100, Number(limite) || 30)));
  }
  return { lectura, registrar, listar, temas: TEMAS.map((t) => t.id) };
}
