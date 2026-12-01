// Process Manager: solo lectura; terminación deshabilitada por defecto.
const CRITICOS = new Set(["system", "system idle process", "svchost", "wininit", "services", "lsass", "csrss", "smss", "winlogon", "explorer"]);

export function crearProcessManager({ listar = null } = {}) {
  async function listado() {
    if (!listar) return { fuente: null, tipo: "NO_DISPONIBLE", procesos: [], motivo: "Sin adaptador de procesos" };
    const datos = await listar();
    const procesos = (datos.procesos || []).map((p) => ({
      nombre: String(p.nombre || "").slice(0, 80),
      pid: Number(p.pid) || null,
      memoriaBytes: Number(p.memoriaBytes) || null
    }));
    return { ...datos, procesos };
  }

  async function top(n = 5, orden = "memoria") {
    const datos = await listado();
    if (!datos.procesos?.length) return datos;
    const clave = orden === "cpu" ? null : "memoriaBytes";
    const lista = clave
      ? [...datos.procesos].sort((a, b) => (b[clave] || 0) - (a[clave] || 0)).slice(0, Math.max(1, Math.min(20, Number(n) || 5)))
      : datos.procesos.slice(0, Math.max(1, Math.min(20, Number(n) || 5)));
    return { ...datos, procesos: lista };
  }

  function esCritico(nombre) {
    return CRITICOS.has(String(nombre || "").toLowerCase());
  }

  function finalizar() {
    return { ok: false, tipo: "NO_DISPONIBLE", motivo: "La finalización de procesos está deshabilitada en esta fase" };
  }

  return { listado, top, esCritico, finalizar, criticos: [...CRITICOS] };
}
