// Fase 12.3: comportamiento del frontend con un DOM mínimo simulado (sin navegador).
import test from "node:test";
import assert from "node:assert/strict";

// MutationObserver como el real: cada asignación del atributo genera un registro, aunque el valor no cambie.
const observadores = new Set();
const dataset = new Proxy({}, {
  set(obj, clave, valor) {
    obj[clave] = valor;
    for (const o of observadores) queueMicrotask(() => o.cb([{ attributeName: `data-${clave}` }]));
    return true;
  }
});
const sinEfecto = new Proxy(() => sinEfecto, { get: () => sinEfecto });
const oyentesDoc = [];
globalThis.document = { body: { dataset }, hidden: false, addEventListener(tipo, fn) { oyentesDoc.push([tipo, fn]); }, removeEventListener() {} };
let movimientoReducido = false;
globalThis.window = { matchMedia: (q) => ({ matches: q.includes("reduced-motion") && movimientoReducido, addEventListener() {}, removeEventListener() {} }), devicePixelRatio: 1 };
globalThis.MutationObserver = class { constructor(cb) { this.cb = cb; } observe() { observadores.add(this); } disconnect() { observadores.delete(this); } };
globalThis.ResizeObserver = globalThis.IntersectionObserver = class { observe() {} disconnect() {} };
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};
const canvas = { getContext: () => sinEfecto, getBoundingClientRect: () => ({ width: 190, height: 190 }), width: 0, height: 0 };

const { crearEsfera } = await import("../public/js/sphere.js");

test("esfera: setEstado desde un observador de data-estado (vista Núcleo) no entra en bucle", async () => {
  const esfera = crearEsfera(canvas);
  let llamadas = 0;
  // Lo que hace views/nucleo.js: al cambiar data-estado, pasar el valor a la esfera.
  const obs = new MutationObserver(() => { if (++llamadas < 1000) esfera.setEstado(document.body.dataset.estado); });
  obs.observe();
  document.body.dataset.estado = "processing";
  for (let i = 0; i < 50; i++) await Promise.resolve();
  assert.ok(llamadas <= 2, `${llamadas} reacciones a un solo cambio de estado (antes: infinitas, la pestaña se congelaba)`);
  assert.equal(esfera.estado, "processing");
  esfera.setEstado("success");
  assert.equal(document.body.dataset.estado, "success", "setEstado sigue cambiando el estado cuando es distinto");
  obs.disconnect();
  esfera.destruir();
});

test("esfera: con movimiento reducido se crea sin error y pinta un cuadro quieto por estado", () => {
  movimientoReducido = true;
  let trazos = 0;
  const ctx = new Proxy(() => {}, { get: (_, k) => (k === "stroke" ? () => { trazos++; } : sinEfecto) });
  const esfera = crearEsfera({ ...canvas, getContext: () => ctx }); // antes: ReferenceError (ancho antes de inicializar)
  assert.ok(trazos > 0, "cuadro inicial");
  const antes = trazos;
  esfera.setEstado("error");
  assert.equal(esfera.estado, "error");
  assert.ok(trazos > antes, "repinta al cambiar de estado");
  esfera.destruir();
  movimientoReducido = false;
});

