// Screen Manager: getDisplayMedia solo tras acción del usuario, audio excluido.
export function crearScreenManager({
  mediaDevices = globalThis.navigator?.mediaDevices || null,
  alEstado = () => {}, ahora = Date.now
} = {}) {
  let stream = null;
  let manejadorFin = null;
  let turno = 0; // detener() durante un permiso pendiente invalida esa activación

  function notificar(estado, detalle = "") {
    alEstado({ estado, detalle, hora: new Date(ahora()).toISOString() });
  }

  async function activar({ frameRate = 5 } = {}) {
    if (!mediaDevices?.getDisplayMedia) {
      notificar("NO_DISPONIBLE", "Este navegador no permite compartir pantalla");
      return { ok: false, motivo: "Captura de pantalla no disponible" };
    }
    detener();
    try {
      const miTurno = ++turno;
      const obtenido = await mediaDevices.getDisplayMedia({ video: { frameRate }, audio: false });
      if (miTurno !== turno) {
        obtenido.getTracks().forEach((t) => t.stop());
        return { ok: false, motivo: "Detenida antes de concederse el permiso" };
      }
      stream = obtenido;
      const track = stream.getVideoTracks()[0];
      manejadorFin = () => { notificar("DETENIDA", "El usuario finalizó la compartición"); stream = null; };
      track?.addEventListener?.("ended", manejadorFin, { once: true });
      notificar("COMPARTIENDO", "El navegador muestra el indicador de compartición");
      return { ok: true, stream, ancho: track?.getSettings?.()?.width || null, alto: track?.getSettings?.()?.height || null };
    } catch (error) {
      const motivo = String(error?.name || error?.message || error);
      notificar("CANCELADA", motivo);
      return { ok: false, motivo };
    }
  }

  function detener() {
    turno++;
    if (!stream) return true;
    const actual = stream;
    try { actual.getVideoTracks()[0]?.removeEventListener?.("ended", manejadorFin); } catch {}
    actual.getTracks().forEach((t) => t.stop());
    stream = null;
    manejadorFin = null;
    notificar("DETENIDA");
    return true;
  }

  return {
    activar, detener,
    get stream() { return stream; },
    get activo() { return Boolean(stream); }
  };
}
