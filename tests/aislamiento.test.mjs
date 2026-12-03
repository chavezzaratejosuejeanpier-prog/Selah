// Aislamiento de las pruebas (tests/sin-claves.mjs): sin credenciales heredadas, sin .env real, sin red externa.
// Estas pruebas fallan si `npm test` deja de cargar la precarga. Solo se registran nombres y booleanos, nunca valores.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import https from "node:https";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FICTICIAS = {
  OPENAI_API_KEY: "sk-ficticia-prueba", GEMINI_API_KEY: "ficticia", ANTHROPIC_API_KEY: "ficticia",
  GITHUB_TOKEN: "ficticia", ELEVENLABS_API_KEY: "ficticia", TELEGRAM_BOT_TOKEN: "ficticia",
  GOOGLE_APPLICATION_CREDENTIALS: "C:/ficticia.json", PROVEEDOR_NUEVO_DESCONOCIDO: "ficticia",
  SELAH_CLAVE_SECRET: "ficticia"
};
const DESTINO_EXTERNO = "203.0.113.10"; // TEST-NET-3: nunca enrutable; además lo corta la barrera antes del DNS/TCP

// Sin barrera, las pruebas de red saldrían de verdad: se aborta antes de cualquier petición.
const exigirBarrera = () => assert.equal(globalThis[Symbol.for("selah.barreraRed")], true, "falta --import ./tests/sin-claves.mjs: no se hace ninguna petición");

// Ejecuta un hijo con la precarga y las credenciales ficticias en el entorno padre; el hijo lanza a su vez un nieto
// con { ...process.env } (como los servidores temporales) y ambos informan qué nombres ficticios ven.
const VER = `const n=${JSON.stringify(Object.keys(FICTICIAS))}.filter(k=>process.env[k]);`;
function hijo(codigo) {
  return execFileSync(process.execPath, ["--import", "./tests/sin-claves.mjs", "--input-type=module", "-e", codigo], {
    cwd: raiz, env: { ...process.env, ...FICTICIAS }, encoding: "utf8"
  }).trim();
}

test("aislamiento: ni el hijo ni el nieto reciben credenciales (conocidas, de SELAH_ ni desconocidas)", () => {
  const salida = JSON.parse(hijo(`${VER}
import { execFileSync, spawnSync } from "node:child_process";
    const nieto = execFileSync(process.execPath, ["-e", ${JSON.stringify(`${VER} process.stdout.write(JSON.stringify({ n, precarga: (process.env.NODE_OPTIONS||"").includes("sin-claves.mjs") }))`)}], { env: { ...process.env } }).toString();
    process.stdout.write(JSON.stringify({ n, nieto: JSON.parse(nieto) }));`));
  assert.deepEqual(salida.n, [], "el hijo ve credenciales");
  assert.deepEqual(salida.nieto.n, [], "el nieto ve credenciales");
  assert.equal(salida.nieto.precarga, true, "la precarga no se propaga a los nietos");
});

test("aislamiento: el cargador de .env no lee el archivo real", () => {
  const r = JSON.parse(hijo(`import { cargarEnv } from "./lib/env.mjs";
    const antes = Object.keys(process.env).length; const r = cargarEnv(process.cwd());
    process.stdout.write(JSON.stringify({ cargadas: r.cargadas, iguales: Object.keys(process.env).length === antes }));`));
  assert.deepEqual(r, { cargadas: 0, iguales: true });
  // Y este mismo proceso de prueba tampoco tiene claves.
  for (const k of Object.keys(FICTICIAS)) assert.equal(process.env[k] ?? "", "", `${k} presente en el proceso de prueba`);
});

test("SELAH_DEV no puede exponerse fuera de loopback", () => {
  const r = spawnSync(process.execPath, ["--import", "./tests/sin-claves.mjs", "server.mjs"], {
    cwd: raiz,
    env: { ...process.env, HOST: "0.0.0.0", SELAH_DEV: "1", PORT: "0" },
    encoding: "utf8",
    timeout: 5000
  });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr || "", /loopback/);
});

