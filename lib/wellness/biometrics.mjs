// Biometría experimental: estados honestos y sin valores inventados.
export const ETIQUETA = "ESTIMACIÓN EXPERIMENTAL — NO ES UN DISPOSITIVO MÉDICO";

export function estadoBiometria({ señal = null, muestras = 0, iluminacion = null, duracionMs = 0, cancelada = false } = {}) {
  if (cancelada) return { estado: "MEDICION_CANCELADA", bpm: null, etiqueta: ETIQUETA };
  const n = Number(muestras) || 0;
  const luz = iluminacion === null ? null : Number(iluminacion);
  if (n < 30 || duracionMs < 3000 || (luz !== null && luz < 0.12)) {
    return { estado: "SEÑAL_INSUFICIENTE", bpm: null, muestras: n, etiqueta: ETIQUETA, motivo: "No hay señal suficiente para estimar" };
  }
  if (!señal || !Number.isFinite(Number(señal.bpm))) {
    return { estado: "EN_MEDICION", bpm: null, muestras: n, etiqueta: ETIQUETA };
  }
  return {
    estado: "ESTIMACION_DISPONIBLE",
    bpm: Math.round(Number(señal.bpm)),
    muestras: n,
    etiqueta: ETIQUETA,
    nota: "Estimación por variaciones del color de la piel; no es precisa clínicamente."
  };
}
