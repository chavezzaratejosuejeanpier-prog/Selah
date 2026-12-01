// Sesiones visuales temporales: metadatos, nunca la imagen por defecto.
export function crearGestorSesionesVisuales({
  crearId = () => `vis-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`,
  ahora = Date.now, ttlMs = 5 * 60_000, limite = 8
} = {}) {
  const sesiones = new Map();

  function limpiar() {
    const t = ahora();
    let eliminadas = 0;
    for (const [id, sesion] of sesiones) {
      if (sesion.expira <= t) { sesiones.delete(id); eliminadas++; }
    }
    while (sesiones.size > limite) { sesiones.delete(sesiones.keys().next().value); eliminadas++; }
    return eliminadas;
  }

  function crear({ userId, tipo, ancho = null, alto = null, bytes = null, modo = "general" } = {}) {
    limpiar();
    const t = ahora();
    const id = crearId();
    const sesion = {
      id, userId: String(userId), tipo, modo, creada: new Date(t).toISOString(),
      expira: t + ttlMs, ancho, alto, bytes,
      preguntas: [], resultados: [], estado: "ACTIVA", imagenConservada: false
    };
    sesiones.set(id, sesion);
    return sesion;
  }

  function obtener(id, userId) {
    limpiar();
    const sesion = sesiones.get(String(id || ""));
    if (!sesion || sesion.userId !== String(userId)) return null;
    return sesion;
  }

  function agregarPregunta(id, userId, pregunta) {
    const sesion = obtener(id, userId);
    if (!sesion) return null;
    sesion.preguntas.push(String(pregunta || "").slice(0, 200));
    return sesion;
  }

  function agregarResultado(id, userId, resultado) {
    const sesion = obtener(id, userId);
    if (!sesion) return null;
    sesion.resultados.push({
      texto: String(resultado?.texto || "").slice(0, 2000),
      proveedor: resultado?.proveedor || "desconocido",
      verificado: Boolean(resultado?.verificado),
      hora: new Date(ahora()).toISOString()
    });
    return sesion;
  }

  function finalizar(id, userId) {
    const sesion = obtener(id, userId);
    if (!sesion) return false;
    sesion.estado = "FINALIZADA";
    sesiones.delete(id);
    return true;
  }

  function cerrarUsuario(userId) {
    let n = 0;
    for (const [id, sesion] of sesiones) {
      if (sesion.userId === String(userId)) { sesiones.delete(id); n++; }
    }
    return n;
  }

  return {
    crear, obtener, agregarPregunta, agregarResultado, finalizar, cerrarUsuario, limpiar,
    listar: (userId) => [...sesiones.values()].filter((s) => s.userId === String(userId)),
    get total() { return sesiones.size; }
  };
}
