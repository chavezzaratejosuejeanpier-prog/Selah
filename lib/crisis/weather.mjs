// Weather Intelligence: observación ≠ pronóstico; sin alertas propias.
export function organizarClima(datos = {}, { fuenteId = "open-meteo", ahoraMs = Date.now } = {}) {
  const actual = datos.actual || {};
  return {
    ok: Boolean(datos.fuente),
    fuente: datos.fuente || "NO_DISPONIBLE",
    source_id: fuenteId,
    fechaConsulta: new Date(ahoraMs()).toISOString(),
    fechaDato: datos.actualizado || null,
    observation: {
      tipo: "OBSERVACION",
      temperatura: actual.temperature_2m ?? null,
      unidadTemperatura: datos.unidadTemperatura || "°C",
      humedad: actual.relative_humidity_2m ?? null,
      precipitacion: actual.precipitation ?? null,
      viento: actual.wind_speed_10m ?? null
    },
    forecast: {
      tipo: "PRONOSTICO",
      horizonte: datos.porDia?.time?.length ? `${datos.porDia.time[0]} a ${datos.porDia.time.at(-1)}` : "no disponible",
      probabilidadLluvia: datos.porDia?.precipitation_probability_max?.[0] ?? null,
      nota: "La probabilidad de lluvia NO es probabilidad de inundación."
    },
    limitaciones: ["No sustituye avisos oficiales", "El pronóstico puede cambiar", "Sin alertas emitidas por SELAH"]
  };
}
