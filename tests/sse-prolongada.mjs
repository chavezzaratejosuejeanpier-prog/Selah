// Prueba SSE prolongada (Fase 12.2 E) y utilidades compartidas con tests/sse.test.mjs.
// Uso: node tests/sse-prolongada.mjs [minutos=15]  → JSON con las mediciones en la salida estándar.
// Servidor temporal (copia en %TEMP%, puerto aleatorio, sin .env), base temporal y cuentas sintéticas.
import "./sin-claves.mjs"; // sin credenciales reales en el servidor temporal
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

// Con { muestras: true } el servidor escribe cada 10 s memoria y recursos activos (temporizadores, sockets) en
// muestras.jsonl de su directorio temporal, mediante una precarga: server.mjs no se modifica.
const PRECARGA_MUESTRAS = `data:text/javascript,${encodeURIComponent(`
import fs from "node:fs";
const escribir = () => { const m = process.memoryUsage();
  // Con --expose-gc: heap tras una recolección completa (separa objetos retenidos de basura aún no recogida).
  let heapTrasGCKB; if (globalThis.gc) { globalThis.gc(); heapTrasGCKB = Math.round(process.memoryUsage().heapUsed / 1024); } const r = {}; for (const t of process.getActiveResourcesInfo()) r[t] = (r[t] || 0) + 1;
  fs.appendFileSync("muestras.jsonl", JSON.stringify({ t: Date.now(), rssKB: Math.round(m.rss / 1024), heapUsedKB: Math.round(m.heapUsed / 1024), heapTrasGCKB, recursos: r }) + "\\n"); };
setInterval(escribir, 10000).unref(); escribir();`)}`;

