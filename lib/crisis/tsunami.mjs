// Tsunami Intelligence: boletines originales; ausencia de datos ≠ ausencia de peligro.
export function organizarTsunami(datos = {}, { ahoraMs = Date.now } = {}) {
  const eventos = (datos.eventos || []).map((e) => ({
    tipoOriginal: e.tipo || null,
    titulo: String(e.titulo || "").slice(0, 200),
    actualizado: e.actualizado || null,
    resumen: String(e.resumen || "").slice(0, 600),
    enlace: e.enlace || null,
    fuente: e.fuente || datos.fuente || null,
    categoriaOriginal: e.categoria || null,
    vigenciaVerificada: Boolean(e.actualizado)
  }));
  const consultado = Boolean(datos.fuente);
  return {
    ok: consultado,
    fuente: datos.fuente || "NO_DISPONIBLE",
    fechaConsulta: new Date(ahoraMs()).toISOString(),
    estadoOriginal: !consultado || datos.alertaActiva === null || datos.alertaActiva === undefined
      ? "DESCONOCIDO"
      : datos.alertaActiva ? "ALERTA_ACTIVA" : "SIN_ALERTA_EN_EL_FEED",
    resumenOriginal: datos.resumen || null,
    eventos,
    errores: (datos.errores || []).map((e) => String(e).slice(0, 160)),
    nota: "Los boletines internacionales pueden no aplicar a Perú. Si la fuente falló, el estado es DESCONOCIDO, no 'seguro'."
  };
}
