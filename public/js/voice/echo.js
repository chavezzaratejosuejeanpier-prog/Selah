// Supresión de autoescucha: compara el texto transcrito con lo que SELAH está diciendo o acaba de decir.
// La ventana dura mientras SELAH habla y un margen tras terminar (la cola del audio aún llega al micrófono);
// antes caducaba a los ~3 s de EMPEZAR a hablar y una respuesta larga terminaba transcrita como orden.
import { normalizarTexto } from "./wake-word.js";

const MARGEN_MS = 1500;

export function crearSupresorEco() {
  let ultimo = "";
  let palabras = new Set();
  let hablando = false;
  let hasta = 0;

  const enVentana = (ahoraMs = Date.now()) => Boolean(ultimo) && (hablando || ahoraMs <= hasta);

  return {
    registrar(texto, ahoraMs = Date.now(), margenMs = MARGEN_MS) {
      ultimo = normalizarTexto(texto);
      palabras = new Set(ultimo.split(" ").filter((p) => p.length >= 3));
      hablando = true;
      hasta = ahoraMs + Math.max(400, margenMs + ultimo.length * 8);
    },
    /** La síntesis terminó (o falló): queda solo el margen para la cola del audio. */
    finalizar(ahoraMs = Date.now(), margenMs = MARGEN_MS) {
      hablando = false;
      hasta = ahoraMs + margenMs;
    },
    enVentana,
    esEco(texto, ahoraMs = Date.now()) {
      if (!enVentana(ahoraMs)) return false;
      const candidato = normalizarTexto(texto);
      if (candidato.length < 8) return false;
      if (ultimo.includes(candidato) || candidato.includes(ultimo.slice(0, Math.min(40, ultimo.length)))) return true;
      // El reconocedor no repite la síntesis al pie de la letra («Selah» → «cela»): basta con que la mayoría
      // de sus palabras sean de lo que SELAH dijo.
      const propias = candidato.split(" ").filter((p) => p.length >= 3);
      if (propias.length < 2) return false;
      return propias.filter((p) => palabras.has(p)).length / propias.length >= 0.6;
    },
    reiniciar() { ultimo = ""; palabras = new Set(); hablando = false; hasta = 0; }
  };
}
