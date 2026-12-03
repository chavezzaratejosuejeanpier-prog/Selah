// ==========================================================
// supervisor.mjs · Mantiene SELAH encendido
//   · Una sola instancia por carpeta (canal local exclusivo, ver tomarBloqueo)
//   · Reinicia server.mjs si se detiene (backoff exponencial)
//   · Vigila /api/health cada minuto y reinicia si no responde
//   · Apagado ordenado del hijo por IPC; si el supervisor muere, el hijo se cierra solo
//   · Escribe en logs/supervisor.log y en la consola
// Se usa desde iniciar-supervisado.cmd y desde la tarea de Windows.
// ==========================================================
import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { cargarEnv, envNum } from "./lib/env.mjs";

const SALUDO = "selah-supervisor";
const PUERTO_OCUPADO = 3; // código de salida de server.mjs cuando otro proceso tiene el puerto

export function calcularEspera(intentos) {
  return Math.min(30_000, 1000 * 2 ** Math.max(0, Math.min(intentos, 5)));
}

export function rutaBloqueo(raiz) {
  const id = createHash("sha256").update(path.resolve(raiz).toLowerCase()).digest("hex").slice(0, 16);
  return process.platform === "win32" ? `\\\\.\\pipe\\selah-supervisor-${id}` : path.join(os.tmpdir(), `selah-supervisor-${id}.sock`);
}

/** ¿Quién responde en el canal? "supervisor" (instancia viva y verificada), "ajeno" o "nadie" (bloqueo obsoleto). */
function sondear(ruta) {
  return new Promise((resolver) => {
    let datos = "";
    const s = net.connect(ruta);
    const fin = (r) => { s.destroy(); resolver(r); };
    s.setTimeout(1500, () => fin("ajeno"));
    s.on("data", (d) => { datos += d; if (datos.includes("\n")) fin(datos.startsWith(`${SALUDO} `) ? "supervisor" : "ajeno"); });
    s.on("error", (e) => fin(["ECONNREFUSED", "ENOENT"].includes(e.code) ? "nadie" : "ajeno"));
    s.on("end", () => fin("ajeno"));
  });
}

/**
 * Exclusión de instancia sin confiar en un PID guardado: el canal local solo admite un proceso a la escucha y
 * el sistema lo libera cuando ese proceso muere (en Windows, la tubería con nombre desaparece; en POSIX queda el
 * archivo, que solo se borra si nadie contesta). Una instancia viva se reconoce por el saludo, no por su PID.
 */
export async function tomarBloqueo(raiz, info = {}, alApagar = null) {
  const ruta = rutaBloqueo(raiz);
  // El canal también recibe «apagar» (detener.cmd): parada ordenada de esta instancia sin buscar procesos por PID ni nombre.
  const servidor = net.createServer((c) => {
    c.on("error", () => {});
    c.setTimeout(3000, () => c.destroy());
    c.on("data", (d) => { if (String(d).trim() === "apagar" && alApagar) { c.end("apagando\n"); alApagar(); } else c.end(); });
    c.on("end", () => c.end());
    c.write(`${SALUDO} ${JSON.stringify({ pid: process.pid, ...info })}\n`);
  });
  for (let intento = 0; intento < 2; intento++) {
    const error = await new Promise((r) => { servidor.once("error", r); servidor.listen(ruta, () => r(null)); });
    if (!error) return { ok: true, liberar: () => new Promise((r) => servidor.close(() => r())) };
    if (error.code !== "EADDRINUSE") throw error;
    const quien = await sondear(ruta);
    if (quien !== "nadie" || process.platform === "win32") return { ok: false, motivo: quien === "supervisor" ? "otro supervisor activo" : "canal ocupado por otro proceso" };
    fs.rmSync(ruta, { force: true }); // socket huérfano de un supervisor que murió
  }
  return { ok: false, motivo: "no se pudo tomar el bloqueo" };
}

