// Normalización y detección de la palabra de activación.
export function normalizarTexto(texto) {
  return String(texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9ñ\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapar(texto) {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function crearDetectorActivacion({ palabraClave = "selah", manosLibres = false, esperaMs = 1200 } = {}) {
  let ultimaActivacion = 0;
  let activado = false;

  return {
    get activado() { return activado; },
    configurar({ palabraClave: nueva, manosLibres: manos, esperaMs: espera } = {}) {
      if (nueva !== undefined) palabraClave = String(nueva || "selah").toLowerCase();
      if (manos !== undefined) manosLibres = Boolean(manos);
      if (espera !== undefined) esperaMs = Math.max(200, Number(espera) || 1200);
    },
    procesar(texto, ahoraMs = Date.now()) {
      const original = String(texto || "");
      const norm = normalizarTexto(original);
      const palabra = normalizarTexto(palabraClave);
      if (!palabra) return { activacion: false, comando: original, tipo: "directo" };
      const coincide = new RegExp(`(^|\\s)${escapar(palabra)}(?=\\s|$)`).test(norm);
      if (!manosLibres) {
        return { activacion: coincide, comando: original, tipo: coincide ? "activacion" : "directo" };
      }
      if (!coincide) return { activacion: false, comando: "", tipo: "ignorado" };
      if (ultimaActivacion && ahoraMs - ultimaActivacion < esperaMs) return { activacion: false, comando: "", tipo: "repetido" };
      ultimaActivacion = ahoraMs;
      activado = true;
      const indice = norm.indexOf(palabra);
      const resto = (original.slice(0, indice) + original.slice(indice + palabra.length))
        .replace(/^[\s,.!?¿¡:;-]+/, "").trim();
      return { activacion: true, comando: resto, soloActivacion: !resto, tipo: "activacion" };
    },
    desactivar() { activado = false; ultimaActivacion = 0; }
  };
}
