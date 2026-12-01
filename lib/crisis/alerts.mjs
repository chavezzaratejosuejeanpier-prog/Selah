// Alert Intelligence: clasifica procedencia, nunca crea alertas oficiales propias.
const CLASIFICACIONES = Object.freeze([
  "AVISO_OFICIAL", "ACTUALIZACION_INFORMATIVA", "EVENTO_OBSERVADO", "PRONOSTICO",
  "SUGERENCIA_PREVENTIVA", "INCIDENTE_REGISTRADO", "SIMULACION"
]);

export function clasificarNotificacion({ tipo = "EVENTO_OBSERVADO", oficial = false, simulacion = false } = {}) {
  if (simulacion) return "SIMULACION";
  if (oficial && CLASIFICACIONES.includes(tipo)) return tipo;
  return CLASIFICACIONES.includes(tipo) ? tipo : "EVENTO_OBSERVADO";
}

export function crearAlertEngine({ ahora = Date.now } = {}) {
  const vistas = new Map();
  const milis = (valor) => (typeof valor === "string" ? Date.parse(valor) : Number(valor));
  function prepare({ sourceId = null, tipo = "EVENTO_OBSERVADO", oficial = false, simulacion = false, titulo = "", fechaDato = null, ubicacion = null, vigencia = null, enlace = null, motivo = "" } = {}) {
    const clave = `${sourceId}|${tipo}|${titulo}|${ubicacion || ""}|${fechaDato || ""}|${simulacion ? "SIM" : "REAL"}`;
    const ultima = vistas.get(clave);
    if (ultima && milis(ahora()) - milis(ultima) < 60 * 60_000) return { ok: false, motivo: "Notificación duplicada en la última hora", clave };
    vistas.set(clave, milis(ahora()));
    if (vistas.size > 500) {
      const primera = vistas.keys().next().value;
      vistas.delete(primera);
    }
    return {
      ok: true,
      clasificacion: clasificarNotificacion({ tipo, oficial, simulacion }),
      fuente: sourceId || "NO_DISPONIBLE",
      fecha: new Date(ahora()).toISOString(),
      fechaDato: fechaDato || null,
      ubicacion: ubicacion || null,
      vigencia: vigencia || "NO_VERIFICADA",
      enlaceOficial: enlace || null,
      motivo: String(motivo).slice(0, 300),
      titulo: String(titulo).slice(0, 200),
      nota: "SELAH no emite alertas oficiales."
    };
  }
  return { prepare, clasificaciones: CLASIFICACIONES };
}
