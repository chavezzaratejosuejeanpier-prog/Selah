// Reconocimiento con identificador de sesión: resultados obsoletos se descartan.
export function crearReconocedor({
  Recognition = null, lang = "es-PE", continuo = false,
  alResultado = () => {}, alParcial = () => {}, alError = () => {},
  alEstado = () => {}, alFin = () => {},
  ahora = Date.now, programar = setTimeout, crearId = () => Math.random().toString(36).slice(2)
} = {}) {
  let instancia = null;
  let sesion = 0;
  let activo = false;
  let ultimoFinal = "";
  let ultimoFinalMs = 0;
  let reinicios = 0;

  function procesarResultado(evento, miSesion) {
    if (miSesion !== sesion || !activo) return;
    let parcial = "";
    let final = "";
    for (let i = evento.resultIndex; i < (evento.results?.length || 0); i++) {
      const texto = evento.results[i]?.[0]?.transcript || "";
      if (evento.results[i]?.isFinal) final += texto + " ";
      else parcial += texto;
    }
    if (parcial.trim()) alParcial(parcial.trim(), { sesion: miSesion });
    const limpio = final.trim();
    if (!limpio) return;
    const t = ahora();
    if (limpio === ultimoFinal && t - ultimoFinalMs < 1500) return;
    ultimoFinal = limpio;
    ultimoFinalMs = t;
    alResultado(limpio, { sesion: miSesion, final: true });
  }

  function start() {
    if (!Recognition) {
      alError("Reconocimiento no disponible en este navegador");
      return false;
    }
    if (instancia) return true;
    sesion++;
    reinicios = 0;
    const miSesion = sesion;
    const rec = new Recognition();
    rec.lang = lang;
    rec.continuous = Boolean(continuo);
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    instancia = rec;

    rec.onstart = () => {
      if (miSesion !== sesion) return;
      activo = true;
      alEstado("escuchando", { sesion: miSesion });
    };
    rec.onresult = (evento) => procesarResultado(evento, miSesion);
    rec.onerror = (evento) => {
      if (miSesion !== sesion) return;
      const codigo = String(evento?.error || "desconocido");
      if (codigo === "no-speech") return;
      alError(codigo);
      if (["not-allowed", "service-not-allowed", "audio-capture"].includes(codigo)) detener();
    };
    rec.onend = () => {
      if (miSesion !== sesion) return;
      activo = false;
      if (continuo && reinicios < 5) {
        reinicios++;
        programar(() => {
          if (miSesion === sesion && activo === false && instancia) {
            try { instancia.start(); } catch { alError("No se pudo reiniciar la escucha"); }
          }
        }, 320);
      } else {
        alFin({ sesion: miSesion, motivo: continuo ? "limite-reinicios" : "normal" });
      }
    };

    try {
      rec.start();
      activo = true;
      return true;
    } catch (error) {
      activo = false;
      instancia = null;
      alError(String(error?.message || error));
      return false;
    }
  }

  function detener() {
    sesion++;
    activo = false;
    const rec = instancia;
    instancia = null;
    try { rec?.stop(); } catch {}
    alFin({ sesion, motivo: "detenido" });
    return true;
  }

  return {
    start, detener,
    cerrarSesion: detener,
    get activo() { return activo; },
    get sesion() { return sesion; },
    get id() { return crearId(); }
  };
}
