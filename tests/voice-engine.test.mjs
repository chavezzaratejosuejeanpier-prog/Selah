import test from "node:test";
import assert from "node:assert/strict";
import { crearReconocedor } from "../public/js/voice/recognition.js";
import { crearDetectorActivacion, normalizarTexto } from "../public/js/voice/wake-word.js";
import { crearVAD, calcularRMS, liberarRecursosVAD } from "../public/js/voice/activity.js";
import { crearColaAudio } from "../public/js/voice/audio-queue.js";
import { crearDiagnosticoVoz } from "../public/js/voice/diagnostics.js";
import { crearTurnManager } from "../public/js/voice/turn-manager.js";
import { crearVoiceEngine } from "../public/js/voice/engine.js";
import { crearSupresorEco } from "../public/js/voice/echo.js";
import { interpretarComandoVoz, clasificarAutorizacion } from "../public/js/voice/commands.js";
import { narrarRespuesta, narrarEvento } from "../public/js/voice/narrator.js";
import { elegirProveedorTTS, crearAdaptadorNavegador, crearAdaptadorServidor } from "../public/js/voice/synthesis.js";
import { estadoProveedoresVoz } from "../public/js/voice/providers.js";
import { crearMaquina } from "../public/js/estados.js";

class MockRecognition {
  static ultima = null;
  constructor() { this.errores = []; MockRecognition.ultima = this; }
  start() { this.inicio = true; this.onstart?.(); return true; }
  stop() { this.detencion = true; this.onend?.(); }
  emitir(entradas, resultIndex = 0) {
    const results = entradas.map((e) => ({ 0: { transcript: e.transcript }, isFinal: Boolean(e.isFinal) }));
    this.onresult?.({ resultIndex, results });
  }
  error(codigo) { this.onerror?.({ error: codigo }); }
}

function receptor() {
  const errores = [];
  const parciales = [];
  const finales = [];
  const estados = [];
  return {
    errores, parciales, finales, estados,
    alError: (e) => errores.push(e),
    alParcial: (t) => parciales.push(t),
    alResultado: (t) => finales.push(t),
    alEstado: (e) => estados.push(e),
    alFin: () => estados.push("fin")
  };
}

function motor({ planId = "plan-1" } = {}) {
  let reloj = 1000;
  const maquina = crearMaquina();
  const turnos = crearTurnManager(maquina);
  const cola = crearColaAudio();
  const diagnostico = crearDiagnosticoVoz();
  const enviados = [];
  const cancelados = [];
  const aprobados = [];
  const ajustes = [];
  const interrumpidos = [];
  let bombos = 0;
  const engine = crearVoiceEngine({
    maquina, turnos, cola, diagnostico,
    activacion: crearDetectorActivacion({ manosLibres: true, palabraClave: "selah" }),
    enviarTexto: (t) => enviados.push(t),
    cancelarPlan: (id) => cancelados.push(id),
    aprobar: (c) => aprobados.push(c),
    interrumpir: () => interrumpidos.push(true),
    bombear: () => { bombos += 1; },
    ajustar: (c) => ajustes.push(c),
    leerRespuestas: () => true,
    modo: () => "breve",
    ahora: () => reloj
  });
  return {
    maquina, turnos, cola, diagnostico, engine, enviados, cancelados, aprobados, ajustes, interrumpidos, planId,
    get bombos() { return bombos; },
    avanzar: (ms) => { reloj += ms; }
  };
}

test("1-4. reconocimiento: inicio, cancelación, permiso y micrófono ausente", () => {
  let r = receptor();
  let rec = crearReconocedor({ Recognition: MockRecognition, ahora: () => 1000, ...r });
  assert.equal(rec.start(), true);
  assert.equal(rec.activo, true);
  assert.equal(rec.sesion, 1);

  r = receptor();
  rec = crearReconocedor({ Recognition: MockRecognition, ahora: () => 1000, ...r });
  rec.start();
  rec.detener();
  assert.equal(rec.activo, false);

  r = receptor();
  rec = crearReconocedor({ Recognition: MockRecognition, ahora: () => 1000, ...r });
  rec.start();
  MockRecognition.ultima.error("not-allowed");
  assert.ok(r.errores.some((e) => e.includes("not-allowed")));
  assert.equal(rec.activo, false);

  class SinMicro {
    start() { throw new Error("audio-capture"); }
  }
  r = receptor();
  rec = crearReconocedor({ Recognition: SinMicro, ahora: () => 1000, ...r });
  assert.equal(rec.start(), false);
  assert.equal(r.errores.length, 1);
});

