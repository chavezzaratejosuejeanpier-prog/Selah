// Diagnóstico sanitizado del motor de voz. Sin credenciales ni transcripciones completas.
export function crearDiagnosticoVoz() {
  const datos = {
    reconocimientoActivo: false,
    reproduccionActiva: false,
    longitudCola: 0,
    interrupciones: 0,
    ultimaTranscripcion: "",
    ultimoError: "",
    actualizado: null,
    latenciaMs: null,
    proveedor: "navegador",
    estadoConversacional: "REPOSO",
    planActivo: null
  };

  return {
    registrar(cambios = {}) {
      for (const [clave, valor] of Object.entries(cambios)) {
        if (Object.hasOwn(datos, clave)) datos[clave] = valor;
      }
      datos.actualizado = new Date().toISOString();
    },
    transcripcion(texto) {
      datos.ultimaTranscripcion = String(texto || "").slice(0, 60);
      datos.actualizado = new Date().toISOString();
    },
    error(mensaje) {
      datos.ultimoError = String(mensaje || "").slice(0, 160).replace(/(api[_-]?key|token|secret)\s*[:=]\s*\S+/gi, "$1: [REDACTADO]");
      datos.actualizado = new Date().toISOString();
    },
    interrumpir() {
      datos.interrupciones++;
      datos.reproduccionActiva = false;
    },
    instantanea() { return { ...datos }; },
    limpiar() {
      datos.ultimaTranscripcion = "";
      datos.ultimoError = "";
    }
  };
}
