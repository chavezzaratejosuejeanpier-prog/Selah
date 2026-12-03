// Fase 12.1 · Autenticación endurecida contra un servidor temporal real (base temporal, sin .env, sin red).
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const servidores = [];

async function levantar(dev) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "selah-auth-"));
  for (const p of ["server.mjs", "lib", "public"]) fs.cpSync(path.join(raiz, p), path.join(dir, p), { recursive: true });
  const puerto = 45000 + Math.floor(Math.random() * 900);
  const base = `http://127.0.0.1:${puerto}`;
  const hijo = spawn(process.execPath, ["server.mjs"], {
    cwd: dir, env: { ...process.env, PORT: String(puerto), HOST: "127.0.0.1", SELAH_DEV: dev ? "1" : "0" }, stdio: "ignore"
  });
  servidores.push({ hijo, dir });
  for (let i = 0; i < 80; i++) { await esperar(100); try { if ((await fetch(base + "/api/health")).ok) break; } catch {} }
  const pedir = async (metodo, ruta, cuerpo, cookie) => {
    const r = await fetch(base + ruta, {
      method: metodo,
      headers: { "Content-Type": "application/json", Origin: base, ...(cookie ? { Cookie: cookie } : {}) },
      ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {})
    });
    const datos = await r.json().catch(() => ({}));
    return { status: r.status, datos, cookie: (r.headers.get("set-cookie") || "").split(";")[0] };
  };
  return { pedir, base, db: () => new DatabaseSync(path.join(dir, "selah.db")) };
}

after(async () => {
  for (const { hijo, dir } of servidores) {
    hijo.kill("SIGTERM");
    for (let i = 0; i < 20 && hijo.exitCode === null; i++) await esperar(100);
    for (let i = 0; i < 5; i++) { try { fs.rmSync(dir, { recursive: true, force: true }); break; } catch { await esperar(300); } }
  }
});

test("autenticación: alta inicial, registro cerrado, apropiación, recuperación, sesiones y aislamiento", async () => {
  const { pedir, db } = await levantar(false);

  // Creación inicial: PIN obligatorio de 6–8 dígitos.
  assert.equal((await pedir("POST", "/api/auth/login", { nombre: "Ana Admin" })).datos.codigo, "PIN_REQUERIDO");
  assert.equal((await pedir("POST", "/api/auth/login", { nombre: "Ana Admin", pin: "1234" })).datos.codigo, "PIN_REQUERIDO");
  const admin = await pedir("POST", "/api/auth/login", { nombre: "Ana Admin", pin: "246813" });
  assert.equal(admin.status, 200);
  assert.equal(admin.datos.usuario.rol, "admin");
  const adminCookie = admin.cookie;

  // Registro posterior deshabilitado: nombre desconocido no crea cuenta, con o sin PIN, y responde igual que un PIN malo.
  const desconocido = [];
  for (const cuerpo of [{ nombre: "Intruso Nuevo" }, { nombre: "Intruso Nuevo", pin: "111111" }]) {
    const r = await pedir("POST", "/api/auth/login", cuerpo);
    assert.equal(r.status, 403);
    assert.equal(r.datos.codigo, "PIN_INCORRECTO");
    desconocido.push(r.datos);
  }
  const base = db();
  assert.equal(base.prepare("SELECT COUNT(*) AS c FROM users").get().c, 1);

  // Cuenta heredada sin PIN (creada por versiones anteriores): un visitante no puede entrar ni fijarle PIN,
  // y la respuesta es idéntica a la de un nombre inexistente (Fase 12.2: antes PIN_NO_CONFIGURADO la delataba).
  base.prepare("INSERT INTO users (name, name_key, role, pin_hash, created_at) VALUES ('Beto Antiguo', 'beto antiguo', 'usuario', NULL, '2026-01-01')").run();
  const idBeto = base.prepare("SELECT id FROM users WHERE name_key = 'beto antiguo'").get().id;
  for (const [i, cuerpo] of [{ nombre: "Beto Antiguo" }, { nombre: "Beto Antiguo", pin: "999999" }].entries()) {
    const r = await pedir("POST", "/api/auth/login", cuerpo);
    assert.equal(r.status, 403);
    assert.deepEqual(r.datos, desconocido[i]);
  }
  assert.equal(base.prepare("SELECT pin_hash FROM users WHERE id = ?").get(idBeto).pin_hash, null, "el visitante no fijó PIN");

  // Solo el admin crea cuentas o asigna PIN; un no admin recibe 403.
  assert.equal((await pedir("POST", "/api/admin/users", { nombre: "Caro Nueva", pin: "1234" }, adminCookie)).status, 400, "PIN corto rechazado");
  assert.equal((await pedir("POST", "/api/admin/users", { nombre: "Caro Nueva", pin: "135790" }, adminCookie)).status, 201);
  assert.equal((await pedir("POST", "/api/admin/users", { nombre: "Caro Nueva", pin: "135790" }, adminCookie)).status, 409);
  const caro = await pedir("POST", "/api/auth/login", { nombre: "Caro Nueva", pin: "135790" });
  assert.equal(caro.status, 200);
  assert.equal((await pedir("POST", "/api/admin/users", { nombre: "Otro Mas", pin: "135790" }, caro.cookie)).status, 403);
  assert.equal((await pedir("PUT", `/api/admin/users/${idBeto}/pin`, { pin: "135790" }, caro.cookie)).status, 403);

  // Recuperación por admin: asigna PIN a la cuenta heredada; desde ahí entra solo con PIN.
  assert.equal((await pedir("PUT", `/api/admin/users/${idBeto}/pin`, { pin: "112233" }, adminCookie)).status, 200);
  const beto = await pedir("POST", "/api/auth/login", { nombre: "Beto Antiguo", pin: "112233" });
  assert.equal(beto.status, 200);
  assert.equal((await pedir("POST", "/api/auth/login", { nombre: "Beto Antiguo" })).datos.codigo, "PIN_INCORRECTO");

  // Revocación: restablecer el PIN cierra las sesiones abiertas de esa cuenta.
  assert.equal((await pedir("GET", "/api/me", null, beto.cookie)).status, 200);
  assert.equal((await pedir("PUT", `/api/admin/users/${idBeto}/pin`, { pin: "445566" }, adminCookie)).status, 200);
  assert.equal((await pedir("GET", "/api/me", null, beto.cookie)).status, 401);

  // Cambio de PIN propio: mínimo 6 dígitos.
  assert.equal((await pedir("POST", "/api/me/pin", { actual: "135790", pin: "1234" }, caro.cookie)).status, 400);

  // Aislamiento entre cuentas.
  assert.equal((await pedir("POST", "/api/memory", { texto: "Caro prefiere el color lila" }, caro.cookie)).status, 201);
  const ajeno = await pedir("GET", "/api/memory", null, adminCookie);
  assert.ok(!JSON.stringify(ajeno.datos).includes("Caro prefiere el color lila"));

  // Cierre de sesión invalida la cookie.
  assert.equal((await pedir("POST", "/api/auth/logout", {}, caro.cookie)).status, 200);
  assert.equal((await pedir("GET", "/api/me", null, caro.cookie)).status, 401);

  // Expiración: una sesión vencida no autentica.
  const otra = await pedir("POST", "/api/auth/login", { nombre: "Caro Nueva", pin: "135790" });
  base.prepare("UPDATE sessions SET expires_at = '2000-01-01T00:00:00.000Z' WHERE user_id = (SELECT id FROM users WHERE name_key = 'caro nueva')").run();
  assert.equal((await pedir("GET", "/api/me", null, otra.cookie)).status, 401);

  // Intentos repetidos: tras 6 fallos en un minuto, incluso el PIN correcto recibe 429.
  for (let i = 0; i < 6; i++) await pedir("POST", "/api/auth/login", { nombre: "Caro Nueva", pin: "000000" });
  assert.equal((await pedir("POST", "/api/auth/login", { nombre: "Caro Nueva", pin: "135790" })).status, 429);

  // Modo producción: el acceso de desarrollo no existe.
  assert.equal((await pedir("POST", "/api/dev/login", { nombre: "Ana Admin" })).status, 404);
  base.close();
});

