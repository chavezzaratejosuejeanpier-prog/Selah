// Contrato extensible de búsqueda semántica. Sin vectores ficticios.
export const ESTADOS_SEMANTICOS = Object.freeze([
  "NO_DISPONIBLE", "CONFIGURADO", "VERIFICADO", "ERROR"
]);

let proveedor = null;

export function registrarProveedorSemantico(datos) {
  if (!datos || typeof datos.buscar !== "function") {
    proveedor = null;
    return estadoSemantico();
  }
  proveedor = {
    id: String(datos.id || "local"),
    modelo: String(datos.modelo || "desconocido"),
    dimension: Number(datos.dimension) || 0,
    version: String(datos.version || "1"),
    verificado: Boolean(datos.verificado),
    buscar: datos.buscar
  };
  return estadoSemantico();
}

export function estadoSemantico() {
  if (!proveedor) {
    return {
      estado: "NO_DISPONIBLE",
      proveedor: null,
      detalle: "No hay proveedor de embeddings registrado. La recuperación actual es textual.",
      vectorialActivo: false
    };
  }
  return {
    estado: proveedor.verificado ? "VERIFICADO" : "CONFIGURADO",
    proveedor: { id: proveedor.id, modelo: proveedor.modelo, dimension: proveedor.dimension, version: proveedor.version },
    detalle: proveedor.verificado ? "Proveedor verificado" : "Proveedor registrado; sin verificación de búsqueda",
    vectorialActivo: proveedor.verificado
  };
}

export async function buscarSemanticamente(consulta, opciones = {}) {
  const estado = estadoSemantico();
  if (!estado.vectorialActivo) return { disponible: false, resultados: [], motivo: estado.detalle };
  try {
    const resultados = await proveedor.buscar(consulta, opciones);
    return { disponible: true, resultados: Array.isArray(resultados) ? resultados : [], motivo: "" };
  } catch (error) {
    return { disponible: false, resultados: [], motivo: String(error?.message || error).slice(0, 160) };
  }
}