test("5-7. resultados parciales, finales y duplicados", () => {
  let t = 1000;
  const r = receptor();
  const rec = crearReconocedor({ Recognition: MockRecognition, ahora: () => t, ...r });
  rec.start();
  MockRecognition.ultima.emitir([{ transcript: "hola SELAH" }]);
  assert.equal(r.parciales[0], "hola SELAH");
  MockRecognition.ultima.emitir([{ transcript: "hola SELAH", isFinal: true }]);
  MockRecognition.ultima.emitir([{ transcript: "hola SELAH", isFinal: true }]);
  assert.equal(r.finales.length, 1);
  t = 2800;
  MockRecognition.ultima.emitir([{ transcript: "hola SELAH", isFinal: true }]);
  assert.equal(r.finales.length, 2);
});

test("8-11. palabra de activación, falsos positivos y comandos", () => {
  const detector = crearDetectorActivacion({ manosLibres: true, palabraClave: "selah" });
  assert.equal(detector.procesar("Selah, ¿cómo estás?").comando, "cómo estás?");
  assert.equal(detector.procesar("cascabel suena").activacion, false);
  const solo = detector.procesar("Selah.", Date.now() + 5000);
  assert.equal(solo.soloActivacion, true);
  const repetido = detector.procesar("Selah, hola", Date.now() + 5100);
  assert.equal(repetido.tipo, "repetido");
  assert.equal(normalizarTexto("SÉLAH, abre la calculadora").startsWith("selah"), true);
});

test("12. conversación continua y turnos", () => {
  const m = motor();
  const salida = m.engine.procesarTranscripcion("Selah, hola");
  assert.equal(salida.tipo, "MENSAJE");
  assert.equal(m.enviados[0], "hola");
  assert.equal(m.maquina.estado, "PROCESSING");
});

test("13. detección de silencio", () => {
  const vad = crearVAD({ silencioMs: 300, minActividadMs: 100 });
  assert.equal(vad.actualizar(0.2, 0).evento, "inicio");
  const fin = vad.actualizar(0.001, 500);
  assert.equal(fin.evento, "fin");
  assert.equal(fin.activo, false);
});

test("14-17. interrupción, cola y promesas", async () => {
  const m = motor();
  m.cola.encolar({ texto: "uno" });
  m.cola.encolar({ texto: "dos" });
  m.engine.interrumpir();
  assert.equal(m.cola.longitud, 0);
  m.engine.narrar("Respuesta de SELAH");
  assert.equal(m.cola.longitud, 1);
  await m.engine.procesarTranscripcion("Selah, silencio");
  assert.equal(m.cola.longitud, 0);
  const aprobado = await crearAdaptadorServidor({
    fetchImpl: async () => { throw new Error("sin conexión"); }, usarClave: true
  }).hablar("texto");
  assert.equal(aprobado, null);
});

test("18-21. proveedores y fallback", async () => {
  assert.equal(elegirProveedorTTS({ elevenConfigurada: true, sinEleven: false }), "elevenlabs");
  assert.equal(elegirProveedorTTS({ elevenConfigurada: true, sinEleven: true }), "navegador");
  assert.equal(elegirProveedorTTS({ soportaNavegador: false }), "ninguno");
  const sinSintesis = crearAdaptadorNavegador({ synthesis: null, Utterance: null });
  let error = "";
  sinSintesis.hablar("hola", { alError: (e) => { error = e; } });
  assert.match(error, /no disponible/);
  const estados = estadoProveedoresVoz({ soportaReconocimiento: true, soportaSintesis: true, elevenConfigurada: true, sinEleven: true });
  assert.equal(estados.find((p) => p.id === "elevenlabs").disponible, false);
});

test("22. supresión de autoescucha", () => {
  const supresor = crearSupresorEco();
  supresor.registrar("He consultado el clima y preparado el informe", 1000, 1000);
  assert.equal(supresor.esEco("He consultado el clima", 1200), true);
  assert.equal(supresor.esEco("Consulta el clima", 5000), false);
});

test("23. transiciones del turn manager", () => {
  const m = motor();
  assert.equal(m.turnos.iniciar(), true);
  assert.equal(m.maquina.estado, "LISTENING");
  assert.equal(m.turnos.transcribir("hola"), true);
  assert.equal(m.maquina.estado, "PROCESSING");
  assert.equal(m.turnos.ejecutar("plan-1"), true);
  assert.equal(m.maquina.estado, "EXECUTING");
  assert.equal(m.turnos.completar(), true);
  assert.equal(m.turnos.narrar(), true);
  assert.equal(m.maquina.estado, "SPEAKING");
});

