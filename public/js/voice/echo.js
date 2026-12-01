// Supresión de autoescucha: compara el texto transcrito con lo que SELAH acaba de decir.
import { normalizarTexto } from "./wake-word.js";

export function crearSupresorEco() {
  let ultimo = "";
  let hasta = 0;

  return {
    registrar(texto, ahoraMs = Date.now(), margenMs = 1500) {
      ultimo = normalizarTexto(texto);
      hasta = ahoraMs + Math.max(400, margenMs + ultimo.length * 8);
    },
    esEco(texto, ahoraMs = Date.now()) {
      if (!ultimo || ahoraMs > hasta) return false;
      const candidato = normalizarTexto(texto);
      if (candidato.length < 8) return false;
      return ultimo.includes(candidato) || candidato.includes(ultimo.slice(0, Math.min(40, ultimo.length)));
    },
    reiniciar() { ultimo = ""; hasta = 0; }
  };
}
