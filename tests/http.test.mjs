// Pruebas HTTP de extremo a extremo con un servidor efímero.
// Cada ejecución usa una base SQLite en una carpeta temporal,
// así que no toca los datos reales ni necesita scripts externos.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { abrirDb, run, get } from "../lib/db.mjs";
import { ejecutarProgramaciones, enSilencio } from "../lib/scheduler.mjs";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const temporal = fs.mkdtempSync(path.join(os.tmpdir(), "selah-http-"));
const puerto = 46000 + Math.floor(Math.random() * 500);
const BASE = `http://127.0.0.1:${puerto}`;
let servidor = null;
let salida = "";
let cookie = "";

const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

async function pedir(metodo, ruta, cuerpo) {
  return fetch(BASE + ruta, {
    method: metodo,
    headers: {
      "Content-Type": "application/json",
      Origin: BASE,
      ...(cookie ? { Cookie: cookie } : {})
    },
    ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {})
  });
}

before(async () => {
  fs.cpSync(path.join(raiz, "server.mjs"), path.join(temporal, "server.mjs"));
  fs.cpSync(path.join(raiz, "lib"), path.join(temporal, "lib"), { recursive: true });
  fs.cpSync(path.join(raiz, "public"), path.join(temporal, "public"), { recursive: true });

  servidor = spawn(process.execPath, ["server.mjs"], {
    cwd: temporal,
    env: { ...process.env, PORT: String(puerto), HOST: "127.0.0.1", SELAH_DEV: "0" },
    stdio: ["ignore", "pipe", "pipe"]
  });
  servidor.stdout.on("data", (trozo) => { salida += trozo.toString(); });
  servidor.stderr.on("data", (trozo) => { salida += trozo.toString(); });

  let listo = false;
  for (let i = 0; i < 80 && !listo; i++) {
    await esperar(100);
    try { listo = (await fetch(BASE + "/api/health")).ok; } catch {}
  }
  assert.ok(listo, `El servidor de pruebas no arrancó:\n${salida}`);
  abrirDb(temporal);
});

after(async () => {
  if (servidor && servidor.exitCode === null) servidor.kill("SIGTERM");
  for (let i = 0; i < 30 && servidor && servidor.exitCode === null; i++) {
    await esperar(100);
  }
  for (let intento = 0; intento < 5; intento++) {
    try {
      fs.rmSync(temporal, { recursive: true, force: true });
      return;
    } catch {
      await esperar(300);
    }
  }
});

test("login: el primer usuario necesita PIN", async () => {
  let respuesta = await pedir("POST", "/api/auth/login", { nombre: "Ana Prueba" });
  let datos = await respuesta.json();
  assert.equal(respuesta.status, 400);
  assert.equal(datos.codigo, "PIN_REQUERIDO");

  respuesta = await pedir("POST", "/api/auth/login", { nombre: "Ana Prueba", pin: "123456" });
  datos = await respuesta.json();
  assert.equal(respuesta.status, 200);
  assert.equal(datos.usuario.rol, "admin");
  cookie = (respuesta.headers.get("set-cookie") || "").split(";")[0];
  assert.ok(cookie.startsWith("selah_sid="));
});

test("chat: una orden pide aprobación y luego se ejecuta", async () => {
  let respuesta = await pedir("POST", "/api/chat", { mensaje: "crea tarea: comprar leche" });
  let datos = await respuesta.json();
  assert.equal(datos.requiereAprobacion, true);
  assert.ok(datos.intencion?.id);

  respuesta = await pedir("POST", "/api/intents/aprobar", { id: datos.intencion.id, aprobar: true });
  datos = await respuesta.json();
  assert.equal(datos.ejecutado, true);

  respuesta = await pedir("GET", "/api/tasks");
  datos = await respuesta.json();
  assert.ok(datos.tareas.some((t) => /comprar leche/i.test(t.title)));
});

