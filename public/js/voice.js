// ==========================================================
// js/voice.js · Oído y voz de SELAH (fachada compatible)
//   · Usa los módulos de public/js/voice/ para turnos, activación,
//     cola, narración y diagnóstico.
//   · Web Speech API para escuchar; ElevenLabs o navegador para hablar.
// ==========================================================
import { sonar } from "./sound.js";
import { crearDetectorActivacion, normalizarTexto } from "./voice/wake-word.js";
import { crearVAD, calcularRMS, liberarRecursosVAD } from "./voice/activity.js";
import { crearColaAudio } from "./voice/audio-queue.js";
import { crearDiagnosticoVoz } from "./voice/diagnostics.js";
import { crearTurnManager } from "./voice/turn-manager.js";
import { crearVoiceEngine } from "./voice/engine.js";
import { estadoProveedoresVoz } from "./voice/providers.js";
import { crearSupresorEco } from "./voice/echo.js";
import { clasificarAutorizacion } from "./voice/commands.js";
import { narrarRespuesta } from "./voice/narrator.js";

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

export class Voz {
  constructor({
    alEstado = () => {}, alNivel = () => {}, alTexto = () => {}, alError = () => {},
    alInterrumpir = () => {}, alFinHablar = () => {}, maquina = null
  } = {}) {
    this.alEstado = alEstado;
    this.alNivel = alNivel;
    this.alTexto = alTexto;
    this.alError = alError;
    this.alInterrumpir = alInterrumpir;
    this.alFinHablar = alFinHablar;

    this.audio = document.getElementById("audioTts");
    this.ctxAudio = null;
    this.analizador = null;
    this.fuenteAudio = null;
    this.bucleNivel = null;
    this.reproduciendo = false;
    this.hablando = false;

    this.reconocimiento = null;
    this.escuchando = false;
    this.continuo = false;
    this.manosLibres = false;
    this.palabraClave = "selah";
    this.abortarTts = null;
    this.vozId = "";
    this.velocidad = 1;
    this.volumen = 1;
    this.sinEleven = false;
    this.navegadorActivo = false;

    this.activacion = crearDetectorActivacion({ palabraClave: this.palabraClave, manosLibres: this.manosLibres });
    this.vad = crearVAD();
    this.cola = crearColaAudio();
    this.diagnostico = crearDiagnosticoVoz();
    this.turnos = crearTurnManager(maquina, {
      alCambiar: (cambio) => {
        this.diagnostico.registrar({ estadoConversacional: cambio.fase, planActivo: cambio.planActivo });
        document.dispatchEvent(new CustomEvent("selah:turno", { detail: cambio }));
      }
    });
    this.supresorEco = crearSupresorEco();
    this._vad = null;
    this._vadStream = null;
    this._vadCtx = null;
    this._vadActivo = false;

    this.engine = crearVoiceEngine({
      maquina,
      turnos: this.turnos,
      activacion: this.activacion,
      cola: this.cola,
      diagnostico: this.diagnostico,
      sonar,
      interrumpir: () => this.detener(),
      bombear: () => this._bombearCola(),
      enviarTexto: (texto) => this.alTexto(texto, true),
      cancelarPlan: (planId) => this.cancelarPlan(planId),
      aprobar: (cmd) => document.dispatchEvent(new CustomEvent("selah:autorizacion-voz", {
        detail: { aprobar: cmd?.tipo === "APROBAR" }
      })),
      ajustar: (cmd) => this.ajustarPorComando(cmd),
      leerRespuestas: () => this.leerRespuestas !== false,
      modo: () => this.modoRespuestas || "equilibrado",
      reproducir: (item) => this._hablarTexto(item.texto)
    });
  }

  get soportadoEscucha() { return Boolean(SR); }

