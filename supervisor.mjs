// ==========================================================
// supervisor.mjs · Mantiene SELAH encendido
//   · Reinicia server.mjs si se detiene (backoff exponencial)
//   · Vigila /api/health cada minuto y reinicia si no responde
//   · Escribe en logs/supervisor.log y en la consola
// Se usa desde iniciar-supervisado.cmd y desde la tarea de Windows.
// ==========================================================
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { cargarEnv, envNum } from "./lib/env.mjs";

export function calcularEspera(intentos) {
  return Math.min(30_000, 1000 * 2 ** Math.max(0, Math.min(intentos, 5)));
}

export function iniciarSupervisor({
  raiz = process.cwd(),
  script = "server.mjs",
  escribir = (linea) => process.stdout.write(`${linea}\n`),
  verificarSalud = true
} = {}) {
  cargarEnv(raiz);
  const puerto = envNum("PORT", 4173);
  let hijo = null;
  let intentos = 0;
  let fallosSalud = 0;
  let detenido = false;

  const registrar = (texto) => escribir(`[supervisor ${new Date().toISOString()}] ${texto}`);

  function lanzar() {
    if (detenido) return;
    hijo = spawn(process.execPath, [script], { cwd: raiz, stdio: ["ignore", "inherit", "inherit"] });
    registrar(`proceso iniciado (pid ${hijo.pid})`);

    hijo.on("exit", (codigo, senal) => {
      if (detenido) return;
      intentos++;
      const espera = calcularEspera(intentos);
      registrar(`proceso detenido (${senal || `código ${codigo}`}); reinicio en ${espera} ms`);
      setTimeout(lanzar, espera);
    });

    hijo.on("error", (error) => registrar(`error al lanzar: ${error.message}`));
  }

  const vigilar = setInterval(async () => {
    if (detenido || !hijo || !verificarSalud) return;
    try {
      const respuesta = await fetch(`http://127.0.0.1:${puerto}/api/health`, {
        signal: AbortSignal.timeout(5000)
      });
      if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
      fallosSalud = 0;
      intentos = 0;
    } catch (error) {
      fallosSalud++;
      registrar(`health falló (${fallosSalud}/2): ${error.message}`);
      if (fallosSalud >= 2) {
        fallosSalud = 0;
        registrar("reiniciando por watchdog");
        hijo.kill("SIGKILL");
      }
    }
  }, 60_000);
  vigilar.unref();

  function detener() {
    if (detenido) return;
    detenido = true;
    clearInterval(vigilar);
    registrar("deteniendo supervisor…");
    hijo?.kill("SIGTERM");
  }

  process.on("SIGINT", detener);
  process.on("SIGTERM", detener);
  lanzar();
  return { detener };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const raiz = process.cwd();
  const carpetaLogs = path.join(raiz, "logs");
  fs.mkdirSync(carpetaLogs, { recursive: true });
  const archivo = path.join(carpetaLogs, "supervisor.log");
  iniciarSupervisor({
    raiz,
    escribir: (linea) => {
      process.stdout.write(`${linea}\n`);
      try { fs.appendFileSync(archivo, `${linea}\n`); } catch {}
    }
  });
}