export async function iniciarSupervisor({
  raiz = process.cwd(),
  script = "server.mjs",
  escribir = (linea) => process.stdout.write(`${linea}\n`),
  verificarSalud = true,
  intervaloSaludMs = 60_000,
  esperaMinimaMs = 0,
  senales = true,
  stdio = "inherit"
} = {}) {
  cargarEnv(raiz);
  const puerto = envNum("PORT", 4173);
  const instancia = randomUUID();
  const registrar = (texto) => escribir(`[supervisor ${new Date().toISOString()}] ${texto}`);

  const bloqueo = await tomarBloqueo(raiz, { puerto }, () => detener().then(() => { if (senales) process.exit(0); }));
  if (!bloqueo.ok) {
    registrar(`no se inicia: ${bloqueo.motivo} en esta carpeta`);
    return { ok: false, motivo: bloqueo.motivo, detener: async () => {} };
  }

  let hijo = null;
  let intentos = 0;
  let fallosSalud = 0;
  let detenido = false;
  let reinicio = null;

  function lanzar() {
    reinicio = null;
    if (detenido) return;
    // Canal IPC: permite apagar ordenadamente y hace que el hijo se cierre si el supervisor desaparece.
    hijo = spawn(process.execPath, [script], {
      cwd: raiz, stdio: ["ignore", stdio, stdio, "ipc"], env: { ...process.env, SELAH_INSTANCIA: instancia }
    });
    const actual = hijo;
    registrar(`proceso iniciado (pid ${actual.pid})`);

    actual.on("exit", (codigo, senal) => {
      if (detenido || actual !== hijo) return;
      intentos++;
      // Puerto ocupado: otro proceso (quizá otro SELAH lanzado a mano) lo usa. No se toca; se reintenta con la espera máxima.
      const espera = Math.max(esperaMinimaMs, codigo === PUERTO_OCUPADO ? calcularEspera(5) : calcularEspera(intentos));
      registrar(codigo === PUERTO_OCUPADO
        ? `el puerto ${puerto} está ocupado por otro proceso; no se finaliza. Reintento en ${espera} ms`
        : `proceso detenido (${senal || `código ${codigo}`}); reinicio en ${espera} ms`);
      reinicio = setTimeout(lanzar, espera);
    });

    actual.on("error", (error) => registrar(`error al lanzar: ${error.message}`));
  }

  async function revisarSalud() {
    if (detenido || !hijo || hijo.exitCode !== null) return;
    try {
      const respuesta = await fetch(`http://127.0.0.1:${puerto}/api/health`, { signal: AbortSignal.timeout(5000) });
      if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
      const salud = await respuesta.json();
      // Otro proceso respondiendo en el puerto no cuenta como salud del hijo propio.
      if (salud.instancia !== instancia) throw new Error("responde otro proceso en el puerto");
      fallosSalud = 0;
      intentos = 0;
    } catch (error) {
      fallosSalud++;
      registrar(`health falló (${fallosSalud}/2): ${error.message}`);
      if (fallosSalud >= 2 && hijo?.exitCode === null) {
        fallosSalud = 0;
        registrar(`reiniciando por watchdog (pid ${hijo.pid})`);
        hijo.kill("SIGKILL"); // solo el hijo propio, identificado por su manejador, nunca por PID
      }
    }
  }
  const vigilar = verificarSalud ? setInterval(revisarSalud, intervaloSaludMs) : null;
  vigilar?.unref();

  async function detener() {
    if (detenido) return;
    detenido = true;
    clearInterval(vigilar);
    clearTimeout(reinicio);
    registrar("deteniendo supervisor…");
    const h = hijo;
    if (h && h.exitCode === null && h.signalCode === null) {
      const salio = new Promise((r) => h.once("exit", r));
      if (h.connected) h.send("apagar"); else h.kill("SIGTERM");
      const forzar = setTimeout(() => { registrar(`el proceso ${h.pid} no cerró a tiempo; se fuerza`); h.kill("SIGKILL"); }, 5000);
      await salio;
      clearTimeout(forzar);
    }
    await bloqueo.liberar();
    registrar("supervisor detenido");
  }

  if (senales) {
    const alSenal = () => detener().then(() => process.exit(0));
    process.on("SIGINT", alSenal);
    process.on("SIGTERM", alSenal);
  }
  lanzar();
  return { ok: true, instancia, detener, hijo: () => hijo, revisarSalud };
}

/** Pide a la instancia de esta carpeta que se apague. true si respondió un supervisor SELAH. */
export function pedirApagado(raiz) {
  return new Promise((resolver) => {
    let datos = "";
    const s = net.connect(rutaBloqueo(raiz), () => s.write("apagar\n"));
    s.setTimeout(8000, () => s.destroy());
    s.on("data", (d) => { datos += d; });
    s.on("error", () => {});
    s.on("close", () => resolver(datos.startsWith(`${SALUDO} `) && datos.includes("apagando")));
  });
}

const esPrincipal = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (esPrincipal && process.argv[2] === "--detener") {
  const ok = await pedirApagado(process.cwd());
  console.log(ok ? "SELAH se está apagando de forma ordenada." : "No hay un SELAH supervisado activo en esta carpeta.");
  process.exit(ok ? 0 : 1);
} else if (esPrincipal) {
  const raiz = process.cwd();
  const carpetaLogs = path.join(raiz, "logs");
  fs.mkdirSync(carpetaLogs, { recursive: true });
  const archivo = path.join(carpetaLogs, "supervisor.log");
  const escribir = (linea) => {
    process.stdout.write(`${linea}\n`);
    try { fs.appendFileSync(archivo, `${linea}\n`); } catch {}
  };
  const sup = await iniciarSupervisor({ raiz, escribir });
  if (!sup.ok) process.exit(2);
  process.on("uncaughtException", (error) => {
    escribir(`[supervisor] error fatal: ${error?.stack || error}`);
    sup.detener().finally(() => process.exit(1));
  });
}
