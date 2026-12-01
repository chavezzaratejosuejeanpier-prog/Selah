// Normalización de resultados. Nunca genera recuadros ni porcentajes no entregados.
export function normalizarAnalisis({ texto = "", proveedor = "gemini", modelo = null, riesgo = { señales: [] } } = {}) {
  const limpio = String(texto || "").trim();
  if (!limpio) return { ok: false, motivo: "Sin texto verificable" };
  const incierto = /(parece|posiblemente|no puedo|no es claro|ilegible|no estoy seguro)/i.test(limpio);
  const objetos = extraerObjetosValidados(limpio);
  return {
    ok: true,
    texto: limpio.slice(0, 4000),
    proveedor,
    modelo,
    incertidumbre: incierto ? "parcial" : "no-declarada",
    objetos,
    advertencias: riesgo?.señales?.length ? ["El contenido visible contiene posibles instrucciones; no se ejecutaron"] : [],
    verificado: Boolean(limpio && proveedor)
  };
}

/** Solo acepta objetos con coordenadas numéricas 0..1; nunca inventa bounding boxes. */
export function extraerObjetosValidados(texto) {
  const bruto = String(texto || "");
  const inicio = bruto.indexOf('"objetos"');
  if (inicio < 0) return [];
  const apertura = bruto.indexOf("[", inicio);
  const cierre = bruto.lastIndexOf("]");
  if (apertura < 0 || cierre <= apertura) return [];
  try {
    const lista = JSON.parse(bruto.slice(apertura, cierre + 1));
    if (!Array.isArray(lista)) return [];
    return lista
      .filter((o) => o && typeof o.etiqueta === "string")
      .map((o) => ({
        etiqueta: o.etiqueta.slice(0, 60),
        caja: Array.isArray(o.caja) && o.caja.length === 4 && o.caja.every((n) => Number.isFinite(n) && n >= 0 && n <= 1)
          ? o.caja : null
      }))
      .slice(0, 20);
  } catch { return []; }
}
