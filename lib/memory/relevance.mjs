// Puntuación transparente: no es probabilidad de verdad, solo prioridad de recuperación.
import { normalizarContenido } from "./deduplication.mjs";

export const PESOS = Object.freeze({
  texto: 0.35,
  tags: 0.15,
  categoria: 0.10,
  vigencia: 0.15,
  recencia: 0.10,
  importancia: 0.10,
  proyecto: 0.05
});

const dia = 86_400_000;

export function puntuarRecuerdo(recuerdo, consulta, { ahoraMs = Date.now(), pesos = PESOS } = {}) {
  const motivos = [];
  const contenido = normalizarContenido(recuerdo.contenido || recuerdo.valor || "");
  const q = normalizarContenido(consulta);
  const terminos = q.split(" ").filter((p) => p.length >= 3);
  const coincidencias = terminos.filter((t) => contenido.includes(t)).length;
  const texto = terminos.length ? Math.min(1, coincidencias / terminos.length) : 0;
  if (texto > 0) motivos.push(`${coincidencias} término(s) coincidente(s)`);

  const tags = Array.isArray(recuerdo.tags) ? recuerdo.tags : (() => { try { return JSON.parse(recuerdo.tags || "[]"); } catch { return []; } })();
  const tagHit = tags.some((t) => q.includes(normalizarContenido(t))) ? 1 : 0;
  if (tagHit) motivos.push("etiqueta relacionada");

  const categoriaHit = recuerdo.category && q.includes(normalizarContenido(recuerdo.category)) ? 1 : 0;
  if (categoriaHit) motivos.push("categoría relacionada");

  const ahora = Date.parse(recuerdo.valid_until || "");
  const vigente = !Number.isFinite(ahora) || ahora > ahoraMs;
  const vigencia = vigente ? 1 : 0;
  if (!vigente) motivos.push("fuera de vigencia");

  const creado = Date.parse(recuerdo.created_at || "");
  const dias = Number.isFinite(creado) ? (ahoraMs - creado) / dia : 365;
  const recencia = Math.max(0, 1 - Math.min(dias, 365) / 365);

  const importancia = Math.max(0, Math.min(1, Number(recuerdo.importance ?? 0.5)));
  const proyectoHit = recuerdo.category === "proyecto" && /proyecto|selah|feria/.test(q) ? 1 : 0;
  if (proyectoHit) motivos.push("relacionado con proyecto");

  const puntaje = (
    texto * pesos.texto + tagHit * pesos.tags + categoriaHit * pesos.categoria +
    vigencia * pesos.vigencia + recencia * pesos.recencia +
    importancia * pesos.importancia + proyectoHit * pesos.proyecto
  );
  return { puntaje: Number(puntaje.toFixed(4)), motivos, vigente };
}

export function ordenarPorRelevancia(filas, consulta, opciones = {}) {
  return filas
    .map((recuerdo) => ({ recuerdo, ...puntuarRecuerdo(recuerdo, consulta, opciones) }))
    .filter((x) => x.puntaje > 0.05)
    .sort((a, b) => b.puntaje - a.puntaje || Date.parse(b.recuerdo.updated_at || "") - Date.parse(a.recuerdo.updated_at || ""));
}