test("24-26. eventos del Intelligence Core, aprobación y cancelación", () => {
  const m = motor();
  assert.equal(m.engine.eventoIC({ tipo: "plan.started" }), "Comenzando.");
  assert.equal(m.engine.eventoIC({ tipo: "approval.required" }), "Se requiere tu autorización para continuar.");
  assert.equal(m.engine.eventoIC({ tipo: "step.started" }), null);
  m.turnos.ejecutar("plan-1");
  const salida = m.engine.procesarTranscripcion("Selah, aprueba esta acción");
  assert.equal(salida.tipo, "APROBAR");
  assert.equal(m.aprobados.length, 1);
  m.avanzar(2000);
  const cancel = m.engine.procesarTranscripcion("Selah, cancela la tarea");
  assert.equal(cancel.tipo, "CANCELAR_PLAN");
  assert.equal(m.cancelados[0], "plan-1");
});

test("27-30. cierre de sesión, navegación, desconexión y limpieza", () => {
  const m = motor();
  m.turnos.ejecutar("plan-9");
  m.turnos.iniciar();
  assert.equal(m.turnos.planActivo, "plan-9");
  m.engine.desactivar();
  assert.equal(m.turnos.planActivo, null);
  m.diagnostico.registrar({ estadoConversacional: "OFFLINE" });
  assert.equal(m.diagnostico.instantanea().estadoConversacional, "OFFLINE");
  let detenido = 0;
  let cerrado = 0;
  liberarRecursosVAD({
    stream: { getTracks: () => [{ stop: () => detenido++ }] },
    ctx: { close: () => ({ catch: () => { cerrado++; } }) },
    frame: 7,
    cancelar: () => {}
  });
  assert.equal(detenido, 1);
  assert.equal(cerrado, 1);
});

test("narrador operativo: no lee JSON ni cadenas internas", () => {
  assert.equal(narrarRespuesta({ respuesta: '{"pasos":[]}' }), "Tengo el resultado disponible en pantalla.");
  assert.equal(narrarRespuesta({ respuesta: "Todo listo.", documento: true }), "El documento está listo y disponible para descargar.");
  assert.equal(narrarRespuesta({ respuesta: "Hola", modo: "sin-voz" }), "");
  assert.equal(narrarEvento({ tipo: "step.completed" }), null);
  assert.match(narrarEvento({ tipo: "plan.failed" }), /no se completó/);
});

test("interrupción detiene la voz, repetir bombea la cola y rechazar no aprueba", async () => {
  const m = motor();
  m.avanzar(4000);
  await m.engine.procesarTranscripcion("Selah, silencio");
  assert.equal(m.interrumpidos.length, 1);
  m.engine.narrar("Respuesta de prueba");
  m.avanzar(1500);
  await m.engine.procesarTranscripcion("Selah, repite");
  assert.equal(m.bombos, 1);
  m.avanzar(1500);
  await m.engine.procesarTranscripcion("Selah, rechaza");
  assert.equal(m.aprobados.at(-1).tipo, "RECHAZAR_AUTORIZACION");
  m.avanzar(1500);
  await m.engine.procesarTranscripcion("Selah, aprueba");
  assert.equal(m.aprobados.at(-1).tipo, "APROBAR");
});

test("rechazar nunca aprueba, aunque se repita la transcripción", async () => {
  for (const frase of ["rechaza", "cancela", "no autorizo", "no apruebes", "cancela la autorizacion"]) {
    assert.equal(interpretarComandoVoz(frase).tipo, "RECHAZAR_AUTORIZACION", frase);
  }
  assert.equal(interpretarComandoVoz("aprueba").tipo, "APROBAR");
  const m = motor();
  m.avanzar(2000);
  await m.engine.procesarTranscripcion("Selah, no autorizo");
  assert.equal(m.aprobados.at(-1).tipo, "RECHAZAR_AUTORIZACION");
  const antes = m.aprobados.length;
  await m.engine.procesarTranscripcion("Selah, no autorizo");
  assert.equal(m.aprobados.length, antes);
  assert.notEqual(m.aprobados.at(-1).tipo, "APROBAR");
});

test("palabra de activación no rompe la orden y la narración no corta palabras", () => {
  const detector = crearDetectorActivacion({ manosLibres: true });
  assert.equal(detector.procesar("Hola, Selah, dime algo", Date.now() + 9000).comando, "Hola, dime algo");
  assert.equal(crearDetectorActivacion().procesar("Selah, dime algo").comando, "dime algo");
  const narrado = narrarRespuesta({ respuesta: "Informe territorial completo ".repeat(12), modo: "breve" });
  assert.ok(narrado.endsWith("…"));
  assert.doesNotMatch(narrado, /(comple|territo|informe)…$/i);
});

