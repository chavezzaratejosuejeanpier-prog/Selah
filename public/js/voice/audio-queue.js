// Cola de reproducción pura: sin DOM, sin audio, sin temporizadores.
let contador = 1;

export function crearColaAudio() {
  let elementos = [];

  return {
    encolar({ texto, prioridad = 0, id = null, motivo = "respuesta" } = {}) {
      if (!texto) return null;
      const item = {
        id: id || `audio-${contador++}`,
        texto: String(texto).slice(0, 4000),
        prioridad: Number(prioridad) || 0,
        motivo,
        creado: Date.now()
      };
      elementos.push(item);
      elementos.sort((a, b) => b.prioridad - a.prioridad || a.creado - b.creado);
      return item;
    },
    siguiente() { return elementos.shift() || null; },
    primero() { return elementos[0] || null; },
    get longitud() { return elementos.length; },
    descartar(predicado) {
      const antes = elementos.length;
      elementos = elementos.filter((item) => !predicado(item));
      return antes - elementos.length;
    },
    limpiar() { elementos = []; },
    listar() { return elementos.slice(); }
  };
}
