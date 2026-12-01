// Camera Manager: activación voluntaria, dispositivo, pausa y liberación.
export function crearCameraManager({
  mediaDevices = globalThis.navigator?.mediaDevices || null,
  alEstado = () => {}, ahora = Date.now
} = {}) {
  let stream = null;
  let dispositivoId = null;
  let enPausa = false;
  let manejadorFin = null;
  let turno = 0; // detener() durante un permiso pendiente invalida esa activación

  function notificar(estado, detalle = "") {
    alEstado({ estado, detalle, hora: new Date(ahora()).toISOString() });
  }

  async function listarDispositivos() {
    if (!mediaDevices?.enumerateDevices) return [];
    try {
      const todos = await mediaDevices.enumerateDevices();
      return todos.filter((d) => d.kind === "videoinput").map((d) => ({
        deviceId: d.deviceId, label: d.label || "Cámara sin nombre"
      }));
    } catch { return []; }
  }

  async function activar({ deviceId = null, facingMode = "user", ancho = 900, alto = 675 } = {}) {
    if (!mediaDevices?.getUserMedia) {
      notificar("NO_DISPONIBLE", "Este navegador no ofrece getUserMedia");
      return { ok: false, motivo: "Cámara no disponible en este navegador" };
    }
    detener();
    dispositivoId = deviceId;
    const restricciones = deviceId
      ? { deviceId: { exact: deviceId }, audio: false }
      : { facingMode, width: { ideal: ancho }, height: { ideal: alto }, audio: false };
    try {
      const miTurno = ++turno;
      const obtenido = await mediaDevices.getUserMedia(restricciones);
      if (miTurno !== turno) {
        obtenido.getTracks().forEach((t) => t.stop());
        return { ok: false, motivo: "Detenida antes de concederse el permiso" };
      }
      stream = obtenido;
      enPausa = false;
      const track = stream.getVideoTracks()[0];
      manejadorFin = () => { notificar("DESCONECTADA", "El dispositivo dejó de estar disponible"); stream = null; };
      track?.addEventListener?.("ended", manejadorFin, { once: true });
      notificar("ACTIVA", `Cámara ${deviceId ? "seleccionada" : "frontal/posterior"} activa`);
      return { ok: true, stream, ancho: track?.getSettings?.()?.width || null, alto: track?.getSettings?.()?.height || null };
    } catch (error) {
      const motivo = String(error?.name || error?.message || error);
      notificar("DENEGADA", motivo);
      return { ok: false, motivo };
    }
  }

  function pausa() {
    if (!stream) return false;
    stream.getVideoTracks().forEach((t) => { t.enabled = false; });
    enPausa = true;
    notificar("EN_PAUSA");
    return true;
  }

  function reanudar() {
    if (!stream) return false;
    stream.getVideoTracks().forEach((t) => { t.enabled = true; });
    enPausa = false;
    notificar("ACTIVA");
    return true;
  }

  function detener() {
    turno++;
    if (!stream) return true;
    const actual = stream;
    try {
      actual.getVideoTracks()[0]?.removeEventListener?.("ended", manejadorFin);
    } catch {}
    actual.getTracks().forEach((t) => t.stop());
    stream = null;
    enPausa = false;
    manejadorFin = null;
    notificar("APAGADA");
    return true;
  }

  return {
    activar, listarDispositivos, pausa, reanudar, detener,
    get stream() { return stream; },
    get activo() { return Boolean(stream); },
    get enPausa() { return enPausa; },
    get dispositivoId() { return dispositivoId; }
  };
}
