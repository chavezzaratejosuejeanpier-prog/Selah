// Situation Assessment: resumen con procedencia; sin porcentaje global de peligro.
export function evaluarSituacion({ region = "Piura", weather = null, seismic = null, tsunami = null, hydrology = null, directorio = null, ahoraMs = Date.now } = {}) {
  const observaciones = [];
  if (weather?.ok && weather.observation?.temperatura !== null) {
    observaciones.push({
      dato: `Temperatura ${weather.observation.temperatura} ${weather.observation.unidadTemperatura}`,
      fuente: weather.fuente, fecha: weather.fechaDato || weather.fechaConsulta, tipo: "observación"
    });
  } else observaciones.push({ dato: "Temperatura no disponible", fuente: weather?.fuente || "NO_DISPONIBLE", fecha: null, tipo: "sin dato" });

  if (seismic?.total !== undefined) {
    observaciones.push({
      dato: `${seismic.total} registro(s) sísmico(s) consultado(s)${seismic.maximaMagnitud ? `, magnitud máxima ${seismic.maximaMagnitud}` : ""}`,
      fuente: "USGS", fecha: new Date(ahoraMs()).toISOString(), tipo: "registro"
    });
  } else observaciones.push({ dato: "Registros sísmicos no disponibles", fuente: "NO_DISPONIBLE", fecha: null, tipo: "sin dato" });

  if (tsunami) {
    observaciones.push({
      dato: `Boletines: ${tsunami.estadoOriginal}; ${tsunami.eventos?.length || 0} item(s)`,
      fuente: tsunami.fuente || "NO_DISPONIBLE", fecha: new Date(ahoraMs()).toISOString(), tipo: "boletín original"
    });
    observaciones.push({ dato: tsunami.nota, fuente: "SELAH", fecha: null, tipo: "limitación" });
  }
  if (hydrology) observaciones.push({ dato: hydrology.nota, fuente: "SELAH", fecha: null, tipo: "limitación" });
  if (directorio) observaciones.push({ dato: `Directorio: ${directorio.total} contacto(s), ${directorio.verificados} verificado(s)`, fuente: "SQLite local", fecha: new Date(ahoraMs()).toISOString(), tipo: "directorio" });

  return {
    ok: true, region, generado: new Date(ahoraMs()).toISOString(),
    observaciones,
    limitaciones: [
      "SELAH es un asistente informativo, no una autoridad oficial.",
      "No se calcula un porcentaje global de peligro.",
      "La ausencia de datos no implica ausencia de riesgo.",
      "Sigue siempre las instrucciones de las autoridades competentes."
    ],
    nota: "Gemini, si está disponible, solo organiza esta información previamente obtenida."
  };
}
