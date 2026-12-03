// Máquina de estados global de SELAH. Módulo puro: se prueba en Node y se
// usa en el navegador sin depender de DOM para importarlo.

export const ESTADOS = Object.freeze([
  "IDLE", "LISTENING", "PROCESSING", "SPEAKING", "AWAITING_APPROVAL",
  "EXECUTING", "SUCCESS", "ERROR", "OFFLINE"
]);

const TRANSICIONES = Object.freeze({
  IDLE: ["LISTENING", "PROCESSING", "SPEAKING", "AWAITING_APPROVAL", "EXECUTING", "ERROR", "OFFLINE"],
  LISTENING: ["IDLE", "PROCESSING", "SPEAKING", "ERROR", "OFFLINE"],
  PROCESSING: ["IDLE", "SPEAKING", "AWAITING_APPROVAL", "EXECUTING", "SUCCESS", "ERROR", "OFFLINE"],
  SPEAKING: ["IDLE", "LISTENING", "PROCESSING", "AWAITING_APPROVAL", "EXECUTING", "SUCCESS", "ERROR", "OFFLINE"],
  AWAITING_APPROVAL: ["IDLE", "EXECUTING", "SUCCESS", "ERROR"],
  EXECUTING: ["IDLE", "SUCCESS", "ERROR", "OFFLINE"],
  SUCCESS: ["IDLE", "SPEAKING", "ERROR"],
  ERROR: ["IDLE", "PROCESSING", "OFFLINE"],
  OFFLINE: ["IDLE", "PROCESSING", "ERROR"]
});

export function puedeTransicion(desde, hacia) {
  if (!ESTADOS.includes(hacia)) return false;
  return desde === hacia || Boolean(TRANSICIONES[desde]?.includes(hacia));
}

export function crearMaquina(inicial = "IDLE", alCambiar = null) {
  if (!ESTADOS.includes(inicial)) throw new Error("Estado inicial no válido");
  let actual = inicial;
  return {
    get estado() { return actual; },
    cambiar(hacia) {
      if (!puedeTransicion(actual, hacia)) return false;
      const anterior = actual;
      actual = hacia;
      if (typeof document !== "undefined") document.body.dataset.estado = hacia.toLowerCase();
      if (typeof alCambiar === "function") alCambiar({ anterior, actual: hacia });
      return true;
    },
    reiniciar() { return this.cambiar("IDLE"); }
  };
}
