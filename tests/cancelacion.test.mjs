// Fase 12.2 B: cancelación y timeouts verificados por su efecto real (socket cerrado, proceso terminado,
// escritura no repetida), no solo porque Promise.race devolvió antes.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import { execFile } from "node:child_process";
import { getEventListeners } from "node:events";
import { crearRegistro } from "../lib/intelligence/tool-registry.mjs";
import { crearPlan } from "../lib/intelligence/planner.mjs";
import { ejecutarPlan, firmaParametros } from "../lib/intelligence/executor.mjs";
import { crearOrquestador } from "../lib/intelligence/orchestrator.mjs";
import { crearBusEventos } from "../lib/intelligence/events.mjs";
import { LIMITES } from "../lib/intelligence/config.mjs";
import { pedir } from "../lib/providers.mjs";
import { crearAdaptadorWindows } from "../lib/system/windows-adapter.mjs";
import { crearSystemEngine } from "../lib/system/engine.mjs";
import { senalActiva } from "../lib/cancelacion.mjs";
import { matriz, markdown, CLASES } from "./matriz-cancelacion.mjs";

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

/** Servidor local que nunca responde y registra cuándo se cierra cada conexión. */
async function servidorColgado() {
  const conexiones = [];
  const srv = http.createServer((req) => {
    const c = { abierta: true };
    conexiones.push(c);
    req.socket.on("close", () => { c.abierta = false; c.cerradaMs = Date.now(); });
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${srv.address().port}/lento`;
  return { url, conexiones, cerrar: () => { srv.closeAllConnections(); srv.close(); } };
}

const deps = () => ({ ahora: () => "2026-12-01T00:00:00.000Z", all: () => [], get: () => null, run: () => ({ id: 1 }) });

test("red: cancelar aborta la conexión de pedir() (la conexión se cierra, no solo la espera)", async () => {
  const s = await servidorColgado();
  try {
    const registro = crearRegistro({ obtenerNoticias: () => pedir(s.url).then((r) => r.json()) });
    const { plan } = crearPlan({ objetivo: "x", registro, llamadas: [{ id: "get_news", parametros: {} }, { id: "get_tsunami_alerts", parametros: {} }] });
    const control = new AbortController();
    setTimeout(() => control.abort(), 150);
    const inicio = Date.now();
    const r = await ejecutarPlan({ plan, registro, userId: 1, deps: deps(), senal: control.signal });
    assert.equal(r.estado, "CANCELLED");
    assert.equal(r.resultados["step-1"].estado, "CANCELLED");
    await dormir(200);
    assert.equal(s.conexiones.length, 1);
    assert.equal(s.conexiones[0].abierta, false, "pedir() debe cerrar el socket");
    assert.ok(s.conexiones[0].cerradaMs - inicio < 1500, "cerrada por la señal, no por el timeout propio de 12 s");

    // Timeout por herramienta en una lectura: un reintento y estado TIMEOUT; ambas conexiones cerradas.
    const { plan: p2 } = crearPlan({ objetivo: "x", registro, llamadas: [{ id: "get_news", parametros: {} }] });
    const r2 = await ejecutarPlan({ plan: p2, registro, userId: 1, deps: deps(), limites: { ...LIMITES, timeoutHerramientaMs: 120 } });
    assert.equal(r2.resultados["step-1"].estado, "TIMEOUT");
    assert.equal(r2.estado, "FAILED");
    await dormir(200);
    assert.equal(s.conexiones.length, 3);
    assert.ok(s.conexiones.every((c) => !c.abierta));
  } finally { s.cerrar(); }
});

test("procesos hijos: señal, timeout y límite de salida terminan el proceso propio", async () => {
  const hijos = [];
  const lanzar = (codigo) => (c, a, o, cb) => {
    const h = execFile(process.execPath, ["-e", codigo], o, cb);
    hijos.push(h);
    return h;
  };
  const termino = (h) => new Promise((r) => (h.exitCode !== null || h.signalCode !== null) ? r() : h.once("exit", r));
  const vivo = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };

  const colgado = crearAdaptadorWindows({ execImpl: lanzar("setTimeout(() => {}, 30000)"), timeoutMs: 20_000 });
  const control = new AbortController();
  setTimeout(() => control.abort(), 150);
  const t0 = Date.now();
  const r = await senalActiva.run(control.signal, () => colgado.gpu());
  assert.equal(r.tipo, "NO_DISPONIBLE");
  await termino(hijos[0]);
  assert.equal(vivo(hijos[0].pid), false, "señal");
  assert.ok(Date.now() - t0 < 5_000, "terminado por la señal, no al acabar solo (30 s)");

  const lento = crearAdaptadorWindows({ execImpl: lanzar("setTimeout(() => {}, 30000)"), timeoutMs: 200 });
  await lento.gpu();
  await termino(hijos[1]);
  assert.equal(vivo(hijos[1].pid), false, "timeout");

  const ruidoso = crearAdaptadorWindows({ execImpl: lanzar("setInterval(() => process.stdout.write('x'.repeat(65536)), 1)"), timeoutMs: 20_000, maxBuffer: 64 * 1024 });
  const r3 = await ruidoso.gpu();
  assert.equal(r3.tipo, "NO_DISPONIBLE");
  await termino(hijos[2]);
  assert.equal(vivo(hijos[2].pid), false, "maxBuffer");

  // Vía executor: la señal del plan llega hasta execFile.
  const engine = crearSystemEngine({ windows: crearAdaptadorWindows({ execImpl: lanzar("setTimeout(() => {}, 30000)"), timeoutMs: 20_000 }) });
  const registro = crearRegistro({ systemEngine: engine });
  const { plan } = crearPlan({ objetivo: "x", registro, llamadas: [{ id: "get_gpu_status", parametros: {} }], rol: "usuario" });
  const c2 = new AbortController();
  setTimeout(() => c2.abort(), 150);
  const t1 = Date.now();
  const re = await ejecutarPlan({ plan, registro, userId: 1, deps: deps(), senal: c2.signal });
  assert.equal(re.estado, "CANCELLED");
  await termino(hijos[3]);
  assert.ok(Date.now() - t1 < 5_000, "executor → execFile terminado por la señal");
  assert.equal(vivo(hijos[3].pid), false, "executor → execFile");
});

test("escritura interrumpida: UNKNOWN_OUTCOME, sin reintento, efecto posible informado", async () => {
  let llamadas = 0;
  const productivity = { foco: { iniciar: async () => { llamadas++; await dormir(300); return { ok: true, id: 9, persistido: true }; } } };
  const registro = crearRegistro({ productivity });
  const { plan } = crearPlan({ objetivo: "x", registro, llamadas: [{ id: "create_focus_session", parametros: { duracion_min: 25 } }] });
  const firma = firmaParametros(1, "create_focus_session", { duracion_min: 25 });
  const r = await ejecutarPlan({ plan, registro, userId: 1, deps: deps(), limites: { ...LIMITES, timeoutHerramientaMs: 80 },
    aprobaciones: new Set([`step-1:${firma}`]) });
  assert.equal(r.resultados["step-1"].estado, "UNKNOWN_OUTCOME");
  assert.deepEqual(r.resultados["step-1"].posiblesEfectos, ["INSERT focus_sessions"]);
  assert.equal(llamadas, 1, "una escritura que agotó el tiempo no se repite");
  assert.equal(r.estado, "FAILED");
  assert.notEqual(r.estado, "COMPLETED");
});

test("app abierta y plan cancelado después: la app no se cierra y el efecto se declara", async () => {
  const abiertas = [];
  const registro = crearRegistro({
    abrirAplicacion: (id) => { abiertas.push(id); return { ok: true, nombre: id, pid: 4321 }; },
    obtenerNoticias: () => dormir(1_000).then(() => ({ ok: true, fuente: "x", items: [] }))
  });
  const { plan } = crearPlan({ objetivo: "x", registro, llamadas: [
    { id: "open_application", parametros: { id: "calc" } },
    { id: "get_news", parametros: {}, dependsOn: ["step-1"] }
  ] });
  const control = new AbortController();
  setTimeout(() => control.abort(), 100);
  const r = await ejecutarPlan({ plan, registro, userId: 1, deps: deps(), senal: control.signal,
    aprobaciones: new Set([`step-1:${firmaParametros(1, "open_application", { id: "calc" })}`]) });
  assert.equal(r.estado, "CANCELLED");
  assert.equal(r.resultados["step-1"].estado, "COMPLETED");
  assert.deepEqual(r.efectos, ["proceso de Windows"]);
  assert.deepEqual(abiertas, ["calc"]);
  for (const h of registro.values()) assert.ok(!/kill|terminate|close_app|cerrar_app|stop_process/.test(h.nombre), h.nombre);
});

test("límite global del plan, sesión revocada y cancelación previa: no se inician más pasos", async () => {
  let consultas = 0;
  const registro = crearRegistro({
    obtenerClima: async () => { consultas++; await dormir(120); return { fuente: "x", actual: {}, porDia: {} }; },
    obtenerSismos: async () => { consultas++; await dormir(120); return { fuente: "x", sismos: [] }; }
  });
  const encadenado = () => crearPlan({ objetivo: "x", registro, llamadas: [
    { id: "get_weather", parametros: {} }, { id: "get_earthquakes", parametros: {}, dependsOn: ["step-1"] }
  ] }).plan;

  const r1 = await ejecutarPlan({ plan: encadenado(), registro, userId: 1, deps: deps(), limites: { ...LIMITES, timeoutPlanMs: 180 } });
  assert.equal(r1.estado, "TIMEOUT");
  assert.equal(r1.resultados["step-1"].estado, "COMPLETED");
  assert.equal(r1.resultados["step-2"].estado, "CANCELLED");

  consultas = 0;
  let valida = true;
  setTimeout(() => { valida = false; }, 50); // logout / PIN restablecido durante el paso 1
  const r2 = await ejecutarPlan({ plan: encadenado(), registro, userId: 1, deps: deps(), vigente: () => valida });
  assert.equal(r2.estado, "CANCELLED");
  assert.equal(r2.resultados["step-2"].estado, "CANCELLED");
  assert.equal(consultas, 1, "el paso 2 no llegó a iniciarse");

  consultas = 0;
  const r3 = await ejecutarPlan({ plan: encadenado(), registro, userId: 1, deps: deps(), senal: AbortSignal.abort() });
  assert.equal(r3.estado, "CANCELLED");
  assert.equal(consultas, 0);
});

test("cancelar en espera de autorización anula la aprobación; sin listeners acumulados", async () => {
  const tasks = [];
  const registro = crearRegistro({ obtenerClima: async () => ({ fuente: "x", actual: {}, porDia: {} }) });
  const orq = crearOrquestador({ registro, bus: crearBusEventos(), deps: {
    ...deps(), run: (sql, ...p) => { tasks.push(p); return { id: tasks.length }; }, get: () => ({ ok: 1 })
  } });
  const senal = new AbortController().signal;
  const r = await orq.procesar({ mensaje: "crea una tarea para Revisar algo", usuario: { id: 1 }, apiKey: "", senal });
  const paso = r.plan.pasos[0];
  assert.equal(paso.estado, "AWAITING_APPROVAL");
  assert.equal(orq.cancelar(r.plan.id, 2), false, "otro usuario no cancela");
  assert.equal(orq.cancelar(r.plan.id, 1), true);
  assert.equal(orq.aprobar(r.plan.id, paso.id, r.resultados[paso.id].firma, 1), false);
  for (let i = 0; i < 25; i++) await orq.procesar({ mensaje: "clima y sismos", usuario: { id: 1 }, apiKey: "", senal });
  assert.equal(getEventListeners(senal, "abort").length, 0);
  assert.equal(tasks.length, 0);
});

test("matriz: las 150 herramientas clasificadas y el documento está al día", () => {
  const filas = matriz();
  assert.equal(filas.length, 150);
  for (const f of filas) assert.ok(CLASES.includes(f.estado), `${f.id}: ${f.estado}`);
  // Una herramienta de red con efectos externos nunca se declara "sin efectos" al cancelar.
  for (const f of filas.filter((x) => x.estado === "CANCELABLE" && x.riesgo !== "READ_ONLY")) assert.match(f.resultado, /UNKNOWN_OUTCOME/, f.id);
  const doc = fs.readFileSync(new URL("../docs/performance-security/CANCELACION_HERRAMIENTAS.md", import.meta.url), "utf8");
  assert.equal(doc, markdown(filas), "regenerar con: node tests/matriz-cancelacion.mjs");
});

test("cancelar en espera de autorización: plan.cancelled una sola vez, aprobación ya concedida revocada, sin éxito posterior", async () => {
  const tasks = [];
  let reloj = 1_000_000;
  const bus = crearBusEventos();
  const eventos = [], ajenos = [];
  bus.suscribir(1, (e) => eventos.push(e));
  bus.suscribir(2, (e) => ajenos.push(e));
  const orq = crearOrquestador({ registro: crearRegistro({}), bus, ahoraMs: () => reloj, deps: {
    ...deps(), run: (sql, ...p) => { tasks.push(p); return { id: tasks.length }; }, get: () => ({ ok: 1 })
  } });
  const pedirPlan = () => orq.procesar({ mensaje: "crea una tarea para Revisar algo", usuario: { id: 1 }, apiKey: "" });
  const r = await pedirPlan();
  const paso = r.plan.pasos[0];
  const firma = r.resultados[paso.id].firma;
  assert.equal(r.estado, "AWAITING_APPROVAL");
  // Carrera aprobación → cancelación: la aprobación concedida no sobrevive a la cancelación.
  assert.equal(orq.aprobar(r.plan.id, paso.id, firma, 1), true);
  assert.equal(orq.cancelar(r.plan.id, 1), true);
  assert.equal(orq.cancelar(r.plan.id, 1), false, "segunda cancelación rechazada");
  assert.equal(orq.aprobar(r.plan.id, paso.id, firma, 1), false, "no se aprueba un plan cancelado");
  const cancelados = eventos.filter((e) => e.tipo === "plan.cancelled");
  assert.equal(cancelados.length, 1, "plan.cancelled exactamente una vez");
  assert.equal(cancelados[0].datos.planId, r.plan.id);
  assert.equal(ajenos.filter((e) => e.tipo === "plan.cancelled").length, 0, "no llega a otra cuenta");
  // Reenviar el mismo mensaje no reutiliza la aprobación revocada: pide autorización otra vez y no crea la tarea.
  const otra = await pedirPlan();
  assert.equal(otra.estado, "AWAITING_APPROVAL");
  assert.equal(tasks.length, 0, "la aprobación revocada no ejecutó la escritura");
  assert.equal(eventos.filter((e) => e.tipo === "plan.completed" && e.datos.planId === r.plan.id).length, 0, "sin éxito tras cancelar");
  // Vencimiento: una espera caducada no se cancela ni emite evento, ni se aprueba.
  reloj += 24 * 3600_000;
  const antes = eventos.length;
  assert.equal(orq.cancelar(otra.plan.id, 1), false);
  assert.equal(orq.aprobar(otra.plan.id, otra.plan.pasos[0].id, otra.resultados[otra.plan.pasos[0].id].firma, 1), false);
  assert.equal(eventos.slice(antes).filter((e) => e.tipo === "plan.cancelled").length, 0);
});
