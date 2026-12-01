// VAD conservador: solo mide amplitud. No identifica hablantes ni interpreta palabras.
export function calcularRMS(muestra) {
  if (!muestra || !muestra.length) return 0;
  let suma = 0;
  let n = 0;
  for (const valor of muestra) {
    const v = typeof valor === "number" ? valor : (Number(valor) - 128) / 128;
    if (Number.isFinite(v)) { suma += v * v; n++; }
  }
  return n ? Math.min(1, Math.sqrt(suma / n)) : 0;
}

/** Libera stream, AudioContext y frame pendiente. Nunca lanza excepción. */
export function liberarRecursosVAD({ stream = null, ctx = null, frame = null, cancelar = () => {} } = {}) {
  try { cancelar(frame); } catch {}
  try { stream?.getTracks?.().forEach((t) => t.stop()); } catch {}
  try { ctx?.close?.().catch?.(() => {}); } catch {}
  return true;
}

export function crearVAD({
  umbral = 0.035, histeresis = 0.012, ruidoBase = 0.012,
  minActividadMs = 140, silencioMs = 500, gananciaRuido = 2.2
} = {}) {
  let ruido = Math.max(0.002, ruidoBase);
  let activo = false;
  let inicio = 0;
  let ultimaActividad = 0;
  let eventoPendiente = null;

  const umbralActual = () => Math.max(umbral, ruido * gananciaRuido);

  return {
    get activo() { return activo; },
    get umbral() { return umbralActual(); },
    calibrar(muestras = []) {
      const nivel = calcularRMS(muestras);
      if (nivel > 0) ruido = Math.min(0.2, Math.max(0.002, (ruido + nivel) / 2));
      return ruido;
    },
    actualizar(rms, ahoraMs = Date.now()) {
      const nivel = Math.max(0, Math.min(1, Number(rms) || 0));
      const limite = umbralActual();
      if (!activo && nivel > limite + histeresis) {
        activo = true;
        inicio = ahoraMs;
        ultimaActividad = ahoraMs;
        eventoPendiente = "inicio";
      } else if (activo) {
        if (nivel > limite) ultimaActividad = ahoraMs;
        if (ahoraMs - ultimaActividad >= silencioMs && ahoraMs - inicio >= minActividadMs) {
          activo = false;
          eventoPendiente = "fin";
        }
        if (nivel < limite && nivel < ruido * 1.4) ruido = Math.max(0.002, (ruido + nivel) / 2);
      }
      const evento = eventoPendiente;
      eventoPendiente = null;
      return { activo, evento, nivel, umbral: limite };
    },
    reiniciar() { activo = false; inicio = 0; ultimaActividad = 0; eventoPendiente = null; }
  };
}
