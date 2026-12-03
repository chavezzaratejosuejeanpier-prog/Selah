// Fase 12.2 D: supervisor con servidores y procesos de prueba (copia temporal, puertos aleatorios, sin .env).
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { iniciarSupervisor, tomarBloqueo, rutaBloqueo, pedirApagado } from "../supervisor.mjs";

const raizProyecto = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const temporales = [];
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const vivo = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
after(() => { for (const d of temporales) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 }); });

function copia() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "selah-sup-"));
  temporales.push(d);
  for (const f of ["server.mjs", "supervisor.mjs"]) fs.cpSync(path.join(raizProyecto, f), path.join(d, f));
  for (const c of ["lib", "public"]) fs.cpSync(path.join(raizProyecto, c), path.join(d, c), { recursive: true });
  return d;
}
const puertoLibre = () => new Promise((r) => { const s = net.createServer().listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
async function esperar(cond, ms = 20_000) {
  const fin = Date.now() + ms;
  while (Date.now() < fin) { const v = await cond(); if (v) return v; await dormir(150); }
  throw new Error("tiempo agotado esperando la condición");
}
const salud = (puerto) => fetch(`http://127.0.0.1:${puerto}/api/health`, { signal: AbortSignal.timeout(1500) }).then((r) => r.json()).catch(() => null);

test("bloqueo de instancia: duplicado rechazado, bloqueo obsoleto recuperado, canal ajeno respetado", async () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "selah-lock-"));
  temporales.push(raiz);
  const a = await tomarBloqueo(raiz);
  assert.equal(a.ok, true);
  const b = await tomarBloqueo(raiz);
  assert.deepEqual([b.ok, b.motivo], [false, "otro supervisor activo"]);
  await a.liberar();
  const c = await tomarBloqueo(raiz);
  assert.equal(c.ok, true, "liberado ordenadamente");
  await c.liberar();

  // Supervisor que muere de golpe (SIGKILL): su bloqueo no impide arrancar otro.
  const url = new URL("../supervisor.mjs", import.meta.url).href;
  const muerto = spawn(process.execPath, ["--input-type=module", "-e",
    `const { tomarBloqueo } = await import(${JSON.stringify(url)}); await tomarBloqueo(${JSON.stringify(raiz)}); console.log("listo"); setInterval(() => {}, 1000);`],
  { stdio: ["ignore", "pipe", "inherit"] });
  await new Promise((r) => muerto.stdout.once("data", r));
  assert.equal((await tomarBloqueo(raiz)).ok, false, "vivo: rechazado");
  muerto.kill("SIGKILL");
  await new Promise((r) => muerto.once("exit", r));
  const d = await tomarBloqueo(raiz);
  assert.equal(d.ok, true, "bloqueo obsoleto recuperado");
  await d.liberar();

  // Un proceso ajeno que ocupa el canal no se confunde con un supervisor ni se le quita el canal.
  const ajeno = net.createServer((s) => s.end("hola\n"));
  await new Promise((r) => ajeno.listen(rutaBloqueo(raiz), r));
  const e = await tomarBloqueo(raiz);
  assert.deepEqual([e.ok, e.motivo], [false, "canal ocupado por otro proceso"]);
  assert.equal(ajeno.listening, true);
  await new Promise((r) => ajeno.close(r));
});

