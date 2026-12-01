// ==========================================================
// lib/repaso.mjs · Repaso espaciado (SM-2 simplificado)
// Funciones puras: dada una tarjeta y una calificación, calcula
// cuándo volver a verla. Sin relojes ni base de datos ocultos.
// ==========================================================

const DIA = 24 * 60 * 60 * 1000;

export function calcularSiguiente({
  calidad,
  fase = 0,
  intervalo = 1,
  facilidad = 2.5,
  repeticiones = 0,
  ahoraMs = Date.now()
} = {}) {
  const cal = Math.max(0, Math.min(5, Number(calidad) || 0));
  let nuevaFase = fase;
  let nuevoIntervalo = intervalo;
  let nuevasRepeticiones = repeticiones;

  if (cal < 3) {
    nuevasRepeticiones = 0;
    nuevoIntervalo = 1;
    nuevaFase = 0;
  } else {
    nuevasRepeticiones = repeticiones + 1;
    if (nuevasRepeticiones === 1) nuevoIntervalo = 1;
    else if (nuevasRepeticiones === 2) nuevoIntervalo = 6;
    else nuevoIntervalo = Math.max(1, Math.round(intervalo * facilidad));
    nuevaFase = fase + 1;
  }

  const delta = (5 - cal) * (0.08 + (5 - cal) * 0.02);
  const nuevaFacilidad = Math.max(
    1.3,
    Number((Number(facilidad) + 0.1 - delta).toFixed(2))
  );

  return {
    fase: nuevaFase,
    intervalo: nuevoIntervalo,
    facilidad: nuevaFacilidad,
    repeticiones: nuevasRepeticiones,
    proxima: new Date(ahoraMs + nuevoIntervalo * DIA).toISOString()
  };
}

export function tarjetasPendientes(filas = [], ahoraMs = Date.now()) {
  return (filas || []).filter((fila) => {
    if (!fila.proxima) return true;
    const fecha = Date.parse(fila.proxima);
    return !Number.isFinite(fecha) || fecha <= ahoraMs;
  });
}

export function esDominada(fila) {
  return (fila?.fase ?? 0) >= 3;
}