test("comandos de control no confunden volumen de SELAH con Windows", () => {
  assert.equal(interpretarComandoVoz("sube el volumen", { volumen: 0.5 }).tipo, "VOLUMEN_SELAH");
  assert.equal(interpretarComandoVoz("detente").tipo, "SILENCIO");
  assert.equal(interpretarComandoVoz("cancela la tarea", { planActivo: null }).tipo, "SIN_PLAN");
  assert.equal(interpretarComandoVoz("consulta el clima"), null);
});

test("rechaza, cancela y no autorizo nunca aprueban, aunque sean parciales o repetidas", () => {
  for (const t of ["Rechaza.", "rechaza rechaza", "No autorizo, no autorizo", "cancela", "No.", "sí, no", "aprueba… no autorizo", "no aprueba", "Cancela la autorización"]) {
    assert.equal(clasificarAutorizacion(t), "rechazar", t);
    assert.notEqual(interpretarComandoVoz(t)?.tipo, "APROBAR", t);
  }
  assert.equal(clasificarAutorizacion("Sí."), "aprobar");
  assert.equal(clasificarAutorizacion("aprueba aprueba"), "aprobar");
  assert.equal(clasificarAutorizacion("aprueba la compra de mañana"), null, "texto ambiguo no aprueba");
  assert.equal(interpretarComandoVoz("rechaza rechaza")?.tipo, "RECHAZAR_AUTORIZACION");
  assert.equal(interpretarComandoVoz("cancela mi cita del lunes"), null, "sin pendiente no secuestra frases normales");
});

test("4.2 eco: la ventana dura toda la síntesis, tolera variaciones y conserva interrupciones reales", () => {
  const s = crearSupresorEco();
  s.registrar("Hola Ana, Selah está lista para ayudarte con tus tareas recuerdos y documentos", 0, 1000);
  assert.equal(s.esEco("cela está lista para ayudarte con tus tareas", 20_000), true, "respuesta larga: sigue siendo eco a los 20 s");
  assert.equal(s.enVentana(20_000), true);
  assert.equal(s.esEco("detente por favor ahora mismo", 20_000), false, "interrupción real del usuario");
  s.finalizar(30_000, 1000);
  assert.equal(s.esEco("lista para ayudarte con tus tareas", 30_500), true, "cola del audio tras terminar");
  assert.equal(s.enVentana(31_500), false, "fuera de la ventana se escucha todo");
  assert.equal(s.esEco("lista para ayudarte con tus tareas", 31_500), false);
});

test("4.2 eco: un «sí» oído mientras SELAH habla nunca autoriza; después sí llega a la aprobación", async (t) => {
  // Mocks de navegador: reconocimiento falso y documento mínimo. No hay micrófono ni audio reales.
  const antes = { window: globalThis.window, document: globalThis.document, SR: globalThis.SpeechRecognition };
  let rec = null;
  const aprobaciones = [];
  globalThis.window = globalThis;
  globalThis.SpeechRecognition = class { constructor() { rec = this; } start() { this.onstart?.(); } stop() {} abort() {} };
  globalThis.document = { getElementById: () => null, addEventListener() {}, hidden: false,
    dispatchEvent: (e) => { if (e.type === "selah:autorizacion-voz") aprobaciones.push(e.detail); return true; } };
  t.after(() => { for (const [k, v] of Object.entries({ window: antes.window, document: antes.document, SpeechRecognition: antes.SR })) if (v === undefined) delete globalThis[k]; else globalThis[k] = v; });

  const { Voz } = await import(`../public/js/voice.js?eco=${Date.now()}`);
  const errores = [];
  const voz = new Voz({ alError: (e) => errores.push(e) });
  voz._soloLocal = () => false;
  voz.iniciarEscucha();
  const oir = (texto) => rec.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: texto }], { isFinal: true })] });

  voz.supresorEco.registrar("¿Autorizas abrir la calculadora? Di sí o no.");
  oir("sí");
  assert.equal(aprobaciones.length, 0, "eco de la síntesis: no autoriza");
  assert.match(errores.at(-1), /Aprobar/);
  voz.supresorEco.finalizar(Date.now() - 5000, 0);
  oir("sí");
  assert.equal(aprobaciones.length, 1, "fuera de la ventana el usuario sí puede autorizar por voz");
  oir("sí");
  assert.equal(aprobaciones.length, 1, "el mismo final repetido de inmediato no se procesa dos veces");
});