test("aislamiento de red: fetch, http, https y redirecciones a destinos externos fallan; loopback funciona", async (t) => {
  exigirBarrera();
  const bloqueado = (p) => p.then(() => "salió", (e) => e.code ?? e.cause?.code ?? e.message);
  const servidor = http.createServer((req, res) => {
    if (req.url === "/redirige") { res.writeHead(302, { location: `http://${DESTINO_EXTERNO}/` }); return res.end(); }
    res.end("ok-local");
  });
  await new Promise((r) => servidor.listen(0, "127.0.0.1", r));
  t.after(() => servidor.close());
  const local = `http://127.0.0.1:${servidor.address().port}`;

  assert.equal(await (await fetch(`${local}/`)).text(), "ok-local", "loopback legítimo");
  assert.equal(await bloqueado(fetch(`http://${DESTINO_EXTERNO}/`)), "SELAH_RED_BLOQUEADA");
  assert.equal(await bloqueado(fetch("https://api.openai.com/v1/models")), "SELAH_RED_BLOQUEADA");
  assert.equal(await bloqueado(fetch(`${local}/redirige`)), "SELAH_RED_BLOQUEADA", "redirección hacia fuera");
  const pedir = (mod, url) => new Promise((ok, mal) => mod.get(url, ok).on("error", mal));
  assert.equal(await bloqueado(pedir(http, `http://${DESTINO_EXTERNO}/`)), "SELAH_RED_BLOQUEADA");
  assert.equal(await bloqueado(pedir(https, "https://generativelanguage.googleapis.com/")), "SELAH_RED_BLOQUEADA");
  if (typeof WebSocket === "function") {
    const ws = await new Promise((ok) => { const s = new WebSocket(`ws://${DESTINO_EXTERNO}/`); s.onerror = () => ok("bloqueado"); s.onopen = () => ok("salió"); });
    assert.equal(ws, "bloqueado", "WebSocket externo");
  }
  // Un proceso hijo lanzado sin --import explícito (como un servidor temporal) hereda la barrera por NODE_OPTIONS.
  const enHijo = execFileSync(process.execPath, ["-e", `fetch("http://${DESTINO_EXTERNO}/").then(()=>process.stdout.write("salió"),(e)=>process.stdout.write(String(e.cause?.code)))`], { env: { ...process.env } }).toString();
  assert.equal(enHijo, "SELAH_RED_BLOQUEADA");
});

test("aislamiento: un proveedor simulado funciona y uno real con clave ficticia cae al núcleo local", async (t) => {
  exigirBarrera();
  const { responderIA } = await import("../lib/providers.mjs");
  const original = globalThis.fetch;
  process.env.OPENAI_API_KEY = "sk-ficticia-prueba";
  t.after(() => { globalThis.fetch = original; process.env.OPENAI_API_KEY = ""; });
  // Sin simulación: la barrera corta la llamada y SELAH responde en local.
  const real = await responderIA({ mensaje: "hola", nombre: "Prueba" });
  assert.equal(real.proveedor, "local");
  assert.match(real.errores.join(" "), /openai:/);
  // Con proveedor simulado (fetch sustituido): respuesta del simulador.
  let destino = null;
  globalThis.fetch = async (url, op) => { destino = { url: String(url), auth: Boolean(op?.headers?.authorization) }; return new Response(JSON.stringify({ choices: [{ message: { content: "respuesta simulada" } }] }), { headers: { "content-type": "application/json" } }); };
  const simulado = await responderIA({ mensaje: "hola", nombre: "Prueba" });
  assert.equal(simulado.texto, "respuesta simulada");
  assert.equal(simulado.proveedor, "openai");
  assert.deepEqual(destino, { url: "https://api.openai.com/v1/chat/completions", auth: true });
});
