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

// Palabras vacías: «que», «para», «como»… coincidían con casi todo y daban relevancia falsa.
const VACIAS = new Set("que para como con por los las del una uno unos unas este esta esto eso ese esa mis tus sus pero mas muy hay tengo tiene son sobre cual cuando donde quien algo todo".split(" "));
const terminosDe = (texto) => [...new Set(normalizarContenido(texto).split(" ").filter((p) => p.length >= 3 && !VACIAS.has(p)))];
// Raíz por prefijo (5 letras): «canciones» encuentra «canción», «estudiar» encuentra «estudio». No es semántica.
const coincide = (termino, palabras) => palabras.some((w) => w === termino || (termino.length >= 5 && w.length >= 5 && w.slice(0, 5) === termino.slice(0, 5)));

/**
 * `relacionados`: palabras de los últimos turnos de la conversación (relación contextual); cuentan la mitad que
 * la petición actual y solo cuando esta no basta por sí sola.
 */
export function puntuarRecuerdo(recuerdo, consulta, { ahoraMs = Date.now(), pesos = PESOS, relacionados = "" } = {}) {
  const motivos = [];
  const palabras = terminosDe(recuerdo.contenido || recuerdo.valor || "");
  const q = normalizarContenido(consulta);
  const terminos = terminosDe(consulta);
  const coincidencias = terminos.filter((t) => coincide(t, palabras)).length;
  let texto = terminos.length ? Math.min(1, coincidencias / terminos.length) : 0;
  if (texto > 0) motivos.push(`${coincidencias} término(s) coincidente(s)`);
  if (!texto && relacionados) {
    const previos = terminosDe(relacionados).filter((t) => !terminos.includes(t));
    const enlazados = previos.filter((t) => coincide(t, palabras)).length;
    if (enlazados) { texto = Math.min(0.5, enlazados / Math.max(2, previos.length)); motivos.push("relacionado con la conversación reciente"); }
  }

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
