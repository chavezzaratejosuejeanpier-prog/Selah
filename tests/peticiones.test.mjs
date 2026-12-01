// Fase 12.2 G: deduplicación de lecturas, 429 con Retry-After y sin reintentos de escrituras.
import test from "node:test";
import assert from "node:assert/strict";
import { api } from "../public/js/core.js";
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