  configurar({ vozId, velocidad, volumen, palabraClave, manosLibres, leerRespuestas, modoRespuestas, sensibilidad, silencioMs, narrarPlanes, bargeIn } = {}) {
    if (vozId !== undefined) this.vozId = vozId;
    if (velocidad !== undefined) this.velocidad = Number(velocidad) || 1;
    if (volumen !== undefined) this.volumen = Math.max(0, Math.min(1, Number(volumen) || 1));
    if (palabraClave !== undefined) this.palabraClave = String(palabraClave || "selah").toLowerCase();
    if (manosLibres !== undefined) this.manosLibres = Boolean(manosLibres);
    if (leerRespuestas !== undefined) this.leerRespuestas = Boolean(leerRespuestas);
    if (modoRespuestas !== undefined) this.modoRespuestas = modoRespuestas;
    if (narrarPlanes !== undefined) this.narrarPlanes = Boolean(narrarPlanes);
    if (bargeIn !== undefined) this.bargeIn = Boolean(bargeIn);
    this.activacion.configurar({ palabraClave: this.palabraClave, manosLibres: this.manosLibres });
    if (sensibilidad !== undefined) this.vad = crearVAD({ umbral: Math.max(0.005, Number(sensibilidad) || 0.035), silencioMs: silencioMs || 500 });
  }

  // ---------------- SÍNTESIS Y COLA ----------------
  hablar(texto, opciones = {}) {
    const narrado = this.engine.narrar(texto, opciones);
    if (!narrado) return;
    this._bombearCola();
  }

  hablarCrudo(texto) {
    this.cola.encolar({ texto: String(texto || "").slice(0, 700), prioridad: 9, motivo: "crudo" });
    this._bombearCola();
  }

  _bombearCola() {
    if (this.reproduciendo) return;
    const item = this.cola.siguiente();
    if (!item) return;
    this.reproduciendo = true;
    this.hablando = true;
    this.diagnostico.registrar({ reproduccionActiva: true, longitudCola: this.cola.longitud });
    this._hablarTexto(item.texto).finally(() => {
      this.reproduciendo = false;
      this.hablando = false;
      this.diagnostico.registrar({ reproduccionActiva: false, longitudCola: this.cola.longitud });
      this._bombearCola();
    });
  }

