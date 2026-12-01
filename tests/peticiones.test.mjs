// Fase 12.2 G: deduplicación de lecturas, 429 con Retry-After y sin reintentos de escrituras.
import test from "node:test";
import assert from "node:assert/strict";
import { api } from "../public/js/core.js";
import fs from "node:fs";
import { servidorTemporal } from "./sse-prolongada.mjs";

const fetchNativo = globalThis.fetch;

const respuesta = (status, cuerpo, cabeceras = {}) => new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json", ...cabeceras } });

test("api(): GET simultáneos comparten petición, cada llamador con su copia; POST nunca se deduplica", async () => {
  const llamadas = [];
  globalThis.fetch = async (ruta, o) => { llamadas.push(`${o.method || "GET"} ${ruta}`); await new Promise((r) => setTimeout(r, 20)); return respuesta(200, { lista: [1] }); };
  const [a, b] = await Promise.all([api("/api/health"), api("/api/health")]);
  assert.deepEqual(llamadas, ["GET /api/health"]);
  a.lista.push(2);
  assert.deepEqual(b.lista, [1], "copias independientes");
  await api("/api/health");
  assert.equal(llamadas.length, 2, "sin caché tras responder");
  await Promise.all([api("/api/x", { method: "POST", body: {} }), api("/api/x", { method: "POST", body: {} })]);
  assert.equal(llamadas.filter((l) => l.startsWith("POST")).length, 2);
});

test("api(): 429 → un reintento de lectura tras Retry-After; la escritura no se repite", async () => {
  let n = 0;
  globalThis.fetch = async () => (++n === 1 ? respuesta(429, { error: "x" }, { "retry-after": "1" }) : respuesta(200, { ok: true }));
  const t0 = Date.now();
  assert.deepEqual(await api("/api/tasks"), { ok: true });
  assert.equal(n, 2);
  assert.ok(Date.now() - t0 >= 950);

  n = 0;
  globalThis.fetch = async () => { n++; return respuesta(429, { error: "x" }, { "retry-after": "1" }); };
  await assert.rejects(api("/api/tasks", { method: "POST", body: {} }), (e) => e.status === 429 && e.reintentarEn === 1);
  assert.equal(n, 1, "una escritura no se reintenta sola");
  n = 0;
  await assert.rejects(api("/api/tasks"), (e) => e.status === 429);
  assert.equal(n, 2, "un solo reintento, no un bucle");
});

test("servidor: el límite general (240/min, sin cambiar) responde 429 con Retry-After", async () => {
  globalThis.fetch = fetchNativo;
  const srv = await servidorTemporal();
  try {
    let ultima;
    for (let i = 0; i < 245; i++) ultima = await fetch(`${srv.base}/api/health`);
    assert.equal(ultima.status, 429);
    const espera = Number(ultima.headers.get("retry-after"));
    assert.ok(espera >= 1 && espera <= 60, String(espera));
  } finally { await srv.cerrar(); }
});

// Fase 12.3 A (G2): recargas reales = todos los archivos de public/ + lecturas de la API, varias veces por minuto.
const archivosPublicos = (dir = new URL("../public/", import.meta.url), base = "") =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory()
    ? archivosPublicos(new URL(`${e.name}/`, dir), `${base}${e.name}/`)
    : [`/${base}${e.name}`]);

test("G2: recargar no agota la API; la API, las rutas desconocidas y las escrituras siguen limitadas", async () => {
  globalThis.fetch = fetchNativo;
  const srv = await servidorTemporal();
  try {
    const archivos = archivosPublicos();
    let api = 0;
    for (let recarga = 0; recarga < 5; recarga++) {
      for (const a of archivos) assert.equal((await fetch(srv.base + a)).status, 200, `recarga ${recarga}: ${a}`);
      for (let i = 0; i < 20; i++, api++) assert.equal((await fetch(`${srv.base}/api/health`)).status, 200, `recarga ${recarga}: API`);
    }
    // Agotar el cupo de la API (240/min sin cambios)
    let r;
    while (api++ <= 240) r = await fetch(`${srv.base}/api/health`);
    assert.equal(r.status, 429);
    assert.ok(Number(r.headers.get("retry-after")) >= 1);
    assert.equal((await fetch(`${srv.base}/api/no-existe`)).status, 429, "ruta /api/ desconocida: límite general");
    assert.equal((await fetch(`${srv.base}/api/tiles/3/2/4.png`)).status, 429, "teselas: límite general");
    assert.equal((await fetch(`${srv.base}/index.html`, { method: "POST" })).status, 429, "escritura fuera de /api/: límite general");
    // Rutas manipuladas no llegan a la API: van al servidor de archivos y dan 404
    for (const truco of ["/%61pi/health", "/api%2Fhealth", "/API/health"]) {
      const t = await fetch(srv.base + truco);
      assert.equal(t.status, 404, truco);
      assert.doesNotMatch(await t.text(), /"ok"/, `${truco} no responde como la API`);
    }
    assert.equal((await fetch(`${srv.base}/js/app.js`)).status, 200, "con la API agotada la interfaz sigue cargando");
  } finally { await srv.cerrar(); }
});

test("G2: los estáticos tienen su propio límite (429 + Retry-After) y revalidación 304", async () => {
  globalThis.fetch = fetchNativo;
  const srv = await servidorTemporal();
  try {
    const primera = await fetch(`${srv.base}/js/core.js`);
    const etiqueta = primera.headers.get("etag");
    assert.ok(etiqueta && primera.headers.get("last-modified"));
    const r304 = await fetch(`${srv.base}/js/core.js`, { headers: { "If-None-Match": etiqueta } });
    assert.equal(r304.status, 304);
    assert.equal((await r304.text()).length, 0);
    let ultima;
    for (let i = 0; i < 1200; i++) ultima = await fetch(`${srv.base}/no-existe-${i}.js`); // desconocidas también cuentan
    assert.equal(ultima.status, 429);
    assert.ok(Number(ultima.headers.get("retry-after")) >= 1);
    assert.equal((await fetch(`${srv.base}/api/health`)).status, 200, "agotar los estáticos no toca la API");
  } finally { await srv.cerrar(); }
});
