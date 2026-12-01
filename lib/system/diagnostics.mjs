// Diagnóstico del System Control: solo tiempos y estados reales.
export function crearDiagnosticoSistema() {
  const datos = {
    consultas: 0,
    exitosas: 0,
    fallidas: 0,
    ultimaDuracionMs: null,
    ultimaOperacion: null,
    ultimoError: "",
    procesosHijos: 0
  };

  return {
    inicio(operacion) {
      datos.consultas++;
      datos.ultimaOperacion = String(operacion || "").slice(0, 80);
      return Date.now();
    },
    fin(inicioMs, ok, motivo = "") {
      datos.ultimaDuracionMs = Math.max(0, Date.now() - inicioMs);
      datos.ultimoError = String(motivo || "").slice(0, 160);
      if (ok) datos.exitosas++; else datos.fallidas++;
    },
    hijo() { datos.procesosHijos++; },
    instantanea() { return { ...datos }; }
  };
}
