// Fase 12.2 E: SSE con servidor temporal y cuentas sintéticas.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { servidorTemporal, cliente, dormir } from "./sse-prolongada.mjs";
import { crearBusEventos } from "../lib/intelligence/events.mjs";

let srv, c, admin, usuaria, usuariaOtra;
const esperarCierre = async (con, ms = 1500) => { for (let t = 0; t < ms && !con.cerrada; t += 50) await dormir(50); return con.cerrada; };

before(async () => {
  srv = await servidorTemporal();
  c = cliente(srv.base);
  admin = await c.entrar("Admin Sintetico", "135790");
  assert.equal((await c.pedir("POST", "/api/admin/users", { nombre: "Usuaria Sintetica", pin: "246802", role: "usuario" }, admin)).status, 201);
  usuaria = await c.entrar("Usuaria Sintetica", "246802");
  usuariaOtra = await c.entrar("Usuaria Sintetica", "246802"); // segunda sesión de la misma cuenta
});
after(() => srv?.cerrar());

test("SSE: autenticación, aislamiento por usuario y reanudación sin duplicados", async () => {
  const anonima = await c.abrirSSE("");
  assert.equal(anonima.status, 401);

  const deAdmin = await c.abrirSSE(admin);
  const deUsuaria = await c.abrirSSE(usuaria);
  assert.equal(deAdmin.status, 200);
  const r = await c.pedir("POST", "/api/intelligence/run", { mensaje: "crea una tarea para Revisar el informe" }, admin);
  const planId = (await r.json()).plan.id;
  await dormir(300);
  assert.ok(deAdmin.eventos.some((e) => e.datos.planId === planId), "el dueño recibe los eventos de su plan");
  assert.equal(deUsuaria.eventos.length, 0, "otra cuenta no recibe nada");

  const primero = deAdmin.eventos[0].id;
  const reanudada = await c.abrirSSE(admin, primero);
  await dormir(200);
  assert.deepEqual(reanudada.eventos.map((e) => e.id), deAdmin.eventos.slice(1).map((e) => e.id), "solo lo posterior al último recibido");
  const desconocida = await c.abrirSSE(admin, "id-que-no-existe");
  await dormir(200);
  assert.equal(desconocida.eventos.length, 0, "tras reiniciar no se reenvía historial viejo");
  for (const x of [deAdmin, deUsuaria, reanudada, desconocida]) x.cerrar();
  await dormir(300);
  assert.deepEqual((await srv.salud()).sse, { conexiones: 0, suscripciones: 0 }, "cerrar libera conexión y suscripción");
});

test("SSE: límite de conexiones por cuenta con Retry-After", async () => {
  const abiertas = [];
  for (let i = 0; i < 4; i++) abiertas.push(await c.abrirSSE(admin));
  assert.ok(abiertas.every((x) => x.status === 200));
  const quinta = await c.abrirSSE(admin);
  assert.equal(quinta.status, 429);
  assert.equal(quinta.headers["retry-after"], "30");
  const otraCuenta = await c.abrirSSE(usuaria);
  assert.equal(otraCuenta.status, 200, "el límite es por cuenta");
  for (const x of [...abiertas, otraCuenta]) x.cerrar();
  await dormir(300);
  assert.equal((await srv.salud()).sse.conexiones, 0);
});

test("SSE: cambiar el PIN propio corta las otras sesiones y sus eventos; restablecerlo corta todas", async () => {
  const actual = await c.abrirSSE(usuaria);
  const otra = await c.abrirSSE(usuariaOtra);
  const r = await c.pedir("POST", "/api/me/pin", { actual: "246802", pin: "975310" }, usuaria);
  assert.equal(r.status, 200);
  assert.ok(await esperarCierre(otra), "la otra sesión pierde su conexión SSE al momento");
  assert.equal(actual.cerrada, false, "la sesión que cambió el PIN sigue");
  assert.equal((await c.pedir("GET", "/api/me", null, usuariaOtra)).status, 401, "y la otra sesión ya no vale");

  assert.equal((await c.pedir("PUT", "/api/admin/users/2/pin", { pin: "864200" }, admin)).status, 200);
  assert.ok(await esperarCierre(actual), "el restablecimiento por el admin corta la conexión restante");
});

test("SSE: el logout corta la conexión de esa sesión", async () => {
  const otraAdmin = await c.entrar("Admin Sintetico", "135790");
  const con = await c.abrirSSE(otraAdmin);
  const ajena = await c.abrirSSE(admin);
  assert.equal((await c.pedir("POST", "/api/auth/logout", null, otraAdmin)).status, 200);
  assert.ok(await esperarCierre(con));
  assert.equal(ajena.cerrada, false, "otras sesiones de la misma cuenta siguen");
  ajena.cerrar();
});

test("bus: desuscribir no deja conjuntos vacíos por usuario", () => {
  const bus = crearBusEventos();
  const quitar = [1, 2, 3].map((u) => bus.suscribir(u, () => {}));
  assert.equal(bus.suscritos(), 3);
  quitar.forEach((q) => q());
  quitar[0]();
  assert.equal(bus.suscritos(), 0);
  bus.emitir(1, "x");
  assert.deepEqual(bus.listar(1, "desconocido"), []);
});

test("Fase 12.2 H: en modo solo local el servidor no pide teselas remotas para esa cuenta", async () => {
  const cuenta = await c.entrar("Admin Sintetico", "135790");
  assert.equal((await c.pedir("PUT", "/api/prefs", { aiMode: "SOLO_LOCAL" }, cuenta)).status, 200);
  const r = await c.pedir("GET", "/api/tiles/3/2/4.png", null, cuenta); // 403 antes de cualquier petición a OpenStreetMap
  assert.equal(r.status, 403);
  assert.match(await r.text(), /solo local/);
  await c.pedir("PUT", "/api/prefs", { aiMode: "AUTOMATICO" }, cuenta);
});