  async _hablarTexto(texto) {
    const limpio = String(texto || "").trim();
    if (!limpio) return;
    this.supresorEco.registrar(limpio, Date.now(), 1000);
    this.detener();
    this.hablando = true;
    this.alEstado({ estado: "hablando" });

    if (this.sinEleven || !this._puedeUsarServidor()) {
      this.hablarConNavegador(limpio);
      return;
    }
    this.abortarTts = new AbortController();
    let url = null;
    // Si la voz premium no responde en 15 s, se aborta con motivo propio y habla la voz del navegador.
    const limiteTts = setTimeout(() => this.abortarTts?.abort(new Error("La voz premium tardó demasiado.")), 15_000);
    try {
      const respuesta = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        signal: this.abortarTts.signal,
        body: JSON.stringify({ texto: limpio, vozId: this.vozId || undefined })
      });
      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => ({}));
        if (datos.codigo === "SIN_CLAVE" || respuesta.status === 501) {
          this.sinEleven = true;
          this.hablarConNavegador(limpio);
          return;
        }
        throw new Error(datos.error || "La voz no respondió.");
      }
      url = URL.createObjectURL(await respuesta.blob());
      clearTimeout(limiteTts);
      this.audio.src = url;
      this.conectarAnalizador();
      await this.audio.play();
      await new Promise((resolver) => {
        const fin = () => { this.audio.removeEventListener("ended", fin); this.audio.removeEventListener("error", fin); resolver(); };
        this.audio.addEventListener("ended", fin);
        this.audio.addEventListener("error", fin);
      });
    } catch (error) {
      if (error.name === "AbortError") return;
      this.diagnostico.error(error.message);
      this.hablarConNavegador(limpio);
    } finally {
      clearTimeout(limiteTts);
      if (url) URL.revokeObjectURL(url);
      if (!this.navegadorActivo) this._finHablar();
    }
  }

  _puedeUsarServidor() { return typeof fetch === "function" && !this._soloLocal(); }
  // Modo solo local: el dictado del navegador (Chrome/Edge) envía el audio a servidores externos y algunas voces
  // de síntesis son remotas; en ese modo no se usan. shortcut: lee las prefs de esta pestaña; si el modo se cambió
  // desde otra pestaña, rige tras recargar (el servidor ya bloquea su propia voz externa en ese modo).
  _soloLocal() { return ["SOLO_LOCAL", "SIN_IA_EXTERNA"].includes(window.SELAH?.estado?.prefs?.aiMode); }

  hablarConNavegador(texto) {
    if (!("speechSynthesis" in window)) {
      this.alError("Tu navegador no puede hablar. Usa Chrome o Edge.");
      return;
    }
    this.navegadorActivo = true;
    const u = new SpeechSynthesisUtterance(String(texto).slice(0, 700));
    u.lang = "es-PE";
    u.rate = Math.max(0.7, Math.min(1.4, this.velocidad));
    u.volume = this.volumen;
    const soloLocal = this._soloLocal();
    const voces = speechSynthesis.getVoices().filter((v) => !soloLocal || v.localService);
    const preferida = voces.find((v) => /es[-_](PE|MX|US|ES)/i.test(v.lang)) || voces.find((v) => v.lang.startsWith("es"));
    if (soloLocal && !preferida) {
      // Sin voz instalada en el equipo: no se habla antes que enviar el texto a una voz remota.
      this.navegadorActivo = false;
      this.alError("Modo solo local: no hay una voz en español instalada en este equipo; la respuesta queda en texto.");
      return;
    }
    if (preferida) u.voice = preferida;
    u.onend = () => { this.navegadorActivo = false; this._finHablar(); };
    u.onerror = () => { this.navegadorActivo = false; this._finHablar(); };
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }

  _finHablar() {
    this.supresorEco.finalizar();
    this.hablando = false;
    this.reproduciendo = false;
    this.detenerNivel();
    this.alNivel(0);
    this.alEstado({ estado: this.escuchando ? "escuchando" : "reposo" });
    this.alFinHablar();
  }

  conectarAnalizador() {
    try {
      if (!this.ctxAudio) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        this.ctxAudio = new Ctx();
        this.analizador = this.ctxAudio.createAnalyser();
        this.analizador.fftSize = 256;
        this.fuenteAudio = this.ctxAudio.createMediaElementSource(this.audio);
        this.fuenteAudio.connect(this.analizador);
        this.analizador.connect(this.ctxAudio.destination);
      }
      if (this.ctxAudio.state === "suspended") this.ctxAudio.resume();
    } catch {}
  }

  iniciarNivelAudio() {
    if (!this.analizador) return;
    const buffer = new Uint8Array(this.analizador.frequencyBinCount);
    const medir = () => {
      this.analizador.getByteTimeDomainData(buffer);
      this.alNivel(Math.min(1, calcularRMS(buffer) * 4.5));
      this.bucleNivel = requestAnimationFrame(medir);
    };
    cancelAnimationFrame(this.bucleNivel);
    medir();
  }

  detenerNivel() { cancelAnimationFrame(this.bucleNivel); }

  interrumpir() {
    this.engine.interrumpir();
    this.detener();
  }

  detener() {
    this.abortarTts?.abort();
    this.abortarTts = null;
    this.navegadorActivo = false;
    try {
      this.audio?.pause();
      this.audio?.dispatchEvent(new Event("ended"));
    } catch {}
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    this.hablando = false;
    this.reproduciendo = false;
    this.detenerNivel();
    this.alNivel(0);
  }

  // ---------------- ESCUCHA ----------------
  iniciarEscucha({ continuo = false } = {}) {
    if (this._soloLocal()) {
      this.alError("Modo solo local: el dictado está desactivado porque el reconocimiento de voz del navegador puede enviar el audio a servidores externos. Escribe tu mensaje o cambia de modo.");
      return false;
    }
    if (!SR) {
      this.alError("Este navegador no escucha por voz. Usa Chrome o Edge en la computadora, o escribe.");
      return false;
    }
    if (this.escuchando) return true;
    this.continuo = continuo || this.manosLibres;
    const rec = new SR();
    rec.lang = "es-PE";
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    this.reconocimiento = rec;

    rec.onstart = () => {
      this.escuchando = true;
      if (!this.hablando) this.turnos.escuchar();
      this.alEstado({ estado: "escuchando", detalle: this.manosLibres ? "Di «Selah» y tu pregunta" : "Te escucho" });
    };

    rec.onresult = (evento) => {
      this._fallosEscucha = 0;
      let parcial = "";
      let final = "";
      for (let i = evento.resultIndex; i < (evento.results?.length || 0); i++) {
        const texto = evento.results[i]?.[0]?.transcript || "";
        if (evento.results[i]?.isFinal) final += texto + " ";
        else parcial += texto;
      }
      if (this._esEco(parcial) || this._esEco(final)) return;
      if (parcial && this.hablando && this.bargeIn !== false) {
        this.interrumpir();
        this.alInterrumpir(parcial.trim());
      }
      if (parcial) {
        this.alTexto(parcial.trim(), false);
        if (this.vad) this.diagnostico.registrar({ actividad: this.vad.actualizar(0.05).activo });
      }
      if (final) {
        // Chrome repite a veces el mismo final al reiniciar el reconocimiento: se procesa una sola vez.
        const clave = normalizarTexto(final);
        if (clave === this._ultimoFinal && Date.now() - this._ultimoFinalMs < 2500) return;
        // Un «sí» oído mientras SELAH habla (o justo después) pudo salir de su propia voz: nunca autoriza.
        if (this.supresorEco.enVentana() && clasificarAutorizacion(final) === "aprobar") {
          this.diagnostico.error("aprobación por voz ignorada: posible eco de la síntesis");
          this.alError("No tomé ese «sí» como autorización porque SELAH estaba hablando. Repítelo o usa el botón Aprobar.");
          return;
        }
        this._ultimoFinal = clave;
        this._ultimoFinalMs = Date.now();
        const salida = this.engine.procesarTranscripcion(final.trim());
        if (salida.tipo === "ACTIVACION") this.alTexto("", true);
      }
    };

    rec.onerror = (evento) => {
      const codigo = String(evento?.error || "desconocido");
      if (codigo === "no-speech") return;
      if (codigo !== "aborted") this._fallosEscucha = (this._fallosEscucha || 0) + 1;
      this.diagnostico.error(codigo);
      if (codigo === "not-allowed") this.alError("Permiso de micrófono denegado. Actívalo en el candado de la barra de direcciones.");
      else if (codigo === "audio-capture") this.alError("No encuentro un micrófono conectado.");
      else if (codigo !== "aborted") this.alError(`Error de micrófono: ${codigo}`);
      if (["not-allowed", "service-not-allowed", "audio-capture"].includes(codigo)) this.detenerEscucha();
    };

    rec.onend = () => {
      this.escuchando = false;
      this.diagnostico.registrar({ reconocimientoActivo: false });
      // Recuperación acotada: sin un límite, un error de red reiniciaba la escucha cada 320 ms para siempre.
      const fallos = this._fallosEscucha || 0;
      if (this.continuo && fallos >= 3) {
        this._fallosEscucha = 0;
        this.detenerEscucha();
        this.alError("La escucha se detuvo tras varios fallos seguidos. Toca el micrófono para reintentar.");
      } else if (this.continuo) {
        setTimeout(() => {
          if (this.continuo && !this.escuchando) { try { rec.start(); } catch {} }
        }, 320 * (fallos + 1));
      } else if (!this.hablando) {
        this.alEstado({ estado: "reposo" });
      }
    };

    try {
      rec.start();
      this.diagnostico.registrar({ reconocimientoActivo: true });
      return true;
    } catch {
      this.diagnostico.error("No se pudo iniciar el reconocimiento");
      return false;
    }
  }

  _esEco(texto) { return this.supresorEco.esEco(texto); }

  detenerEscucha() {
    this.continuo = false;
    this.escuchando = false;
    try { this.reconocimiento?.stop(); } catch {}
    this.reconocimiento = null;
    this.diagnostico.registrar({ reconocimientoActivo: false });
    if (!this.hablando) this.alEstado({ estado: "reposo" });
  }

  cerrarSesionVoz() {
    this.detenerEscucha();
    this.interrumpir();
    this.activacion.desactivar();
    this.desactivarVAD();
    this.turnos.reposo();
    this.diagnostico.limpiar();
  }

  cancelarPlan(planId) {
    fetch("/api/intelligence/cancel", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId })
    }).catch(() => {});
  }

  ajustarPorComando(cmd) {
    if (cmd.tipo === "VELOCIDAD") this.configurar({ velocidad: cmd.valor });
    if (cmd.tipo === "VOLUMEN_SELAH") this.configurar({ volumen: cmd.valor });
    if (cmd.tipo === "CONTINUA") this.configurar({ manosLibres: cmd.valor });
    document.dispatchEvent(new CustomEvent("selah:ajuste-voz", { detail: cmd }));
  }

  // ---------------- VAD (bajo demanda, nunca automático) ----------------
  async activarVAD() {
    if (this._vadActivo) return true;
    if (!navigator.mediaDevices?.getUserMedia) {
      this.alError("Este navegador no permite medir el micrófono.");
      return false;
    }
    try {
      const turno = (this._vadTurno = (this._vadTurno || 0) + 1);
      const microfono = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      if (turno !== this._vadTurno) { microfono.getTracks().forEach((t) => t.stop()); return false; } // desactivado durante el permiso
      this._vadStream = microfono;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this._vadCtx = new Ctx();
      const fuente = this._vadCtx.createMediaStreamSource(this._vadStream);
      this.vad = crearVAD();
      const analizador = this._vadCtx.createAnalyser();
      analizador.fftSize = 512;
      fuente.connect(analizador);
      const buffer = new Uint8Array(analizador.frequencyBinCount);
      const medir = () => {
        if (!this._vadActivo) return;
        analizador.getByteTimeDomainData(buffer);
        const nivel = calcularRMS(buffer);
        const estado = this.vad.actualizar(nivel);
        this.alNivel(Math.min(1, nivel * 4.5));
        document.dispatchEvent(new CustomEvent("selah:vad", { detail: estado }));
        this._vad = requestAnimationFrame(medir);
      };
      this._vadActivo = true;
      medir();
      return true;
    } catch (error) {
      this.diagnostico.error(error.message);
      this.alError("No se pudo acceder al micrófono para la prueba.");
      return false;
    }
  }

  desactivarVAD() {
    this._vadTurno = (this._vadTurno || 0) + 1;
    this._vadActivo = false;
    liberarRecursosVAD({ stream: this._vadStream, ctx: this._vadCtx, frame: this._vad, cancelar: cancelAnimationFrame });
    this._vadStream = null;
    this._vadCtx = null;
    this.alNivel(0);
  }

  // ---------------- DIAGNÓSTICO ----------------
  diagnosticoVoz({ elevenConfigurada = false } = {}) {
    return {
      ...this.diagnostico.instantanea(),
      soportaReconocimiento: this.soportadoEscucha,
      soportaSintesis: "speechSynthesis" in window,
      reconocimiento: this.escuchando,
      cola: this.cola.longitud,
      faseTurno: this.turnos.fase,
      estado: this.turnos.estado,
      proveedores: estadoProveedoresVoz({
        soportaReconocimiento: this.soportadoEscucha,
        soportaSintesis: "speechSynthesis" in window,
        elevenConfigurada,
        sinEleven: this.sinEleven
      })
    };
  }

  narrarEvento(evento) {
    if (this.narrarPlanes === false) return null;
    return this.engine.eventoIC(evento);
  }

  narrarRespuesta(texto, opciones = {}) {
    return narrarRespuesta({ respuesta: texto, ...opciones });
  }
}
