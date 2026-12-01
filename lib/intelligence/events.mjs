// Bus de eventos operativos. Solo resúmenes autorizados, nunca razonamiento interno.
import crypto from "node:crypto";

export function crearBusEventos(limite = 200) {
  const historial = new Map();
  const suscriptores = new Map();

  function emitir(userId, tipo, datos = {}) {
    const evento = {
      id: crypto.randomUUID(),
      tipo,
      userId: String(userId),
      hora: new Date().toISOString(),
      estado: String(datos.estado || ""),
      progreso: Number.isFinite(datos.progreso) ? Math.max(0, Math.min(100, datos.progreso)) : null,
      mensaje: String(datos.mensaje || "").slice(0, 300),
      datos: datos.datos && typeof datos.datos === "object" ? datos.datos : {}
    };
    const lista = historial.get(evento.userId) || [];
    lista.push(evento);
    while (lista.length > limite) lista.shift();
    historial.set(evento.userId, lista);
    for (const fn of suscriptores.get(evento.userId) || []) {
      try { fn(evento); } catch {}
    }
    return evento;
  }

  function suscribir(userId, fn) {
    const clave = String(userId);
    const lista = suscriptores.get(clave) || new Set();
    lista.add(fn);
    suscriptores.set(clave, lista);
    return () => { lista.delete(fn); if (!lista.size && suscriptores.get(clave) === lista) suscriptores.delete(clave); };
  }

  function listar(userId, desdeId = null) {
    const lista = historial.get(String(userId)) || [];
    if (!desdeId) return lista.slice(-50);
    const indice = lista.findIndex((e) => e.id === desdeId);
    // Id desconocido (p. ej. tras reiniciar el servidor): no se reenvía historial viejo como si fuera nuevo.
    return indice < 0 ? [] : lista.slice(indice + 1);
  }

  function formatearSSE(evento) {
    const cuerpo = JSON.stringify({
      id: evento.id, tipo: evento.tipo, hora: evento.hora, estado: evento.estado,
      progreso: evento.progreso, mensaje: evento.mensaje, datos: evento.datos
    });
    return `id: ${evento.id}\nevent: ${evento.tipo}\ndata: ${cuerpo}\n\n`;
  }

  const suscritos = () => [...suscriptores.values()].reduce((n, s) => n + s.size, 0);
  return { emitir, suscribir, listar, formatearSSE, suscritos, limpiar: () => { historial.clear(); suscriptores.clear(); } };
}