test("respaldo cifrado: exportar, borrar y restaurar sin reintroducir recuerdos eliminados", async () => {
  await pedir("POST", "/api/memory", { texto: "Mi color favorito es azul" });
  await pedir("POST", "/api/memory", { texto: "Vivo cerca del río turquesa" });

  let respuesta = await pedir("POST", "/api/admin/backup", { passphrase: "clave-segura-123" });
  const respaldo = await respuesta.json();
  assert.equal(respuesta.status, 200);
  assert.match(respaldo.contenido, /"formato": "selah-backup"/);

  respuesta = await pedir("POST", "/api/admin/restore", {
    passphrase: "incorrecta-xxx", contenido: respaldo.contenido
  });
  assert.equal(respuesta.status, 400);

  let datos = await (await pedir("GET", "/api/memory")).json();
  await pedir("DELETE", `/api/memory/${datos.recuerdos.find((m) => /azul/.test(m.valor)).id}`);
  // Creado DESPUÉS del respaldo: la restauración reemplaza la tabla, así que debe desaparecer.
  await pedir("POST", "/api/moods", { score: 3, energy: 3, note: "posterior al respaldo" });

  respuesta = await pedir("POST", "/api/admin/restore", {
    passphrase: "clave-segura-123", contenido: respaldo.contenido
  });
  datos = await respuesta.json();
  assert.equal(respuesta.status, 200);
  assert.ok(datos.filas > 0);
  assert.equal(datos.recuerdosOmitidos, 1);

  const memorias = await (await pedir("GET", "/api/memory")).json();
  assert.ok(memorias.recuerdos.some((m) => /turquesa/.test(m.valor)), "lo no eliminado se restaura");
  assert.ok(!memorias.recuerdos.some((m) => /azul/.test(m.valor)), "lo eliminado no vuelve");
  const animos = await (await pedir("GET", "/api/moods")).json();
  assert.ok(!JSON.stringify(animos).includes("posterior al respaldo"), "la restauración se aplicó");
});

test("programación: genera un aviso en la hora local", async () => {
  const ahora = new Date();
  const hora = `${String(ahora.getHours()).padStart(2, "0")}:${String(ahora.getMinutes()).padStart(2, "0")}`;
  const respuesta = await pedir("POST", "/api/schedules", {
    nombre: "Prueba automática", hora, accion: "texto", mensaje: "Aviso de prueba automática"
  });
  assert.equal(respuesta.status, 201);

  assert.equal(await ejecutarProgramaciones(), 1);
  const datos = await (await pedir("GET", "/api/notifications")).json();
  assert.ok(datos.avisos.some((a) => /Aviso de prueba automática/.test(a.body || "")));
});

test("buscador universal: incluye lo guardado en el equipo", async () => {
  const respuesta = await pedir("GET", "/api/universal?q=turquesa");
  const datos = await respuesta.json();
  assert.equal(respuesta.status, 200);
  assert.ok(datos.resultados.some((r) => r.tipo === "recuerdo" && /turquesa/.test(r.texto)));
});

test("repaso espaciado: crear, revisar y programar la siguiente fecha", async () => {
  let respuesta = await pedir("POST", "/api/flashcards", {
    frente: "¿Qué es la mitosis?", dorso: "División celular"
  });
  assert.equal(respuesta.status, 201);
  const id = (await respuesta.json()).id;

  let datos = await (await pedir("GET", "/api/flashcards")).json();
  assert.equal(datos.resumen.total, 1);
  assert.equal(datos.resumen.pendientes, 1);

  respuesta = await pedir("POST", `/api/flashcards/${id}/revisar`, { calidad: 5 });
  datos = await respuesta.json();
  assert.equal(respuesta.status, 200);
  assert.equal(datos.intervalo, 1);
  assert.ok(Date.parse(datos.proxima) > Date.now());

  datos = await (await pedir("GET", "/api/flashcards")).json();
  assert.equal(datos.resumen.pendientes, 0);
});

test("biblioteca offline: guardar, listar y borrar sin red", async () => {
  let respuesta = await pedir("POST", "/api/biblioteca", {
    consulta: "mitosis", titulo: "Mitosis", texto: "División celular que produce dos células hijas.",
    tipo: "wikipedia", fuente: "Wikipedia"
  });
  assert.equal(respuesta.status, 201);

  let datos = await (await pedir("GET", "/api/biblioteca")).json();
  const entrada = datos.entradas.find((e) => /mitosis/.test(e.consulta));
  assert.ok(entrada);
  assert.equal(entrada.antigua, false);

  respuesta = await pedir("DELETE", `/api/biblioteca/${entrada.id}`);
  assert.equal(respuesta.status, 200);
});

