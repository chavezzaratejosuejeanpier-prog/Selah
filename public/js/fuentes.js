// ==========================================================
// js/fuentes.js · Badges de procedencia
// Los textos vienen de /api/fuentes (una sola definición en el
// servidor). Si la API falla, no se inventa nada: no hay badge.
// ==========================================================
import { esc, icono, api, estado } from "./core.js";

const ETIQUETAS = { real: "REAL", estimado: "ESTIMADO", simulado: "SIMULADO" };
const ICONOS = { real: "globo", estimado: "spark", simulado: "alerta" };   // procedencia, no éxito: sin «check»

export async function cargarFuentes() {
  try {
    const datos = await api("/api/fuentes");
    estado.fuentes = Object.fromEntries((datos.fuentes || []).map((f) => [f.id, f]));
    estado.resumenFuentes = datos.resumen || null;
  } catch {
    estado.fuentes = {};
  }
}

export function badgeFuente(id) {
  const fuente = estado.fuentes?.[id];
  if (!fuente) return "";
  const etiqueta = ETIQUETAS[fuente.tipo] || fuente.tipo.toUpperCase();
  const ico = ICONOS[fuente.tipo] || "spark";
  return `<span class="badge-fuente badge-fuente--${esc(fuente.tipo)}" title="${esc(fuente.detalle)}">${icono(ico, 12)} ${esc(fuente.nombre)} · ${esc(etiqueta)}</span>`;
}
