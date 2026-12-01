// Administrador de turnos sobre la máquina de estados existente (9 estados).
export const TURNO = Object.freeze([
  "REPOSO", "ACTIVACION", "ESCUCHA", "TRANSCRIPCION", "INTERPRETACION",
  "PROCESAMIENTO", "EJECUCION", "NARRACION", "ESPERA_APROBACION", "FINALIZADO"
]);

export function crearTurnManager(maquina, { alCambiar = () => {} } = {}) {
  let turno = 0;
  let fase = "REPOSO";
  let planActivo = null;
  let ultimaTranscripcion = "";

  function cambiar(faseNueva, estado, datos = {}) {
    const anterior = fase;
    fase = faseNueva;
    if (estado && maquina && maquina.estado !== estado) maquina.cambiar(estado);
    alCambiar({ fase, faseAnterior: anterior, estado: maquina?.estado || null, turno, planActivo, ...datos });
    return true;
  }

  return {
    get fase() { return fase; },
    get turno() { return turno; },
    get planActivo() { return planActivo; },
    get ultimaTranscripcion() { return ultimaTranscripcion; },
    get estado() { return maquina?.estado || null; },
    iniciar() {
      turno++;
      return cambiar("ACTIVACION", "LISTENING");
    },
    escuchar() { return cambiar("ESCUCHA", "LISTENING"); },
    transcribir(texto) {
      ultimaTranscripcion = String(texto || "").slice(0, 200);
      return cambiar("TRANSCRIPCION", "PROCESSING");
    },
    interpretar() { return cambiar("INTERPRETACION", "PROCESSING"); },
    procesar() { return cambiar("PROCESAMIENTO", "PROCESSING"); },
    ejecutar(planId = null) {
      if (planId) planActivo = planId;
      return cambiar("EJECUCION", "EXECUTING", { planId });
    },
    esperarAprobacion(planId = null) {
      if (planId) planActivo = planId;
      return cambiar("ESPERA_APROBACION", "AWAITING_APPROVAL", { planId });
    },
    narrar() { return cambiar("NARRACION", "SPEAKING"); },
    completar() {
      const resultado = cambiar("FINALIZADO", "SUCCESS");
      planActivo = null;
      return resultado;
    },
    fallar() { return cambiar("FINALIZADO", "ERROR"); },
    cancelar() {
      const resultado = cambiar("FINALIZADO", "IDLE", { efectos: "Los pasos pendientes no se ejecutaron" });
      planActivo = null;
      return resultado;
    },
    offline() { return cambiar("FINALIZADO", "OFFLINE"); },
    reposo() {
      planActivo = null;
      return cambiar("REPOSO", "IDLE");
    }
  };
}