test("Fase 13: protocolo de presentación — 7 etapas, activable por texto y voz, acciones solo por clic y la app con confirmación", async () => {
  const fs = await import("node:fs");
  const fuente = fs.readFileSync(new URL("../public/js/protocolo.js", import.meta.url), "utf8");
  const etapas = fuente.match(/const ETAPAS = \[([\s\S]*?)\n\];/)[1].match(/\{ id: "/g);
  assert.equal(etapas.length, 7);
  const patron = new RegExp(fuente.match(/PATRON_PROTOCOLO = \/(.+)\/;/)[1]);
  assert.ok(patron.test("selah, inicia el protocolo de presentacion"));
  // Las acciones solo se invocan desde el manejador de clic de su botón.
  assert.equal(fuente.match(/acciones\[/g).length, 1);
  assert.match(fuente, /addEventListener\("click", \(\) => \{\s*pausar\(true\);[\s\S]{0,140}acciones\[b\.dataset\.accion\]/);
  assert.match(fuente, /calculadora: async \(\) => \{\s*if \(!\(await confirmar\(/, "abrir una aplicación pide confirmación");
  const app = fs.readFileSync(new URL("../public/js/app.js", import.meta.url), "utf8");
  assert.equal(app.match(/PATRON_PROTOCOLO\.test/g).length, 2, "voz (interpretarOrden) y texto (enviarMensaje)");
});

test("api(): una escritura lanzada desde un clic deshabilita su botón hasta responder (doble clic no duplica)", async () => {
  const { api } = await import("../public/js/core.js");
  let responder;
  const fetchReal = globalThis.fetch;
  globalThis.fetch = () => new Promise((ok) => { responder = () => ok(new Response("{}", { headers: { "content-type": "application/json" } })); });
  const boton = { disabled: false };
  for (const [tipo, fn] of oyentesDoc) if (tipo === "click") fn({ target: { closest: () => boton } });
  const peticion = api("/api/tasks", { method: "POST", body: {} });
  assert.equal(boton.disabled, true, "bloqueado mientras la escritura está en curso");
  responder(); await peticion;
  assert.equal(boton.disabled, false, "se libera al responder");
  await new Promise((r) => setTimeout(r));
  api("/api/x", { method: "POST", body: {} }); // sin clic reciente: no toca ningún botón
  assert.equal(boton.disabled, false);
  responder(); globalThis.fetch = fetchReal;
});

test("PWA: el service worker precarga todos los módulos y archivos que existen, y nunca guarda /api/", async () => {
  const fs = await import("node:fs");
  const sw = fs.readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
  const lista = JSON.parse(sw.match(/const ESTATICOS = (\[[\s\S]*?\]);/)[1]);
  const modulos = fs.readdirSync(new URL("../public/js", import.meta.url), { recursive: true })
    .filter((f) => f.endsWith(".js")).map((f) => `/js/${f.replaceAll("\\", "/")}`);
  for (const m of modulos) assert.ok(lista.includes(m), `${m} en la precarga (si falta, offline carga una versión vieja o nada)`);
  for (const r of lista) if (r !== "/") assert.ok(fs.existsSync(new URL(`../public${r}`, import.meta.url)), `${r} existe (addAll falla entero si uno no existe)`);
  assert.ok(lista.every((r) => !r.startsWith("/api/")));
  assert.match(sw, /if \(url\.pathname\.startsWith\("\/api\/"\)\) return;/);
});

test("pruebas sin credenciales reales: ni el proceso de prueba ni los servidores temporales ven claves de proveedores", async () => {
  const { execFileSync } = await import("node:child_process");
  for (const nombre of ["OPENAI_API_KEY", "GEMINI_API_KEY", "ANTHROPIC_API_KEY", "ELEVENLABS_API_KEY", "GITHUB_TOKEN"]) {
    assert.equal(process.env[nombre] ?? "", "", `${nombre} vacía (falta --import ./tests/sin-claves.mjs)`);
  }
  // Un hijo lanzado como los servidores temporales ({ ...process.env }) tampoco las ve.
  const hijo = execFileSync(process.execPath, ["-e", "process.stdout.write(Object.entries(process.env).filter(([k,v])=>/(KEY|TOKEN|SECRET)/i.test(k)&&v).map(([k])=>k).join(','))"], { env: { ...process.env } }).toString();
  assert.equal(hijo, "", `el hijo ve: ${hijo}`);
});

test("frontend: ningún módulo itera $() (un solo elemento) donde hace falta $$() (lista)", async () => {
  const fs = await import("node:fs");
  const dir = new URL("../public/js/", import.meta.url);
  const archivos = fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(".js"));
  const malos = archivos.filter((f) => /for \(const \w+ of \$\(/.test(fs.readFileSync(new URL(f.replaceAll("\\", "/"), dir), "utf8")));
  assert.deepEqual(malos, []);
});

test("4.1 consola: etiqueta todos los estados reales, sin segundo SSE ni micrófono automático", async () => {
  const fs = await import("node:fs");
  const { ESTADOS } = await import("../public/js/estados.js");
  const { ETIQUETAS, flotanteDisponible } = await import("../public/js/consola.js");
  for (const e of ESTADOS) assert.ok(ETIQUETAS[e.toLowerCase()], `etiqueta para ${e}`);
  assert.equal(flotanteDisponible(), false, "sin Document PiP no se ofrece ventana flotante");
  const js = fs.readdirSync(new URL("../public/js", import.meta.url), { recursive: true }).filter((f) => f.endsWith(".js"))
    .map((f) => fs.readFileSync(new URL(`../public/js/${f.replaceAll("\\", "/")}`, import.meta.url), "utf8")).join("\n");
  assert.equal(js.match(/new EventSource\(/g).length, 1, "una sola conexión SSE por pestaña");
  const consola = fs.readFileSync(new URL("../public/js/consola.js", import.meta.url), "utf8");
  assert.equal(consola.match(/alternarVoz/g).length, 1, "el micrófono solo se abre desde el botón");
  assert.ok(!/iniciarEscucha|getUserMedia/.test(consola));
});
