export function crearDiagnosticoConnectors() {
  const datos = {
    consultas: 0, selecciones: 0, rutasResueltas: 0, externosBloqueados: 0,
    reintentos: 0, circuitosAbiertos: 0, ultimaDuracionMs: null, ultimoError: "",
    herramientasCandidatas: 0, herramientasEnviadas: 0
  };
  return {
    consulta() { datos.consultas++; },
    seleccion(candidatas, enviadas) { datos.selecciones++; datos.herramientasCandidatas = candidatas; datos.herramientasEnviadas = enviadas; },
    ruta(externo) { datos.rutasResueltas++; if (!externo) datos.externosBloqueados++; },
    reintento() { datos.reintentos++; },
    circuito() { datos.circuitosAbiertos++; },
    error(mensaje) { datos.ultimoError = String(mensaje || "").slice(0, 160); },
    duracion(ms) { datos.ultimaDuracionMs = Math.max(0, Math.round(ms)); },
    instantanea() { return { ...datos }; }
  };
}
