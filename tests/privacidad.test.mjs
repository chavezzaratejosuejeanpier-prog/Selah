// Fase 12.1 · Privacy Router: mocks que registran lo que se habría transmitido. Sin llamadas reales.
import test from "node:test";
import assert from "node:assert/strict";
import { responderIA } from "../lib/providers.mjs";
import { memoriaParaPrompt, formatearMemoria } from "../lib/memory.mjs";
import { evaluarEnvio } from "../lib/connectors/privacy.mjs";
import { crearProviderRouter } from "../lib/connectors/provider-router.mjs";
import { crearOrquestador } from "../lib/intelligence/orchestrator.mjs";
import { crearBusEventos } from "../lib/intelligence/events.mjs";
import { crearRegistro } from "../lib/intelligence/tool-registry.mjs";

function grabadora() {
  const envios = [];
  const fetchFalso = async (url, opciones = {}) => {
    envios.push({ url: String(url), cuerpo: String(opciones.body || "") });
    return new Response(JSON.stringify({ content: [{ type: "text", text: "ok simulado" }], candidates: [] }), { status: 200, headers: { "content-type": "application/json" } });
  };
  return { envios, fetchFalso };
}

test("chat: SOLO_LOCAL no transmite nada aunque haya claves; sin él solo sale lo permitido", async (t) => {
  const { envios, fetchFalso } = grabadora();
  const original = globalThis.fetch;
  const claveAntes = process.env.ANTHROPIC_API_KEY;
  globalThis.fetch = fetchFalso;
  process.env.ANTHROPIC_API_KEY = "clave-simulada-no-real";
  t.after(() => {
    globalThis.fetch = original;
    if (claveAntes === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = claveAntes;
  });

  const filas = [
    { valor: "Me gusta el té de hierbas", sensitivity: "normal" },
    { valor: "Mi diagnóstico de salud mental es reservado", sensitivity: "sensible" }
  ];
  const memoria = formatearMemoria(memoriaParaPrompt(filas, { mode: "EXPLICITA", use_in_chat: 1 }));

  const local = await responderIA({ mensaje: "hola", nombre: "Ana", modulo: "Panel", memoria, soloLocal: true });
  assert.equal(local.proveedor, "local");
  assert.equal(envios.length, 0, "SOLO_LOCAL: cero solicitudes externas");

  await responderIA({ mensaje: "hola", nombre: "Ana", modulo: "Panel", memoria });
  assert.equal(envios.length, 1);
  assert.match(envios[0].url, /^https:\/\/api\.anthropic\.com\//);
  assert.ok(envios[0].cuerpo.includes("té de hierbas"), "lo normal sí viaja");
  assert.ok(!envios[0].cuerpo.includes("diagnóstico"), "lo sensible no viaja");
  assert.ok(!envios[0].cuerpo.includes("clave-simulada"), "la clave va en cabecera, nunca en el cuerpo");
});

test("memoria: use_in_chat=0 o DESACTIVADA ⇒ ningún recuerdo en el prompt", () => {
  const filas = [{ valor: "Vivo cerca del parque", sensitivity: "normal" }];
  assert.deepEqual(memoriaParaPrompt(filas, { mode: "EXPLICITA", use_in_chat: 0 }), []);
  assert.deepEqual(memoriaParaPrompt(filas, { mode: "DESACTIVADA", use_in_chat: 1 }), []);
  assert.equal(memoriaParaPrompt(filas, { mode: "EXPLICITA", use_in_chat: 1 }).length, 1);
});

test("orquestador: SOLO_LOCAL y SIN_IA_EXTERNA no consultan Gemini aunque haya clave", async () => {
  const registro = crearRegistro({
    clavesIA: () => ({ gemini: true }),
    obtenerClima: async () => ({ fuente: "simulada", actual: {}, porDia: {} })
  });
  for (const aiMode of ["SOLO_LOCAL", "SIN_IA_EXTERNA"]) {
    const { envios, fetchFalso } = grabadora();
    const orq = crearOrquestador({ registro, bus: crearBusEventos(), deps: {}, fetchImpl: fetchFalso });
    const salida = await orq.procesar({ mensaje: "clima", usuario: { id: 1 }, prefs: { aiMode }, apiKey: "simulada",
      memoria: [{ valor: "dato privado de prueba" }] });
    assert.equal(envios.length, 0, aiMode);
    assert.equal(salida.proveedor, "nucleo-local");
  }
  const { envios, fetchFalso } = grabadora();
  const orq = crearOrquestador({ registro, bus: crearBusEventos(), deps: {}, fetchImpl: fetchFalso });
  await orq.procesar({ mensaje: "clima", usuario: { id: 1 }, prefs: { aiMode: "AUTOMATICO" }, apiKey: "simulada" });
  assert.equal(envios.length, 1, "control: en AUTOMATICO sí se consulta (simulado)");
});

test("políticas: secretos nunca, sensibles/diario/bienestar/educación solo con autorización; el router no cambia de modo por pedido", () => {
  assert.equal(evaluarEnvio({ tipo: "SECRETA", autorizado: true, proveedorExterno: true }).permitido, false);
  assert.equal(evaluarEnvio({ tipo: "SENSIBLE", proveedorExterno: true }).permitido, false);
  for (const categoria of ["diario", "bienestar", "educacion"]) assert.equal(evaluarEnvio({ categoria, proveedorExterno: true }).permitido, false);
  assert.equal(evaluarEnvio({ modo: "SOLO_LOCAL", tipo: "PUBLICA", autorizado: true }).permitido, false);
  const router = crearProviderRouter({
    registry: { obtener: () => ({ configurado: true, credenciales: ["K"], estado: "LISTO" }) },
    capabilities: { soporta: () => true }, claves: { K: "x" }, preferencias: { aiMode: "SOLO_LOCAL" }
  });
  assert.equal(router.seleccionar({ proveedorSolicitado: "openai" }).externo, false, "pedir un proveedor no salta SOLO_LOCAL");
  assert.equal(router.seleccionar({ modo: "AUTOMATICO", datos: "SECRETA" }).externo, false);
});

test("chat: con AI_PROVIDER explícito, si ese proveedor falla no se salta a otro (va al núcleo local)", async (t) => {
  const envios = [];
  const original = globalThis.fetch;
  const antes = { AI_PROVIDER: process.env.AI_PROVIDER, GEMINI_API_KEY: process.env.GEMINI_API_KEY, OPENAI_API_KEY: process.env.OPENAI_API_KEY };
  globalThis.fetch = async (url) => { envios.push(String(url)); return new Response(JSON.stringify({ error: { message: "quota" } }), { status: 429, headers: { "content-type": "application/json" } }); };
  Object.assign(process.env, { AI_PROVIDER: "gemini", GEMINI_API_KEY: "clave-simulada-no-real", OPENAI_API_KEY: "clave-simulada-no-real" });
  t.after(() => { globalThis.fetch = original; for (const [k, v] of Object.entries(antes)) if (v === undefined) delete process.env[k]; else process.env[k] = v; });
  const r = await responderIA({ mensaje: "hola", nombre: "Ana", modulo: "Panel" });
  assert.equal(r.proveedor, "local");
  assert.ok(envios.length >= 1 && envios.every((u) => u.includes("generativelanguage.googleapis.com")), `solo Gemini: ${envios.join(", ")}`);
});

test("4.2 tokens: se informan solo cuando Gemini los devuelve (simulado), nunca estimados", async (t) => {
  const original = globalThis.fetch;
  const antes = { AI_PROVIDER: process.env.AI_PROVIDER, GEMINI_API_KEY: process.env.GEMINI_API_KEY };
  let usage = { promptTokenCount: 321, candidatesTokenCount: 45, totalTokenCount: 366 };
  globalThis.fetch = async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "Respuesta simulada" }] } }], ...(usage ? { usageMetadata: usage } : {}) }), { status: 200, headers: { "content-type": "application/json" } });
  Object.assign(process.env, { AI_PROVIDER: "gemini", GEMINI_API_KEY: "clave-simulada-no-real" });
  t.after(() => { globalThis.fetch = original; for (const [k, v] of Object.entries(antes)) if (v === undefined) delete process.env[k]; else process.env[k] = v; });
  const r = await responderIA({ mensaje: "hola", nombre: "Ana", modulo: "Panel" });
  assert.deepEqual(r.uso, { prompt: 321, salida: 45, total: 366 });
  usage = null;
  assert.equal((await responderIA({ mensaje: "hola", nombre: "Ana", modulo: "Panel" })).uso, null);
});
