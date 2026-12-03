import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const destino = path.join(os.tmpdir(), "selah-feria-demo");
const puerto = Number(process.env.DEMO_PORT || 4174);
const base = `http://127.0.0.1:${puerto}`;
const cerrar = process.env.DEMO_CERRAR === "1";

fs.rmSync(destino, { recursive: true, force: true });
fs.mkdirSync(destino, { recursive: true });
for (const d of ["server.mjs", "lib", "public", "tests"]) {
  fs.cpSync(path.join(raiz, d), path.join(destino, d), { recursive: true });
}
fs.writeFileSync(path.join(destino, ".env"), [
  `PORT=${puerto}`,
  "HOST=127.0.0.1",
  "SELAH_DEV=1",
  "SELAH_DEV_PIN=1234",
  "SELAH_USER_NAME=Equipo de demostración",
  "DEFAULT_CITY=Piura",
  "DEFAULT_LAT=-5.1945",
  "DEFAULT_LON=-80.6328",
  "AI_PROVIDER=local",
  "ALLOW_TILES=false",
  ""
].join("\n"));

const servidor = spawn(process.execPath, ["--import", "./tests/sin-claves.mjs", "server.mjs"], {
  cwd: destino,
  env: { ...process.env, PORT: String(puerto), HOST: "127.0.0.1", SELAH_DEV: "1", SELAH_DEV_PIN: "1234" },
  stdio: cerrar ? ["ignore", "pipe", "pipe"] : "ignore",
  detached: !cerrar
});
let salida = "";
servidor.stdout?.on("data", (t) => { salida += t.toString(); });
servidor.stderr?.on("data", (t) => { salida += t.toString(); });

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const informe = { url: `${base}/?dev=1`, cuenta: "Ana Torres", pin: "1234", base: destino, sembrado: [], nota: "Datos SINTÉTICOS. Sin claves, sin red externa y sin datos personales." };
let cookie = "";
async function pedir(metodo, ruta, cuerpo) {
  const r = await fetch(base + ruta, {
    method: metodo,
    headers: { "Content-Type": "application/json", Origin: base, ...(cookie ? { Cookie: cookie } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined
  });
  const setCookie = r.headers.getSetCookie?.() || [];
  if (setCookie.length) cookie = setCookie.map((c) => c.split(";")[0]).join("; ");
  return { status: r.status, datos: await r.json().catch(() => ({})) };
}

try {
  let listo = false;
  for (let i = 0; i < 100 && !listo; i++) {
    await esperar(100);
    try { listo = (await fetch(base + "/api/health")).ok; } catch {}
  }
  if (!listo) throw new Error("El servidor de demostración no arrancó: " + salida.slice(-400));

  const pasos = [
    ["POST", "/api/dev/login", { nombre: "Ana Torres" }],
    ["POST", "/api/memory", { texto: "Dato SINTÉTICO de demostración: la ciudad de prueba es Piura." }],
    ["POST", "/api/tasks", { title: "SINTÉTICO: revisar el prototipo", priority: "media" }],
    ["POST", "/api/tasks", { title: "SINTÉTICO: preparar la presentación", priority: "alta" }],
    ["POST", "/api/notes", { title: "Nota SINTÉTICA", body: "Guion de demostración con datos inventados, sin información personal." }],
    ["POST", "/api/chat", { mensaje: "Hola SELAH, estoy listo para la demostración", tipo: "text", modulo: "Núcleo" }]
  ];
  for (const [metodo, ruta, cuerpo] of pasos) {
    const r = await pedir(metodo, ruta, cuerpo);
    informe.sembrado.push(`${metodo} ${ruta}: ${r.status}`);
  }
} catch (error) {
  informe.error = String(error);
} finally {
  if (cerrar) {
    servidor.kill("SIGTERM");
    await esperar(300);
  } else {
    servidor.unref();
  }
}
console.log(JSON.stringify(informe, null, 2));