export async function servidorTemporal({ muestras = false } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "selah-sse-"));
  fs.cpSync(path.join(raiz, "server.mjs"), path.join(dir, "server.mjs"));
  for (const c of ["lib", "public"]) fs.cpSync(path.join(raiz, c), path.join(dir, c), { recursive: true });
  const puerto = await new Promise((r) => { const s = net.createServer().listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
  const base = `http://127.0.0.1:${puerto}`;
  const proceso = spawn(process.execPath, [...(muestras ? ["--expose-gc", "--import", PRECARGA_MUESTRAS] : []), "server.mjs"], { cwd: dir, env: { ...process.env, PORT: String(puerto), HOST: "127.0.0.1", SELAH_DEV: "0" }, stdio: "ignore" });
  for (let i = 0; i < 100; i++) {
    await dormir(100);
    try { if ((await fetch(`${base}/api/health`)).ok) break; } catch {}
  }
  return {
    base,
    pid: proceso.pid,
    muestras: () => (fs.existsSync(path.join(dir, "muestras.jsonl")) ? fs.readFileSync(path.join(dir, "muestras.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l)) : []),
    salud: () => fetch(`${base}/api/health`).then((r) => r.json()),
    rssKB() {
      if (process.platform !== "win32") return Number(execFileSync("ps", ["-o", "rss=", "-p", String(proceso.pid)]).toString().trim());
      const fila = execFileSync("tasklist", ["/FI", `PID eq ${proceso.pid}`, "/FO", "CSV", "/NH"]).toString();
      return Number(fila.split('","').pop().replace(/\D/g, ""));
    },
    async cerrar() {
      proceso.kill();
      await new Promise((r) => (proceso.exitCode !== null ? r() : proceso.once("exit", r)));
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
    }
  };
}

export function cliente(base) {
  const pedir = (metodo, ruta, cuerpo, cookie) => fetch(base + ruta, {
    method: metodo,
    headers: { "Content-Type": "application/json", Origin: base, ...(cookie ? { Cookie: cookie } : {}) },
    ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {})
  });
  async function entrar(nombre, pin) {
    const r = await pedir("POST", "/api/auth/login", { nombre, pin });
    if (r.status !== 200) throw new Error(`login ${nombre}: ${r.status}`);
    return (r.headers.get("set-cookie") || "").split(";")[0];
  }
  /** Conexión SSE con el mismo formato que EventSource; registra eventos, ids y cierre. */
  function abrirSSE(cookie, desde = "") {
    return new Promise((resolver, rechazar) => {
      const c = { eventos: [], cerrada: false, status: 0 };
      const req = http.get(`${base}/api/intelligence/events${desde ? `?desde=${encodeURIComponent(desde)}` : ""}`,
        { headers: { Cookie: cookie || "", Origin: base } }, (res) => {
          c.status = res.statusCode;
          c.headers = res.headers;
          let buf = "";
          res.setEncoding("utf8");
          res.on("data", (d) => {
            buf += d;
            for (let i = buf.indexOf("\n\n"); i >= 0; i = buf.indexOf("\n\n")) {
              const bloque = buf.slice(0, i);
              buf = buf.slice(i + 2);
              const tipo = bloque.match(/^event: (.+)$/m)?.[1];
              if (tipo) c.eventos.push({ id: bloque.match(/^id: (.+)$/m)?.[1], tipo, datos: JSON.parse(bloque.match(/^data: (.+)$/m)?.[1] || "{}").datos || {} });
            }
          });
          res.on("close", () => { c.cerrada = true; });
          resolver(c);
        });
      req.on("error", (e) => { c.cerrada = true; c.error = e.code; if (!c.status) rechazar(e); });
      c.cerrar = () => req.destroy();
    });
  }
  return { pedir, entrar, abrirSSE };
}

async function prolongada(minutos) {
  const srv = await servidorTemporal({ muestras: true });
  const { pedir, entrar, abrirSSE } = cliente(srv.base);
  const medicion = { minutosSolicitados: minutos, inicio: new Date().toISOString() };
  try {
    const a = await entrar("Admin Sintetico", "135790");
    if ((await pedir("POST", "/api/admin/users", { nombre: "Usuaria Sintetica", pin: "246802", role: "usuario" }, a)).status !== 201) throw new Error("alta");
    const b = await entrar("Usuaria Sintetica", "246802");
    await dormir(500);
    const s0 = await srv.salud();
    medicion.inicial = { conexiones: s0.sse.conexiones, suscripciones: s0.sse.suscripciones, rssKB: srv.rssKB() };

    // Por usuario: una conexión de referencia que nunca se corta y otra que reconecta cada minuto con ?desde.
    const usuarios = { a: { cookie: a }, b: { cookie: b } };
    for (const u of Object.values(usuarios)) {
      u.referencia = await abrirSSE(u.cookie);
      u.vistos = new Map();
      u.reconectada = await abrirSSE(u.cookie);
      u.anteriores = [];
    }
    let planes = 0, errores = 0, reconexiones = 0, cerradasInesperadas = 0, ajenos = 0;
    let cancelaciones = 0, cancelacionesSinEvento = 0, revocaciones = 0, revocacionesSinCorte = 0;
    const cancelados = new Set();
    const fin = Date.now() + minutos * 60_000;
    let siguienteReconexion = Date.now() + 60_000;
    const rss = [];
    while (Date.now() < fin) {
      const [nombre, u] = planes % 2 ? ["b", usuarios.b] : ["a", usuarios.a];
      const r = await pedir("POST", "/api/intelligence/run", { mensaje: `crea una tarea para Revisar punto ${planes}` }, u.cookie).catch(() => null);
      if (!r || ![200, 422].includes(r.status)) errores++; else planes++; // 422 = plan en espera de autorización
      const cuerpo = await r?.json().catch(() => null);
      // Uno de cada cuatro planes en espera se cancela: debe llegar plan.cancelled exactamente una vez.
      if (cuerpo?.plan?.id && planes % 4 === 0) {
        const c = await pedir("POST", "/api/intelligence/cancel", { planId: cuerpo.plan.id }, u.cookie).catch(() => null);
        if (c?.status === 200) { cancelaciones++; cancelados.add(cuerpo.plan.id); } else errores++;
      }
      if (Date.now() >= siguienteReconexion) {
        for (const x of Object.values(usuarios)) {
          const ultimo = x.reconectada.eventos.at(-1)?.id || "";
          x.anteriores.push(x.reconectada);
          x.reconectada.cerrar();
          await dormir(200);
          // Un plan mientras está desconectada: sus eventos deben llegar al reconectar con ?desde, sin duplicarse.
          const enHueco = await pedir("POST", "/api/intelligence/run", { mensaje: "crea una tarea para Revisar en el hueco" }, x.cookie).catch(() => null);
          if (!enHueco || ![200, 422].includes(enHueco.status)) errores++; else planes++;
          await enHueco?.text();
          x.reconectada = await abrirSSE(x.cookie, ultimo);
          reconexiones++;
        }
        // Revocación: una sesión extra con SSE abierta; al cerrar sesión su conexión debe cortarse.
        const extra = await entrar("Usuaria Sintetica", "246802");
        const sseExtra = await abrirSSE(extra);
        await pedir("POST", "/api/auth/logout", null, extra);
        for (let t = 0; t < 2000 && !sseExtra.cerrada; t += 100) await dormir(100);
        revocaciones++;
        if (!sseExtra.cerrada) { revocacionesSinCorte++; sseExtra.cerrar(); }
        siguienteReconexion = Date.now() + 60_000;
        rss.push(srv.rssKB());
      }
      for (const x of Object.values(usuarios)) if (x.referencia.cerrada) cerradasInesperadas++;
      await dormir(5000);
    }
    await dormir(1000);
    const cuenta = {};
    for (const [nombre, u] of Object.entries(usuarios)) {
      const recibidos = [...u.anteriores, u.reconectada].flatMap((c) => c.eventos.map((e) => e.id));
      const unicos = new Set(recibidos);
      const referencia = new Set(u.referencia.eventos.map((e) => e.id));
      const propiosPlanes = new Set(u.referencia.eventos.map((e) => e.datos?.planId).filter(Boolean));
      ajenos += [...usuarios[nombre === "a" ? "b" : "a"].referencia.eventos].filter((e) => propiosPlanes.has(e.datos?.planId)).length;
      for (const id of cancelados) {
        const n = u.referencia.eventos.filter((e) => e.tipo === "plan.cancelled" && e.datos?.planId === id).length;
        if (n > 1 || (n === 0 && propiosPlanes.has(id))) cancelacionesSinEvento++;
      }
      cuenta[nombre] = {
        eventosReferencia: referencia.size,
        eventosConReconexion: recibidos.length,
        duplicados: recibidos.length - unicos.size,
        perdidos: [...referencia].filter((id) => !unicos.has(id)).length
      };
    }
    for (const u of Object.values(usuarios)) { u.referencia.cerrar(); u.reconectada.cerrar(); }
    await dormir(1000);
    const s1 = await srv.salud();
    Object.assign(medicion, {
      fin: new Date().toISOString(),
      minutosEjecutados: Math.round((Date.now() - Date.parse(medicion.inicio)) / 600) / 100,
      planes, errores, reconexiones, cerradasInesperadas, eventosDeOtroUsuario: ajenos, porUsuario: cuenta,
      cancelaciones, cancelacionesConEventoIncorrecto: cancelacionesSinEvento, revocaciones, revocacionesSinCorte,
      rssKBPorMinuto: rss,
      muestrasServidor: srv.muestras().filter((m, i, a) => i % 6 === 0 || i === a.length - 1),
      final: { conexiones: s1.sse.conexiones, suscripciones: s1.sse.suscripciones, rssKB: srv.rssKB() }
    });
  } finally {
    await srv.cerrar();
  }
  return medicion;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  console.log(JSON.stringify(await prolongada(Number(process.argv[2]) || 15), null, 2));
}
