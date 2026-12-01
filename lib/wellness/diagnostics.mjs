export function crearDiagnosticoWellness() {
  const datos = { consultas: 0, exitosas: 0, fallidas: 0, registros: 0, sesionesRespiracion: 0, ultimaDuracionMs: null, ultimoError: "" };
  return {
    inicio() { datos.consultas++; return Date.now(); },
    fin(inicio, ok, motivo = "") {
      datos.ultimaDuracionMs = Math.max(0, Date.now() - inicio);
      datos.ultimoError = String(motivo || "").slice(0, 160);
      if (ok) datos.exitosas++; else datos.fallidas++;
    },
    registro() { datos.registros++; },
    respiracion() { datos.sesionesRespiracion++; },
    instantanea() { return { ...datos }; }
  };
}
