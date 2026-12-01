// ==========================================================
// js/sound.js · P0: Sonidos configurables y silencio inteligente
// Web Audio puro, sin archivos ni librerías. Se activa solo con
// una acción del usuario (cumple las políticas de autoplay).
// ==========================================================

const TONOS = {
  suave:    { notas: [660, 880], dur: 0.16, tipo: "sine", vol: 0.05 },
  campana:  { notas: [880, 1320], dur: 0.22, tipo: "sine", vol: 0.06 },
  descenso: { notas: [880, 620, 420], dur: 0.13, tipo: "triangle", vol: 0.05 },
  ascenso:  { notas: [420, 620, 880], dur: 0.13, tipo: "triangle", vol: 0.05 },
  digital:  { notas: [1200, 900], dur: 0.08, tipo: "square", vol: 0.025 }
};

let contexto = null;
let tonoActual = "suave";

function ctxAudio() {
  if (!contexto) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    contexto = new Ctx();
  }
  if (contexto.state === "suspended") contexto.resume().catch(() => {});
  return contexto;
}

export function configurarSonido(nombre) {
  tonoActual = TONOS[nombre] ? nombre : "suave";
}

export function sonar(nombre = "aviso") {
  if (tonoActual === "sin-sonido") return;
  const ctx = ctxAudio();
  if (!ctx) return;

  const base = TONOS[tonoActual] || TONOS.suave;
  const mapa = {
    entrar: base,
    despertar: TONOS.ascenso,
    silencio: TONOS.descenso,
    aviso: base,
    tarea: TONOS.campana,
    alerta: TONOS.digital
  };
  const tono = mapa[nombre] || base;
  const ahora = ctx.currentTime;

  tono.notas.forEach((frecuencia, i) => {
    const oscilador = ctx.createOscillator();
    const ganancia = ctx.createGain();
    oscilador.type = tono.tipo;
    oscilador.frequency.setValueAtTime(frecuencia, ahora + i * tono.dur);
    ganancia.gain.setValueAtTime(0.0001, ahora + i * tono.dur);
    ganancia.gain.exponentialRampToValueAtTime(tono.vol, ahora + i * tono.dur + 0.02);
    ganancia.gain.exponentialRampToValueAtTime(0.0001, ahora + (i + 1) * tono.dur);
    oscilador.connect(ganancia).connect(ctx.destination);
    oscilador.start(ahora + i * tono.dur);
    oscilador.stop(ahora + (i + 1) * tono.dur + 0.02);
  });
}

export function probarSonido(nombre) {
  if (nombre && TONOS[nombre]) configurarSonido(nombre);
  sonar("aviso");
}
