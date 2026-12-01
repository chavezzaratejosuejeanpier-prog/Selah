// Pruebas HTTP de roles con servidor efímero y base temporal.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const temporal = fs.mkdtempSync(path.join(os.tmpdir(), "selah-roles-"));
const puerto = 48000 + Math.floor(Math.random() * 500);
const BASE = `http://127.0.0.1:${puerto}`;
let servidor = null;
let salida = "";
let adminCookie = "";
let invitadoCookie = "";
let idInvitado = null;

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

async function pedir(metodo, ruta, cuerpo, cookie = "") {
  return fetch(BASE + ruta, {
    method: metodo,
    headers: { "Content-Type": "application/json", Origin: BASE, ...(cookie ? { Cookie: cookie } : {}) },
    ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {})
  });
}

before(async () => {
  for (const d of ["server.mjs", "lib", "public"]) {
    fs.cpSync(path.join(raiz, d), path.join(temporal, d), { recursive: true });
  }
  servidor = spawn(process.execPath, ["server.mjs"], {
    cwd: temporal,
    env: { ...process.env, PORT: String(puerto), HOST: "127.0.0.1", SELAH_DEV: "0" },
    stdio: ["ignore", "pipe", "pipe"]
  });
  servidor.stdout.on("data", (t) => { salida += t.toString(); });
  servidor.stderr.on("data", (t) => { salida += t.toString(); });
  let listo = false;
  for (let i = 0; i < 100 && !listo; i++) {
    await esperar(100);
    try { listo = (await fetch(BASE + "/api/health")).ok; } catch {}
  }
  assert.ok(listo, `Servidor de pruebas no arrancó:\n${salida}`);

  let r = await pedir("POST", "/api/auth/login", { nombre: "Ana Prueba", pin: "123456" });
  assert.equal(r.status, 200);
  adminCookie = (r.headers.get("set-cookie") || "").split(";")[0];

  // Registro público deshabilitado: el admin crea la cuenta con PIN y luego la persona entra.
  r = await pedir("POST", "/api/admin/users", { nombre: "Beto Prueba", pin: "654321" }, adminCookie);
  assert.equal(r.status, 201);
  r = await pedir("POST", "/api/auth/login", { nombre: "Beto Prueba", pin: "654321" });
  assert.equal(r.status, 200);
  invitadoCookie = (r.headers.get("set-cookie") || "").split(";")[0];

  const usuarios = await (await pedir("GET", "/api/admin/users", null, adminCookie)).json();
  idInvitado = usuarios.usuarios.find((u) => u.name === "Beto Prueba").id;
  r = await pedir("PATCH", `/api/admin/users/${idInvitado}`, { role: "invitado" }, adminCookie);
  assert.equal(r.status, 200);
});

after(async () => {
  if (servidor && servidor.exitCode === null) servidor.kill("SIGTERM");
  for (let i = 0; i < 30 && servidor && servidor.exitCode === null; i++) await esperar(100);
  for (let i = 0; i < 5; i++) {
    try { fs.rmSync(temporal, { recursive: true, force: true }); return; } catch { await esperar(300); }
  }
});

test("el invitado recibe capacidades restringidas y no puede escribir", async () => {
  const r = await pedir("GET", "/api/me", null, invitadoCookie);
  assert.equal(r.status, 200);
  const datos = await r.json();
  assert.equal(datos.usuario.rol, "invitado");
  assert.equal(datos.capacidades.escribir, false);
  assert.equal(datos.capacidades.administrar, false);
  assert.equal(datos.capacidades.chat, false);
});

test("llamadas directas a la API con rol insuficiente son rechazadas", async () => {
  assert.equal((await pedir("POST", "/api/tasks", { title: "no permitido" }, invitadoCookie)).status, 403);
  assert.equal((await pedir("POST", "/api/memory", { texto: "no permitido" }, invitadoCookie)).status, 403);
  assert.equal((await pedir("POST", "/api/chat", { mensaje: "hola" }, invitadoCookie)).status, 403);
  assert.equal((await pedir("GET", "/api/admin/audit", null, invitadoCookie)).status, 403);
  assert.equal((await pedir("GET", "/api/admin/users", null, invitadoCookie)).status, 403);
  assert.equal((await pedir("GET", "/api/diagnostics", null, invitadoCookie)).status, 403);
  assert.equal((await pedir("GET", "/api/reports/export", null, invitadoCookie)).status, 403);
});

test("el invitado sí puede leer y cerrar sesión", async () => {
  assert.equal((await pedir("GET", "/api/tasks", null, invitadoCookie)).status, 200);
  assert.equal((await pedir("GET", "/api/notes", null, invitadoCookie)).status, 200);
  assert.equal((await pedir("POST", "/api/auth/logout", {}, invitadoCookie)).status, 200);
});

test("el administrador puede escribir y ver el diagnóstico real", async () => {
  assert.equal((await pedir("POST", "/api/tasks", { title: "permitido" }, adminCookie)).status, 201);
  const r = await pedir("GET", "/api/diagnostics", null, adminCookie);
  assert.equal(r.status, 200);
  const datos = await r.json();
  assert.ok(datos.servidor.version);
  assert.equal(datos.modulos.total, 15);
  assert.equal(datos.modulos.rutas, 54);
  assert.ok(datos.proveedores.length >= 14);
  assert.equal(datos.comprobacionPrevia.length >= 5, true);
  assert.equal(datos.errores.length <= 20, true);
});
