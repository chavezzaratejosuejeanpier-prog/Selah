// Síntesis: selección de proveedor y adaptadores inyectables (probables sin red).
export function elegirProveedorTTS({ preferido = "auto", elevenConfigurada = false, sinEleven = false, soportaNavegador = true } = {}) {
  if (preferido === "elevenlabs" && elevenConfigurada && !sinEleven) return "elevenlabs";
  if (preferido === "navegador" && soportaNavegador) return "navegador";
  if (elevenConfigurada && !sinEleven) return "elevenlabs";
  return soportaNavegador ? "navegador" : "ninguno";
}

export function crearAdaptadorNavegador({ synthesis = globalThis.speechSynthesis || null, Utterance = globalThis.SpeechSynthesisUtterance || null, lang = "es-PE" } = {}) {
  let actual = null;
  return {
    id: "navegador",
    disponible: Boolean(synthesis && Utterance),
    hablar(texto, { velocidad = 1, volumen = 1, alFin = () => {}, alError = () => {} } = {}) {
      if (!this.disponible) { alError("speechSynthesis no disponible"); return false; }
      synthesis.cancel();
      const u = new Utterance(String(texto || "").slice(0, 700));
      u.lang = lang;
      u.rate = Math.max(0.7, Math.min(1.4, Number(velocidad) || 1));
      u.volume = Math.max(0, Math.min(1, Number(volumen) || 1));
      u.onend = () => { actual = null; alFin(); };
      u.onerror = (e) => { actual = null; alError(String(e?.error || "error de síntesis")); };
      actual = u;
      synthesis.speak(u);
      return true;
    },
    cancelar() {
      try { synthesis?.cancel(); } catch {}
      actual = null;
      return true;
    },
    get hablando() { return Boolean(actual); }
  };
}

export function crearAdaptadorServidor({ fetchImpl = fetch, usarClave = true } = {}) {
  let control = null;
  return {
    id: "elevenlabs",
    disponible: Boolean(usarClave),
    async hablar(texto, { vozId, alFin = () => {}, alError = () => {} } = {}) {
      if (!this.disponible) { alError("ElevenLabs no configurado"); return null; }
      control = new AbortController();
      try {
        const respuesta = await fetchImpl("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          signal: control.signal,
          body: JSON.stringify({ texto: String(texto || "").slice(0, 700), vozId: vozId || undefined })
        });
        if (!respuesta.ok) {
          const datos = await respuesta.json().catch(() => ({}));
          throw new Error(datos.error || `HTTP ${respuesta.status}`);
        }
        const blob = await respuesta.blob();
        alFin(blob);
        return blob;
      } catch (error) {
        alError(String(error?.message || error));
        return null;
      } finally {
        control = null;
      }
    },
    cancelar() { control?.abort(); control = null; return true; },
    get hablando() { return Boolean(control); }
  };
}