test("directorio de ayuda: plantilla, alta y edición", async () => {
  await pedir("POST", "/api/directorio/plantilla", {});
  let datos = await (await pedir("GET", "/api/directorio")).json();
  assert.equal(datos.contactos.length, 5);

  let respuesta = await pedir("POST", "/api/directorio", {
    nombre: "Centro de salud", categoria: "salud", telefono: "111"
  });
  assert.equal(respuesta.status, 201);
  const id = (await respuesta.json()).id;

  respuesta = await pedir("PATCH", `/api/directorio/${id}`, { telefono: "222" });
  assert.equal(respuesta.status, 200);
  datos = await (await pedir("GET", "/api/directorio")).json();
  assert.equal(datos.contactos.find((c) => c.id === id).telefono, "222");

  await pedir("DELETE", `/api/directorio/${id}`);
});

test("Fase 12.1: el CSV exportado neutraliza fórmulas y el tipo no se inyecta en el nombre", async () => {
  assert.equal((await pedir("POST", "/api/tasks", { title: '=HYPERLINK("http://ejemplo.invalid","x")' })).status, 201);
  assert.equal((await pedir("POST", "/api/tasks", { title: "  @SUMA(A1)" })).status, 201);
  const r = await pedir("GET", '/api/reports/export?formato=csv&tipo=metas"x');
  assert.equal(r.status, 200);
  assert.match(r.headers.get("content-disposition"), /filename="selah-animo-\d{4}-\d{2}-\d{2}\.csv"$/);
  const csv = await (await pedir("GET", "/api/reports/export?formato=csv&tipo=metas")).text();
  assert.match(csv, /"'=HYPERLINK\(""http:\/\/ejemplo\.invalid"",""x""\)"/);
  assert.match(csv, /"'@SUMA\(A1\)"/, "limpiarTexto recorta los espacios al guardar");
  assert.ok(!/(^|,)"[=+\-@]/m.test(csv), "ninguna celda empieza por un carácter de fórmula");
});

test("Fase 12.1: preferencias toman el tipo del valor por defecto (sin HTML en campos numéricos)", async () => {
  const r = await pedir("PUT", "/api/prefs", { lat: '"><img src=x onerror=alert(1)>', lon: "-80.5", manosLibres: "false", ciudad: "<b>Piura</b>" });
  const { prefs } = await r.json();
  assert.equal(typeof prefs.lat, "number", "lat inválida se ignora");
  assert.equal(prefs.lon, -80.5);
  assert.equal(prefs.manosLibres, false);
  assert.equal(typeof prefs.ciudad, "string");
});

test("Fase 12.2: respaldo con filas inválidas → 400/422 controlado, sin trazas y sin cambios", async () => {
  const { cifrarRespaldo } = await import("../lib/backup.mjs");
  await pedir("POST", "/api/moods", { score: 4, energy: 2, note: "antes de restaurar mal" });
  const enviar = (datos) => pedir("POST", "/api/admin/restore", { passphrase: "clave-segura-123", contenido: cifrarRespaldo(datos, "clave-segura-123") });
  for (const [datos, codigo] of [
    [{ tablas: { moods: [{ score: 1, energy: 1 }] } }, 400], // sin created_at: antes 500
    [{ tablas: { moods: [{ score: 1, energy: 1, created_at: "ayer" }] } }, 400],
    [{ tablas: { moods: [{ score: 1, energy: 1, created_at: "2026-01-01T00:00:00Z", note: ["x"] }, 7] } }, 200],
    [{ tablas: [] }, 400],
    [{ tablas: { messages: [{ role: "intruso", content: "x", created_at: "2026-01-01T00:00:00Z" }] } }, 422]
  ]) {
    const r = await enviar(datos);
    const cuerpo = await r.text();
    assert.equal(r.status, codigo, cuerpo);
    assert.doesNotMatch(cuerpo, /\.mjs:\d|SQLITE_|stack/i);
    if (codigo === 200) await pedir("POST", "/api/moods", { score: 4, energy: 2, note: "antes de restaurar mal" });
  }
  const animos = await (await pedir("GET", "/api/moods")).json();
  assert.ok(JSON.stringify(animos).includes("antes de restaurar mal"), "un respaldo rechazado no modifica nada");
});

test("Núcleo: el chat consulta recuerdos y tareas con datos reales del servidor", async () => {
  await pedir("POST", "/api/memory", { texto: "SINTÉTICO NÚCLEO: color favorito verde" });
  const recuerdos = await (await pedir("POST", "/api/chat", { mensaje: "¿Qué recuerdas?" })).json();
  assert.equal(recuerdos.ok, true);
  assert.match(recuerdos.respuesta, /Recuerdo esto:/);

  await pedir("POST", "/api/tasks", { title: "SINTÉTICO NÚCLEO: revisar prototipo" });
  const tareas = await (await pedir("POST", "/api/chat", { mensaje: "Mis tareas" })).json();
  assert.equal(tareas.ok, true);
  assert.match(tareas.respuesta, /tareas pendientes|No tienes tareas pendientes/);
});

test("4.3 bandeja: token local, solo conteos (nunca contenido), silencio y estado de Windows con sesión", async () => {
  assert.equal((await fetch(BASE + "/api/tray/estado")).status, 403, "sin token");
  assert.equal((await fetch(BASE + "/api/tray/estado", { headers: { "x-selah-bandeja": "0".repeat(48) } })).status, 403, "token falso");
  const token = fs.readFileSync(path.join(temporal, "logs", "bandeja.token"), "utf8");
  const consultar = async () => (await fetch(BASE + "/api/tray/estado?desde=0", { headers: { "x-selah-bandeja": token } })).json();
  const u = get("SELECT id FROM users ORDER BY id LIMIT 1").id;
  run("DELETE FROM prefs WHERE key IN ('silencioDesde', 'silencioHasta')");
  run("INSERT INTO notifications (user_id, kind, title, body, created_at) VALUES (?, 'info', 'Diagnóstico secreto', 'contenido privado', ?)", u, new Date().toISOString());
  const datos = await consultar();
  assert.deepEqual(Object.keys(datos).sort(), ["nuevos", "ok", "tareas", "ultimoId", "version"]);
  assert.ok(datos.nuevos >= 1);
  assert.ok(!JSON.stringify(datos).includes("secreto"), "la bandeja nunca recibe títulos ni contenido");
  for (const id of get("SELECT json_group_array(id) AS ids FROM users").ids.match(/\d+/g)) {
    run("INSERT INTO prefs (user_id, key, value, updated_at) VALUES (?, 'silencioDesde', '\"00:00\"', ?), (?, 'silencioHasta', '\"23:59\"', ?)", id, new Date().toISOString(), id, new Date().toISOString());
  }
  if (new Date().getHours() * 60 + new Date().getMinutes() < 1439) assert.equal((await consultar()).nuevos, 0, "horario de silencio");
  run("DELETE FROM prefs WHERE key IN ('silencioDesde', 'silencioHasta')");
  assert.equal((await fetch(BASE + "/api/system/windows")).status, 401, "estado de Windows exige sesión");
  const w = await (await pedir("GET", "/api/system/windows")).json();
  assert.ok(["bandeja", "consola", "no"].includes(w.autoarranque) && typeof w.bandejaActiva === "boolean");
  assert.equal(w.bandejaActiva, true, "la bandeja consultó hace instantes");
  assert.equal(enSilencio({ silencioDesde: "22:00", silencioHasta: "07:00" }, new Date(2026, 0, 1, 23, 30)), true);
  assert.equal(enSilencio({ silencioDesde: "22:00", silencioHasta: "07:00" }, new Date(2026, 0, 1, 12, 0)), false);
  assert.equal(enSilencio({ silencioDesde: "08:00", silencioHasta: "08:00" }), false);
  assert.equal(enSilencio({ silencioDesde: "25:00", silencioHasta: "07:00" }), false);
});

test("4.3 server.mjs no se importa: ni abre ni crea la base", () => {
  const copia = fs.mkdtempSync(path.join(os.tmpdir(), "selah-import-"));
  fs.cpSync(path.join(raiz, "server.mjs"), path.join(copia, "server.mjs"));
  fs.cpSync(path.join(raiz, "lib"), path.join(copia, "lib"), { recursive: true });
  fs.cpSync(path.join(raiz, "public"), path.join(copia, "public"), { recursive: true });
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", `import(${JSON.stringify(pathToFileURL(path.join(copia, "server.mjs")).href)}).then(() => console.log("IMPORTADO"), (e) => console.log("RECHAZADO", e.message))`], { cwd: copia, encoding: "utf8", timeout: 20000 });
  assert.match(r.stdout, /RECHAZADO server\.mjs solo se ejecuta/);
  assert.equal(fs.existsSync(path.join(copia, "selah.db")), false, "no se creó ninguna base");
});
