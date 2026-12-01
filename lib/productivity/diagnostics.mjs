// Diagnóstico de Smart Productivity: solo métricas observadas.
export function crearDiagnosticoProductividad() {
  const datos = {
    operaciones: 0,
    exitosas: 0,
    fallidas: 0,
    documentosGenerados: 0,
    ultimaDuracionMs: null,
    ultimoError: "",
    consultasDb: 0
  };

  return {
    inicio() { datos.operaciones++; return Date.now(); },
    fin(inicioMs, ok, motivo = "") {
      datos.ultimaDuracionMs = Math.max(0, Date.now() - inicioMs);
      datos.ultimoError = String(motivo || "").slice(0, 160);
      if (ok) datos.exitosas++; else datos.fallidas++;
    },
    documento() { datos.documentosGenerados++; },
    consulta() { datos.consultasDb++; },
    instantanea() { return { ...datos }; }
  };
}
