// Pruebas HTTP del Intelligence Core con servidor efímero y base temporal.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const temporal = fs.mkdtempSync(path.join(os.tmpdir(), "selah-ic-http-"));
const puerto = 52000 + Math.floor(Math.random() * 400);
const BASE = `http://127.0.0.1:${puerto}`;
let servidor = null;
let salida = "";
let cookie = "";
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

async function pedir(metodo, ruta, cuerpo, cabeceras = {}) {
  return fetch(BASE + ruta, {
    method: metodo,
    headers: { "Content-Type": "application/json", Origin: BASE, ...(cookie ? { Cookie: cookie } : {}), ...cabeceras },
    ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {})
  });
}

before(async () => {
  for (const d of ["server.mjs", "lib", "public"]) fs.cpSync(path.join(raiz, d), path.join(temporal, d), { recursive: true });
  servidor = spawn(process.execPath, ["server.mjs"], {
    cwd: temporal,
    env: { ...process.env, PORT: String(puerto), HOST: "127.0.0.1", SELAH_DEV: "0", GEMINI_API_KEY: "", AI_API_KEY: "" },
    stdio: ["ignore", "pipe", "pipe"]
  });
  servidor.stdout.on("data", (t) => { salida += t.toString(); });
  servidor.stderr.on("data", (t) => { salida += t.toString(); });
  let listo = false;
  for (let i = 0; i < 100 && !listo; i++) {
    await esperar(100);
    try { listo = (await fetch(BASE + "/api/health")).ok; } catch {}
  }
  assert.ok(listo, `Servidor no arrancó:\n${salida}`);
  const r = await pedir("POST", "/api/auth/login", { nombre: "Ana Prueba", pin: "123456" });
  assert.equal(r.status, 200);
  cookie = (r.headers.get("set-cookie") || "").split(";")[0];
});

after(async () => {
  if (servidor && servidor.exitCode === null) servidor.kill("SIGTERM");
  for (let i = 0; i < 30 && servidor && servidor.exitCode === null; i++) await esperar(100);
  for (let i = 0; i < 5; i++) {
    try { fs.rmSync(temporal, { recursive: true, force: true }); return; } catch { await esperar(300); }
  }
});

test("estado del core expone herramientas reales y límites", async () => {
  const r = await pedir("GET", "/api/intelligence/status");
  assert.equal(r.status, 200);
  const d = await r.json();
  assert.equal(d.ok, true);
  assert.ok(d.total >= 30);
  assert.equal(d.limites.maxPasos, 8);
  assert.equal(d.limites.maxLlamadas, 12);
  assert.ok(d.herramientas.some((h) => h.id === "get_weather" && h.disponible));
  assert.ok(d.herramientas.some((h) => h.id === "create_calendar_event" && !h.disponible));
});

test("plan local con datos locales y verificación", async () => {
  const r = await pedir("POST", "/api/intelligence/run", { mensaje: "mis metas y mi progreso académico" });
  assert.equal(r.status, 200);
  const d = await r.json();
  assert.equal(d.orchestrado ?? true, true);
  assert.ok(d.plan);
  assert.equal(d.plan.pasos.length, 2);
  assert.ok(d.metricas?.duracionMs >= 0);
  assert.match(d.respuesta, /SQLite local|completado|verificado/);
});

test("el chat conserva la ruta simple y orquesta objetivos compuestos", async () => {
  const simple = await pedir("POST", "/api/chat", { mensaje: "hola" });
  assert.equal(simple.status, 200);
  const ds = await simple.json();
  assert.notEqual(ds.orchestrado, true);
  const compuesto = await pedir("POST", "/api/chat", { mensaje: "mis metas y mi progreso académico" });
  assert.equal(compuesto.status, 200);
  const dc = await compuesto.json();
  assert.equal(dc.orchestrado, true);
  assert.ok(dc.plan?.id);
});

test("aprobaciones y cancelaciones inválidas se rechazan", async () => {
  assert.equal((await pedir("POST", "/api/intelligence/approve", { planId: "no", stepId: "no", firma: "no" })).status, 400);
  assert.equal((await pedir("POST", "/api/intelligence/cancel", { planId: "no" })).status, 400);
  assert.equal((await pedir("GET", "/api/diagnostics")).status, 200);
});
