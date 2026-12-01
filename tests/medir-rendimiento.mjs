// Medición reproducible de SELAH (Fase 12). No forma parte de `npm test`.
// Uso: node tests/medir-rendimiento.mjs [etiqueta]  → imprime JSON en stdout.
// Copia server.mjs + lib + public a un directorio temporal (sin .env ⇒ sin claves,
// sin llamadas a proveedores) y solo consulta endpoints locales. La base real no se toca.
import "./sin-claves.mjs"; // sin credenciales reales en el servidor temporal
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "selah-medir-"));
for (const p of ["server.mjs", "lib", "public"]) fs.cpSync(path.join(raiz, p), path.join(tmp, p), { recursive: true });

const puerto = 47000 + Math.floor(Math.random() * 1000);
const BASE = `http://127.0.0.1:${puerto}`;
// Preload: expone memoryUsage y retardo del event loop por IPC sin tocar server.mjs.
const preload = `data:text/javascript,${encodeURIComponent(`
import { monitorEventLoopDelay } from "node:perf_hooks";
const h = monitorEventLoopDelay({ resolution: 10 }); h.enable();
process.on("message", (m) => {
  if (m === "reset") { h.reset(); return; }
  const mu = process.memoryUsage();
  process.send({ mem: mu, lag: { p50: h.percentile(50) / 1e6, p99: h.percentile(99) / 1e6, max: h.max / 1e6 } });
});`)}`;

const mb = (b) => +(b / 1048576).toFixed(1);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
let cookie = "";
const pedir = (metodo, ruta, cuerpo) => fetch(BASE + ruta, {
  method: metodo,
  headers: { "Content-Type": "application/json", Origin: BASE, ...(cookie ? { Cookie: cookie } : {}) },
  ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {})
});

// fetch (undici) añade ~15 ms por solicitud secuencial en Windows; se cronometra con http.get sin keep-alive.
const medirGet = (ruta, c = cookie) => new Promise((ok) => {
  const a = performance.now();
  http.get(BASE + ruta, { agent: false, headers: c ? { Cookie: c } : {} }, (res) => { res.resume(); res.on("end", () => ok({ ms: performance.now() - a, status: res.statusCode })); })
    .on("error", () => ok({ ms: performance.now() - a, status: 0 }));
});

const t0 = performance.now();
const hijo = spawn(process.execPath, ["--import", preload, "server.mjs"], {
  cwd: tmp, env: { ...process.env, PORT: String(puerto), HOST: "127.0.0.1", SELAH_DEV: "0" },
  stdio: ["ignore", "ignore", "pipe", "ipc"]
});
let stderr = ""; hijo.stderr.on("data", (d) => { stderr += d; });
const muestra = () => new Promise((r) => { hijo.once("message", r); hijo.send("muestra"); });

let inicioMs = null;
for (let i = 0; i < 400 && inicioMs === null; i++) {
  try { if ((await fetch(BASE + "/api/health")).ok) inicioMs = performance.now() - t0; } catch { await espera(20); }
}
if (inicioMs === null) { console.error(stderr); process.exit(1); }

const salida = { etiqueta: process.argv[2] || "sin-etiqueta", fecha: new Date().toISOString(),
  entorno: { node: process.version, so: `${os.type()} ${os.release()}`, cpus: os.cpus().length, ramSistemaMB: mb(os.totalmem()), ramLibreSistemaMB: mb(os.freemem()) },
  inicioServidorMs: +inicioMs.toFixed(0) };

await espera(1500);
const reposo = await muestra();
salida.memoriaReposoMB = Object.fromEntries(Object.entries(reposo.mem).map(([k, v]) => [k, mb(v)]));

// Usuario y datos sintéticos.
let r = await pedir("POST", "/api/auth/login", { nombre: "Bench Sintetico", pin: "482613" });
cookie = (r.headers.get("set-cookie") || "").split(";")[0];
for (let i = 0; i < 20; i++) await pedir("POST", "/api/moods", { score: 1 + (i % 5), energy: 1 + (i % 5), note: `nota sintetica ${i}` });
for (let i = 0; i < 20; i++) await pedir("POST", "/api/memory", { texto: `Dato sintetico numero ${i} sobre tema ${i * 7}`, confirmado: true });

const ENDPOINTS = ["/api/health", "/api/status", "/api/me", "/api/moods", "/api/memory", "/api/chat/history",
  "/api/productivity/tasks", "/api/productivity/agenda", "/api/intelligence/status", "/api/connectors/registry",
  "/api/wellness/summary", "/api/academic/summary", "/api/diagnostics", "/api/system/info"];
hijo.send("reset");
salida.endpointsMs = {};
for (const ep of ENDPOINTS) {
  const tiempos = []; let status = 0;
  for (let i = 0; i < 10; i++) { const m = await medirGet(ep); tiempos.push(m.ms); status = m.status; }
  tiempos.sort((x, y) => x - y);
  salida.endpointsMs[ep] = { status, p50: +tiempos[5].toFixed(1), max: +tiempos[9].toFixed(1) };
}

// Se espera a que se reinicie la ventana del limitador general (240/min por IP) en vez de desactivarlo.
await espera(61_000);
// Carga moderada: 5 sesiones concurrentes × 40 solicitudes a endpoints locales baratos.
const sesiones = [];
for (let s = 0; s < 5; s++) {
  await pedir("POST", "/api/admin/users", { nombre: `Carga ${"abcde"[s]}`, pin: "739104" });
  const res = await fetch(BASE + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json", Origin: BASE }, body: JSON.stringify({ nombre: `Carga ${"abcde"[s]}`, pin: "739104" }) });
  sesiones.push((res.headers.get("set-cookie") || "").split(";")[0]);
}
const lat = []; let errores = 0, limitadas = 0; const ta = performance.now();
await Promise.all(sesiones.map(async (c) => {
  for (let i = 0; i < 40; i++) {
    const ep = ["/api/moods", "/api/memory", "/api/status", "/api/productivity/tasks"][i % 4];
    const m = await medirGet(ep, c);
    if (m.status === 429) limitadas++; else if (m.status !== 200) errores++;
    lat.push(m.ms);
  }
}));
lat.sort((x, y) => x - y);
salida.carga = { sesiones: 5, solicitudes: lat.length, duracionMs: +(performance.now() - ta).toFixed(0), errores, limitadas429: limitadas,
  p50: +lat[Math.floor(lat.length * 0.5)].toFixed(1), p95: +lat[Math.floor(lat.length * 0.95)].toFixed(1), max: +lat.at(-1).toFixed(1) };

const tras = await muestra();
salida.memoriaTrasCargaMB = Object.fromEntries(Object.entries(tras.mem).map(([k, v]) => [k, mb(v)]));
salida.eventLoopMs = Object.fromEntries(Object.entries(tras.lag).map(([k, v]) => [k, +v.toFixed(1)]));

try {
  const out = execFileSync("powershell", ["-NoProfile", "-Command", `(Get-CimInstance Win32_Process -Filter "ParentProcessId=${hijo.pid}" | Measure-Object).Count`], { encoding: "utf8" });
  salida.procesosHijoVivos = Number(out.trim());
} catch { salida.procesosHijoVivos = "no medido"; }

const tam = (dir, ext) => fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(ext)).reduce((s, f) => s + fs.statSync(path.join(dir, f)).size, 0);
salida.frontendKB = { css: +(tam(path.join(raiz, "public"), ".css") / 1024).toFixed(1), js: +(tam(path.join(raiz, "public"), ".js") / 1024).toFixed(1) };

hijo.kill("SIGTERM"); await espera(500);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(JSON.stringify(salida, null, 2));
