// Deduplicación conservadora: exacto por hash y similitud solo como sugerencia.
import crypto from "node:crypto";

export function normalizarContenido(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9ñ\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function hashContenido(texto) {
  return crypto.createHash("sha1").update(normalizarContenido(texto)).digest("hex");
}

function shingles(texto, n = 3) {
  const tokens = normalizarContenido(texto).split(" ").filter(Boolean);
  if (tokens.length < n) return new Set(tokens.length ? [tokens.join(" ")] : []);
  const salida = new Set();
  for (let i = 0; i <= tokens.length - n; i++) salida.add(tokens.slice(i, i + n).join(" "));
  return salida;
}

export function similitudTextual(a, b) {
  const sa = shingles(a);
  const sb = shingles(b);
  if (!sa.size || !sb.size) return 0;
  let inter = 0;
  for (const s of sa) if (sb.has(s)) inter++;
  return inter / Math.max(sa.size, sb.size);
}

/**
 * @returns {{duplicado:boolean, tipo:'EXACTO'|'SIMILAR'|'NO', id:number|null, similitud:number}}
 */
export function encontrarDuplicado(nuevo, existentes, umbral = 0.82) {
  const hash = hashContenido(nuevo);
  for (const fila of existentes) {
    const contenido = fila.contenido || fila.valor || "";
    if (fila.normalized_content && fila.normalized_content === normalizarContenido(nuevo)) {
      return { duplicado: true, tipo: "EXACTO", id: fila.id, similitud: 1 };
    }
    if (fila.hash_contenido && fila.hash_contenido === hash) {
      return { duplicado: true, tipo: "EXACTO", id: fila.id, similitud: 1 };
    }
  }
  let mejor = { similitud: 0, id: null };
  for (const fila of existentes) {
    const s = similitudTextual(nuevo, fila.contenido || fila.valor || "");
    if (s > mejor.similitud) mejor = { similitud: s, id: fila.id };
  }
  if (mejor.similitud >= umbral) return { duplicado: true, tipo: "SIMILAR", id: mejor.id, similitud: mejor.similitud };
  return { duplicado: false, tipo: "NO", id: null, similitud: mejor.similitud };
}
