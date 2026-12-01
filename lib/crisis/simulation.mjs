// Simulation Engine: ejercicios educativos aislados de datos reales.
export const ETIQUETA_SIMULACION = "SIMULACIÓN — EJERCICIO DEMOSTRATIVO";

export const ESCENARIOS = Object.freeze({
  "lluvias-piura": {
    nombre: "Lluvias intensas en Piura (ejercicio)", region: "Piura (demostración)",
    eventos: [
      { t: 0, tipo: "introduccion", texto: "Ejercicio demostrativo: lluvias intensas simuladas en Piura." },
      { t: 20, tipo: "observacion", texto: "Dato ficticio: incremento simulado de precipitación." },
      { t: 45, tipo: "actividad", texto: "Actividad: revisar fuentes oficiales y preparar una lista de contactos." },
      { t: 70, tipo: "cierre", texto: "Fin del ejercicio. No se emitieron alertas reales." }
    ]
  },
  sismo: {
    nombre: "Respuesta ante sismo (ejercicio)", region: "demostración",
    eventos: [
      { t: 0, tipo: "introduccion", texto: "Ejercicio demostrativo de preparación sísmica." },
      { t: 30, tipo: "actividad", texto: "Actividad: identificar puntos de encuentro previamente definidos." },
      { t: 60, tipo: "cierre", texto: "Fin del ejercicio. No se registró un sismo real." }
    ]
  },
  "fuente-caida": {
    nombre: "Fuente de datos no disponible (ejercicio)", region: "demostración",
    eventos: [
      { t: 0, tipo: "introduccion", texto: "Se simula la caída de una fuente. El estado real sería DESCONOCIDO." },
      { t: 30, tipo: "actividad", texto: "Actividad: verificar fuentes alternas y marcar la antigüedad de los datos." },
      { t: 60, tipo: "cierre", texto: "Fin del ejercicio. La ausencia de datos no significa ausencia de peligro." }
    ]
  }
});

export function crearSimulationEngine({ all, get, run, ahora } = {}) {
  function iniciar(userId, { escenario = "lluvias-piura", duracionSeg = 90 } = {}) {
    const def = ESCENARIOS[String(escenario)];
    if (!def) return { ok: false, motivo: "Escenario no encontrado" };
    const activa = get("SELECT id FROM crisis_simulations WHERE user_id = ? AND estado IN ('EN_CURSO','PAUSADO') LIMIT 1", userId);
    if (activa) return { ok: false, motivo: "Ya hay un ejercicio activo", id: activa.id };
    const eventos = def.eventos.filter((e) => e.t <= Math.max(10, Math.min(600, Number(duracionSeg) || 90)))
      .map((e) => ({ ...e, simulado: true, etiqueta: ETIQUETA_SIMULACION }));
    const r = run("INSERT INTO crisis_simulations (user_id, escenario, estado, inicio, eventos, creado) VALUES (?, ?, 'EN_CURSO', ?, ?, ?)",
      userId, escenario, ahora(), JSON.stringify(eventos), ahora());
    return { ok: true, id: r.id, escenario, etiqueta: ETIQUETA_SIMULACION, duracionSeg, eventos };
  }

  function pausar(userId, id) {
    run("UPDATE crisis_simulations SET estado = 'PAUSADO' WHERE id = ? AND user_id = ? AND estado = 'EN_CURSO'", Number(id), userId);
    return { ok: true, estado: "PAUSADO" };
  }

  function reanudar(userId, id) {
    run("UPDATE crisis_simulations SET estado = 'EN_CURSO' WHERE id = ? AND user_id = ? AND estado = 'PAUSADO'", Number(id), userId);
    return { ok: true, estado: "EN_CURSO" };
  }

  function detener(userId, id, estado = "DETENIDO") {
    if (!["DETENIDO", "FINALIZADO", "CANCELADO"].includes(estado)) return { ok: false, motivo: "Estado no válido" };
    run("UPDATE crisis_simulations SET estado = ?, fin = ? WHERE id = ? AND user_id = ? AND estado IN ('EN_CURSO','PAUSADO')", estado, ahora(), Number(id), userId);
    return { ok: true, estado };
  }

  function estado(userId, id = null) {
    if (id) {
      const fila = get("SELECT * FROM crisis_simulations WHERE id = ? AND user_id = ?", Number(id), userId);
      if (!fila) return null;
      return { ...fila, eventos: JSON.parse(fila.eventos || "[]"), nota: ETIQUETA_SIMULACION };
    }
    return all("SELECT id, escenario, estado, inicio, fin FROM crisis_simulations WHERE user_id = ? ORDER BY id DESC LIMIT 20", userId);
  }

  function resultados(userId, id) {
    const s = estado(userId, id);
    if (!s) return null;
    return {
      simulacionId: s.id, escenario: s.escenario, estado: s.estado,
      eventos: s.eventos.length, etiqueta: ETIQUETA_SIMULACION,
      nota: "Los eventos son ficticios y no se mezclan con información oficial."
    };
  }

  return { iniciar, pausar, reanudar, detener, estado, resultados, escenarios: Object.keys(ESCENARIOS) };
}