test("supervisor: identidad en health, reinicio con backoff, apagado ordenado y sin duplicados", async () => {
  const raiz = copia();
  const puerto = await puertoLibre();
  process.env.PORT = String(puerto);
  process.env.HOST = "127.0.0.1";
  const lineas = [];
  const sup = await iniciarSupervisor({ raiz, escribir: (l) => lineas.push(l), verificarSalud: false, senales: false, stdio: "ignore" });
  assert.equal(sup.ok, true);
  try {
    const duplicado = await iniciarSupervisor({ raiz, escribir: (l) => lineas.push(l), verificarSalud: false, senales: false, stdio: "ignore" });
    assert.deepEqual([duplicado.ok, duplicado.motivo], [false, "otro supervisor activo"]);

    await esperar(async () => (await salud(puerto))?.instancia === sup.instancia);
    const primero = sup.hijo();
    primero.kill("SIGKILL");
    await esperar(() => sup.hijo() !== primero && sup.hijo().pid);
    await esperar(async () => (await salud(puerto))?.instancia === sup.instancia);
    assert.ok(lineas.some((l) => /reinicio en 2000 ms/.test(l)), lineas.join("\n"));
    await sup.revisarSalud(); // el watchdog reconoce a su propio hijo por la instancia
    assert.ok(!lineas.some((l) => /health falló/.test(l)), lineas.join("\n"));
  } finally {
    const ultimo = sup.hijo();
    const t0 = Date.now();
    await sup.detener();
    assert.notEqual(ultimo.exitCode, null);
    assert.ok(Date.now() - t0 < 5000, "cerró por IPC sin llegar al SIGKILL de respaldo");
    assert.equal(vivo(ultimo.pid), false);
    assert.ok(!lineas.some((l) => /se fuerza/.test(l)), lineas.join("\n"));
  }
  const otra = await tomarBloqueo(raiz);
  assert.equal(otra.ok, true, "el bloqueo se liberó al detener");
  await otra.liberar();
});

test("puerto ocupado por otro proceso: no se finaliza ni se reintenta en bucle", async () => {
  const raiz = copia();
  const puerto = await puertoLibre();
  process.env.PORT = String(puerto);
  const ajeno = http.createServer((q, s) => s.end(JSON.stringify({ estado: "ok", nombre: "SELAH" })));
  await new Promise((r) => ajeno.listen(puerto, "127.0.0.1", r));
  const lineas = [];
  const sup = await iniciarSupervisor({ raiz, escribir: (l) => lineas.push(l), verificarSalud: false, senales: false, stdio: "ignore" });
  try {
    await esperar(() => lineas.some((l) => /está ocupado por otro proceso; no se finaliza/.test(l)));
    assert.equal(sup.hijo().exitCode, 3);
    assert.ok(lineas.some((l) => /Reintento en 30000 ms/.test(l)), "sin bucle rápido de reinicios");
    assert.equal(ajeno.listening, true, "el proceso ajeno sigue intacto");
  } finally {
    await sup.detener();
    await new Promise((r) => ajeno.close(r));
  }
});

test("supervisor que muere de golpe no deja un servidor huérfano", async () => {
  const raiz = copia();
  const puerto = await puertoLibre();
  const sup = spawn(process.execPath, ["supervisor.mjs"], { cwd: raiz, env: { ...process.env, PORT: String(puerto), HOST: "127.0.0.1" }, stdio: ["ignore", "pipe", "inherit"] });
  let salida = "";
  sup.stdout.on("data", (d) => { salida += d; });
  const pid = Number(await esperar(() => salida.match(/proceso iniciado \(pid (\d+)\)/)?.[1]));
  await esperar(async () => (await salud(puerto))?.estado === "ok");
  sup.kill("SIGKILL");
  await esperar(() => !vivo(pid), 10_000);
  assert.equal(await salud(puerto), null, "nadie quedó escuchando");
});

test("detener.cmd: «apagar» por el canal cierra solo la instancia de esa carpeta", async () => {
  const raiz = copia();
  const puerto = await puertoLibre();
  process.env.PORT = String(puerto);
  process.env.HOST = "127.0.0.1";
  const sup = await iniciarSupervisor({ raiz, escribir: () => {}, verificarSalud: false, senales: false, stdio: "ignore" });
  assert.equal(sup.ok, true);
  await esperar(async () => (await salud(puerto))?.instancia === sup.instancia);
  const hijo = sup.hijo();
  assert.equal(await pedirApagado(fs.mkdtempSync(path.join(os.tmpdir(), "selah-otra-"))), false, "otra carpeta: nada que apagar");
  assert.equal(await pedirApagado(raiz), true);
  await esperar(() => hijo.exitCode !== null);
  await esperar(async () => (await tomarBloqueo(raiz).then(async (b) => { if (b.ok) await b.liberar(); return b.ok; })));
  assert.equal(await pedirApagado(raiz), false, "ya apagado");
});
