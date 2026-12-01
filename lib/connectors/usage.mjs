// Control de cuotas local; sin inventar tokens ni costes del proveedor.
export function crearUsage({ ahora = Date.now } = {}) {
  const contadores = new Map();
  function registrar(proveedor, { tokens = null, ok = true } = {}) {
    const actual = contadores.get(proveedor) || { solicitudes: 0, exitosas: 0, fallidas: 0, tokensInformados: 0, ultima: null };
    actual.solicitudes++;
    if (ok) actual.exitosas++; else actual.fallidas++;
    if (Number.isFinite(tokens)) actual.tokensInformados += Number(tokens);
    actual.ultima = new Date(ahora()).toISOString();
    contadores.set(proveedor, actual);
    return actual;
  }
  function estado(proveedor) {
    const datos = contadores.get(proveedor) || { solicitudes: 0, exitosas: 0, fallidas: 0, tokensInformados: 0, ultima: null };
    return {
      proveedor, ...datos,
      cuotaRestante: "DESCONOCIDA", coste: "DESCONOCIDO",
      nota: "Solo se muestran valores informados por el proveedor o medidos localmente."
    };
  }
  function todos() { return [...contadores.keys()].map((p) => estado(p)); }
  return { registrar, estado, todos };
}
