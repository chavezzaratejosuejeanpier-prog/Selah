// Spaced repetition sobre la tabla flashcards existente y lib/repaso.mjs (SM-2).
import { calcularSiguiente, tarjetasPendientes, esDominada } from "../repaso.mjs";

export function crearRepetition({ all, get, run, ahora } = {}) {
  function crear(userId, datos = {}) {
    const frente = String(datos.frente || "").trim().slice(0, 300);
    const dorso = String(datos.dorso || "").trim().slice(0, 1200);
    if (frente.length < 3 || dorso.length < 3) return { ok: false, motivo: "Tarjeta incompleta" };
    const r = run(
      "INSERT INTO flashcards (user_id, frente, dorso, proxima, created_at) VALUES (?, ?, ?, ?, ?)",
      userId, frente, dorso, ahora(), ahora()
    );
    return { ok: true, tarjeta: get("SELECT * FROM flashcards WHERE id = ? AND user_id = ?", r.id, userId) };
  }
  function listar(userId) {
    return all("SELECT * FROM flashcards WHERE user_id = ? ORDER BY proxima, id LIMIT 200", userId);
  }
  function pendientes(userId, ahoraMs = Date.now()) {
    return tarjetasPendientes(listar(userId), ahoraMs).map((f) => f.id);
  }
  function revisar(userId, id, calidad) {
    const fila = get("SELECT * FROM flashcards WHERE id = ? AND user_id = ?", Number(id), userId);
    if (!fila) return { ok: false, motivo: "Tarjeta no encontrada" };
    const siguiente = calcularSiguiente({ ...fila, calidad, ahoraMs: Date.now() });
    run(`UPDATE flashcards SET fase = ?, intervalo = ?, facilidad = ?, repeticiones = ?, aciertos = ?, fallos = ?, proxima = ?, last_review = ? WHERE id = ? AND user_id = ?`,
      siguiente.fase, siguiente.intervalo, siguiente.facilidad, siguiente.repeticiones,
      (fila.aciertos || 0) + (calidad >= 3 ? 1 : 0),
      (fila.fallos || 0) + (calidad < 3 ? 1 : 0),
      siguiente.proxima, ahora(), id, userId);
    return { ok: true, siguiente };
  }
  function actualizar(userId, id, cambios = {}) {
    const fila = get("SELECT * FROM flashcards WHERE id = ? AND user_id = ?", Number(id), userId);
    if (!fila) return { ok: false, motivo: "Tarjeta no encontrada" };
    run("UPDATE flashcards SET frente = ?, dorso = ? WHERE id = ? AND user_id = ?",
      cambios.frente !== undefined ? String(cambios.frente).slice(0, 300) : fila.frente,
      cambios.dorso !== undefined ? String(cambios.dorso).slice(0, 1200) : fila.dorso, id, userId);
    return { ok: true, tarjeta: get("SELECT * FROM flashcards WHERE id = ? AND user_id = ?", id, userId) };
  }
  function eliminar(userId, id) {
    run("DELETE FROM flashcards WHERE id = ? AND user_id = ?", Number(id), userId);
    return { ok: true };
  }
  function resumen(userId, ahoraMs = Date.now()) {
    const filas = listar(userId);
    return {
      tipo: "CALCULADO", total: filas.length,
      pendientes: tarjetasPendientes(filas, ahoraMs).length,
      dominadas: filas.filter(esDominada).length,
      nota: "Las fechas las calcula SM-2; no representan resultados reales de memoria humana."
    };
  }
  return { crear, listar, pendientes, revisar, actualizar, eliminar, resumen };
}
