// Diagnóstico de Crisis Intelligence: solo métricas observadas.
export function crearDiagnosticoCrisis() {
  const datos = {
    consultas: 0,
    exitosas: 0,
    fallidas: 0,
    eventosNormalizados: 0,
    eventosDeduplicados: 0,
    informesGenerados: 0,
    simulacionesIniciadas: 0,
    ultimaDuracionMs: null,
    ultimoError: "",
    ultimaFuente: null
  };

  return {
    inicio(fuente = null) { datos.consultas++; datos.ultimaFuente = String(fuente || "").slice(0, 60); return Date.now(); },
    fin(inicioMs, ok, motivo = "") {
      datos.ultimaDuracionMs = Math.max(0, Date.now() - inicioMs);
      datos.ultimoError = String(motivo || "").slice(0, 160);
      if (ok) datos.exitosas++; else datos.fallidas++;
    },
    evento() { datos.eventosNormalizados++; },
    duplicado() { datos.eventosDeduplicados++; },
    informe() { datos.informesGenerados++; },
    simulacion() { datos.simulacionesIniciadas++; },
    instantanea() { return { ...datos }; }
  };
}