test("Fase 12.3: el historial se conserva al conversar, cancelar planes, reconectar y cambiar de sesión; borrar queda auditado con su origen", async () => {
  assert.equal((await c.pedir("POST", "/api/admin/users", { nombre: "Historial Sintetico", pin: "314159", role: "usuario" }, admin)).status, 201);
  const s1 = await c.entrar("Historial Sintetico", "314159");
  const historial = async (s) => (await (await c.pedir("GET", "/api/chat/history?limite=200", null, s)).json()).mensajes;
  for (const m of ["hola", "¿qué hora es?"]) assert.equal((await c.pedir("POST", "/api/chat", { mensaje: m, tipo: "text", modulo: "Núcleo" }, s1)).status, 200);
  const base = (await historial(s1)).map((m) => m.id);
  assert.ok(base.length >= 4, "pregunta y respuesta de cada turno");

  const sse = await c.abrirSSE(s1);
  const plan = (await (await c.pedir("POST", "/api/intelligence/run", { mensaje: "crea una tarea para Revisar el historial" }, s1)).json()).plan;
  await c.pedir("POST", "/api/intelligence/cancel", { planId: plan.id }, s1);
  sse.cerrar();
  const reanudada = await c.abrirSSE(s1, sse.eventos.at(-1)?.id);
  reanudada.cerrar();
  await c.pedir("POST", "/api/auth/logout", null, s1);
  const s2 = await c.entrar("Historial Sintetico", "314159");
  assert.equal((await c.pedir("DELETE", "/api/chat/history?origen=chat", null, admin)).status, 200, "otra cuenta borra lo suyo");
  const tras = (await historial(s2)).map((m) => m.id);
  assert.deepEqual(tras.slice(0, base.length), base, "mismos mensajes, mismo orden, tras cancelar, reconectar, cerrar sesión y el borrado ajeno");

  assert.equal((await c.pedir("DELETE", "/api/chat/history?origen=privacidad", null, s2)).status, 200);
  assert.equal((await historial(s2)).length, 0);
  const registros = (await (await c.pedir("GET", "/api/admin/audit", null, admin)).json()).registros.filter((r) => r.action === "historial_borrado");
  assert.deepEqual(registros.slice(0, 2).map((r) => [r.name, JSON.parse(r.meta).origen]), [["Historial Sintetico", "privacidad"], ["Admin Sintetico", "chat"]]);
});

test("Fase 12.4: el historial se conserva al aprobar una acción, interrumpir una petición y enviar en paralelo; ninguna ruta lo borra sin auditar", async () => {
  assert.equal((await c.pedir("POST", "/api/admin/users", { nombre: "Historial Paralelo", pin: "271828", role: "usuario" }, admin)).status, 201);
  const s = await c.entrar("Historial Paralelo", "271828");
  const historial = async () => (await (await c.pedir("GET", "/api/chat/history?limite=200", null, s)).json()).mensajes;
  assert.equal((await c.pedir("POST", "/api/chat", { mensaje: "hola", tipo: "text", modulo: "Núcleo" }, s)).status, 200);
  const base = (await historial()).map((m) => m.id);

  // Aprobar una acción pendiente («¿Confirmas?»).
  const intencion = (await (await c.pedir("POST", "/api/chat", { mensaje: "crea una tarea: Ensayar la demo", tipo: "text", modulo: "Núcleo" }, s)).json()).intencion;
  assert.ok(intencion?.id, "la acción pide confirmación");
  assert.equal((await c.pedir("POST", "/api/intents/aprobar", { id: intencion.id, aprobar: true }, s)).status, 200);
  // Petición interrumpida por el cliente a mitad.
  const corte = new AbortController();
  const interrumpida = fetch(`${srv.base}/api/chat`, { method: "POST", signal: corte.signal, headers: { "Content-Type": "application/json", Origin: srv.base, Cookie: s }, body: JSON.stringify({ mensaje: "plan: clima y sismos", modulo: "Núcleo" }) }).catch((e) => e.name);
  setTimeout(() => corte.abort(), 5);
  assert.equal(await interrumpida, "AbortError");
  // Envíos en paralelo (respuestas fuera de orden).
  const paralelos = await Promise.all(["uno", "dos", "tres"].map((m) => c.pedir("POST", "/api/chat", { mensaje: `mensaje ${m}`, tipo: "text", modulo: "Núcleo" }, s)));
  assert.deepEqual(paralelos.map((r) => r.status), [200, 200, 200]);
  await dormir(300);

  const tras = await historial();
  assert.deepEqual(tras.slice(0, base.length).map((m) => m.id), base, "lo anterior sigue igual y en orden");
  for (const m of ["mensaje uno", "mensaje dos", "mensaje tres", "crea una tarea: Ensayar la demo"]) {
    assert.ok(tras.some((x) => x.role === "user" && x.content === m), `falta «${m}»`);
  }
  const ids = tras.map((m) => m.id);
  assert.equal(new Set(ids).size, ids.length, "sin duplicados");
  const borrados = (await (await c.pedir("GET", "/api/admin/audit", null, admin)).json()).registros.filter((r) => r.action === "historial_borrado" && r.name === "Historial Paralelo");
  assert.equal(borrados.length, 0, "ningún borrado de esta cuenta");
});
