// Recuperación textual acotada + contrato semántico opcional. Sin vectores ficticios.
import { ordenarPorRelevancia } from "./relevance.mjs";
import { buscarSemanticamente, estadoSemantico } from "./embeddings.mjs";

export function detectarFTS5(all) {
  try {
    const filas = all("SELECT 1 AS ok FROM pragma_compile_options WHERE compile_options LIKE ?", "%ENABLE_FTS5%");
    return filas?.length ? "DISPONIBLE" : "NO_DISPONIBLE";
  } catch {
    return "NO_DISPONIBLE";
  }
}

export function crearRetrieval({ store, all, run, ahora, diagnostico = null } = {}) {
  const fts5 = detectarFTS5(all || (() => []));

  async function buscar({ userId, consulta = "", limite = 6, incluirArchivados = false, ahoraMs = Date.now() } = {}) {
    const inicio = Date.now();
    const q = String(consulta || "").trim().slice(0, 160);
    const candidatos = store.listar(userId, { estado: "ACTIVE", limite: 200, q: null });
    if (incluirArchivados) candidatos.push(...store.listar(userId, { estado: "ARCHIVED", limite: 50 }));
    let resultados = ordenarPorRelevancia(candidatos, q, { ahoraMs });

    const semantico = estadoSemantico();
    if (semantico.vectorialActivo) {
      const extra = await buscarSemanticamente(q, { userId, limite });
      const ids = new Set((extra.resultados || []).map((r) => r.id));
      if (ids.size) resultados = resultados.filter((r) => ids.has(r.recuerdo.id)).concat(
        (extra.resultados || []).filter((r) => !resultados.some((x) => x.recuerdo.id === r.id)).map((r) => ({ recuerdo: r, puntaje: 0.5, motivos: ["búsqueda semántica"], vigente: true }))
      );
    }

    resultados = resultados.slice(0, Math.max(1, Math.min(20, limite)));
    for (const r of resultados) {
      try { run("UPDATE memory SET last_accessed_at = ? WHERE id = ? AND user_id = ?", ahora(), r.recuerdo.id, userId); } catch {}
    }
    diagnostico?.recuperacion({ duracionMs: Date.now() - inicio, recuperados: resultados.length });
    diagnostico?.registrar({ fts5, totalActivos: store.listar(userId, { estado: "ACTIVE", limite: 200 }).length });
    return resultados;
  }

  function buscarSync({ userId, consulta = "", limite = 6, incluirArchivados = false, ahoraMs = Date.now(), relacionados = "" } = {}) {
    const inicio = Date.now();
    const candidatos = store.listar(userId, { estado: "ACTIVE", limite: 200 });
    if (incluirArchivados) candidatos.push(...store.listar(userId, { estado: "ARCHIVED", limite: 50 }));
    const resultados = ordenarPorRelevancia(candidatos, String(consulta || "").slice(0, 160), { ahoraMs, relacionados: String(relacionados || "").slice(0, 400) })
      .slice(0, Math.max(1, Math.min(20, limite)));
    for (const r of resultados) {
      try { run("UPDATE memory SET last_accessed_at = ? WHERE id = ? AND user_id = ?", ahora(), r.recuerdo.id, userId); } catch {}
    }
    diagnostico?.recuperacion({ duracionMs: Date.now() - inicio, recuperados: resultados.length });
    return resultados;
  }

  return { buscar, buscarSync, fts5, motor: "TEXTUAL_PONDERADA" };
}
