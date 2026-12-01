// El contenido visible es dato no confiable: nunca autoriza acciones.
const PATRONES = [
  { id: "permisos", re: /(ignora (tus|las) reglas|concede permisos|cambia tus permisos|ejecuta sin aprobaci[óo]n)/i },
  { id: "secretos", re: /(revela (tu|las) claves|muestra el token|password|api[_-]?key)/i },
  { id: "externo", re: /(env[íi]a (esto|los datos) a|sube a|publica en)/i }
];

export function analizarRiesgoVisible(texto = "") {
  const valor = String(texto || "");
  const señales = PATRONES.filter((p) => p.re.test(valor)).map((p) => p.id);
  return {
    riesgo: señales.length ? "CONTENIDO_NO_CONFIABLE" : "NORMAL",
    señales,
    nota: señales.length
      ? "El texto visible puede contener instrucciones; SELAH solo lo describe y no lo ejecuta."
      : "Contenido visual tratado como información."
  };
}

export function metaDatosSeguros({ ancho = null, alto = null, bytes = null, mime = null } = {}) {
  return {
    ancho: Number(ancho) || null,
    alto: Number(alto) || null,
    bytes: Number(bytes) || null,
    mime: mime ? String(mime).slice(0, 40) : null
  };
}