test("SELAH_DEV=1: el acceso de desarrollo no abre cuentas existentes sin su PIN", async () => {
  const { pedir, base } = await levantar(true);
  // A través de un túnel (llega por loopback con cabeceras de proxy) el acceso de desarrollo no existe.
  const tunel = await fetch(base + "/api/dev/login", { method: "POST", headers: { "Content-Type": "application/json", Origin: base, "X-Forwarded-For": "198.51.100.7" }, body: "{}" });
  assert.equal(tunel.status, 404);
  assert.equal((await pedir("POST", "/api/auth/login", { nombre: "Ana Admin", pin: "246813" })).status, 200);
  assert.equal((await pedir("POST", "/api/dev/login", { nombre: "Ana Admin" })).status, 403);
  assert.equal((await pedir("POST", "/api/dev/login", { nombre: "Ana Admin", pin: "000000" })).status, 403);
  assert.equal((await pedir("POST", "/api/dev/login", { nombre: "Ana Admin", pin: "246813" })).status, 200);
});

test("invitado: solo lectura propia, sin administración, exportación, escritura ni datos del equipo", async () => {
  const { pedir } = await levantar(false);
  const admin = (await pedir("POST", "/api/auth/login", { nombre: "Ana Admin", pin: "246813" })).cookie;
  assert.equal((await pedir("POST", "/api/memory", { texto: "Ana guarda su color favorito azul" }, admin)).status, 201);
  assert.equal((await pedir("POST", "/api/admin/users", { nombre: "Visita Feria", pin: "135790", role: "invitado" }, admin)).status, 201);
  const inv = (await pedir("POST", "/api/auth/login", { nombre: "Visita Feria", pin: "135790" })).cookie;

  for (const [metodo, ruta, cuerpo] of [
    ["POST", "/api/memory", { texto: "intento del invitado" }], ["POST", "/api/tasks", { title: "x" }],
    ["GET", "/api/reports/export?formato=json"], ["GET", "/api/admin/users"], ["PUT", "/api/prefs", { ciudad: "x" }],
    ["POST", "/api/intelligence/run", { mensaje: "clima" }]
  ]) assert.equal((await pedir(metodo, ruta, cuerpo, inv)).status, 403, `${metodo} ${ruta}`);

  assert.ok(!JSON.stringify((await pedir("GET", "/api/memory", null, inv)).datos).includes("azul"), "no ve memoria ajena");
  const telemetria = JSON.stringify((await pedir("GET", "/api/system/telemetry", null, inv)).datos);
  assert.ok(!telemetria.includes(os.userInfo().username), "sin nombre de usuario del sistema");
  assert.ok(!telemetria.includes(os.hostname()), "sin nombre del equipo");
  assert.equal((await pedir("POST", "/api/auth/logout", {}, inv)).status, 200, "puede cerrar sesión");
});
