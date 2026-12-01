import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { crearConnectorRegistry, ESTADOS } from "../lib/connectors/registry.mjs";
import { crearCapabilities } from "../lib/connectors/capabilities.mjs";
import { crearProviderRouter, MODOS } from "../lib/connectors/provider-router.mjs";
import { seleccionarHerramientas } from "../lib/connectors/tool-selector.mjs";
import { crearCredentialManager } from "../lib/connectors/credentials.mjs";
import { evaluarEnvio } from "../lib/connectors/privacy.mjs";
import { crearUsage } from "../lib/connectors/usage.mjs";
import { crearRetryPolicy } from "../lib/connectors/retry.mjs";
import { detectarOllama, estadoLocalGeneral } from "../lib/connectors/local-ai.mjs";
import { crearDiagnosticoConnectors } from "../lib/connectors/diagnostics.mjs";
import { crearConnectorsEngine } from "../lib/connectors/engine.mjs";
import { crearRegistro } from "../lib/intelligence/tool-registry.mjs";
import { interpretarComandoVoz } from "../public/js/voice/commands.js";

const claves = { GEMINI_API_KEY: true, AI_API_KEY: false, OPENAI_API_KEY: false, TELEGRAM_BOT_TOKEN: false };
const registry = crearConnectorRegistry({ claves });
const capabilities = crearCapabilities();
const router = crearProviderRouter({ registry, capabilities, claves, preferencias: {} });
const ejecutor = () => ({ ok: true });
const herramientas = new Map([
  ["get_weather", { nombre: "get_weather", descripcion: "Clima", categoria: "territorio", disponible: true, roles: ["admin", "usuario"], riesgo: "READ_ONLY", parametros: { properties: {}, required: [] } }],
  ["list_tasks", { nombre: "list_tasks", descripcion: "Tareas", categoria: "productividad", disponible: true, roles: ["admin", "usuario"], riesgo: "READ_ONLY", parametros: { properties: {}, required: [] } }],
  ["open_application", { nombre: "open_application", descripcion: "Apps", categoria: "sistema", disponible: true, roles: ["admin"], riesgo: "SYSTEM", parametros: { properties: {}, required: [] } }],
  ["mcp_tool", { nombre: "mcp_tool", descripcion: "MCP", categoria: "conexiones", disponible: false, roles: ["admin"], riesgo: "SYSTEM", parametros: { properties: {}, required: [] } }]
]);
const diag = crearDiagnosticoConnectors();
const engine = crearConnectorsEngine({ claves, herramientas, diagnostico: diag });

test("1-7. registro de conectores y estados reales", () => {
  const lista = registry.listar();
  assert.ok(lista.length >= 18);
  assert.equal(registry.obtener("gemini").configurado, true);
  assert.equal(registry.obtener("gemini").estado, "PENDIENTE_VALIDACION");
  assert.equal(registry.obtener("openai").estado, "NO_CONFIGURADO");
  assert.equal(registry.obtener("telegram").estado, "DESHABILITADO");
  assert.equal(registry.obtener("inexistente"), null);
  assert.ok(ESTADOS.includes("PENDIENTE_VALIDACION"));
  registry.validar("gemini", { estado: "DISPONIBLE", motivo: "prueba simulada" });
  assert.ok(registry.resumen().verificadas.includes("gemini"));
  assert.equal(registry.validar("gemini", { estado: "INVALIDO" }).ok, false);
});

test("8-15. capacidades y router", () => {
  const caps = capabilities.paraProveedor("gemini");
  assert.ok(caps.some((c) => c.capacidad === "FUNCTION_CALLING" && c.estado === "IMPLEMENTADO_SIN_VALIDAR"));
  assert.equal(capabilities.soporta("local-rules", "FUNCTION_CALLING"), false);
  const auto = router.seleccionar({ tarea: "TEXT_GENERATION", datos: "PUBLICA" });
  assert.equal(auto.proveedor, "gemini");
  assert.equal(auto.externo, true);
  const local = router.seleccionar({ tarea: "TEXT_GENERATION", datos: "PRIVADA" });
  assert.equal(local.proveedor, "local-rules");
  assert.equal(local.datosEnviados, false);
  const modoLocal = router.seleccionar({ modo: "SOLO_LOCAL", datos: "PUBLICA" });
  assert.equal(modoLocal.externo, false);
  assert.ok(MODOS.includes("SIN_IA_EXTERNA"));
  const sinRed = router.seleccionar({ conectividad: false });
  assert.equal(sinRed.proveedor, "local-rules");
  const incompatible = router.seleccionar({ tarea: "VISION", proveedorSolicitado: "local-rules" });
  assert.equal(incompatible.proveedor, "local-rules");
});

test("16-22. selección contextual de herramientas", () => {
  const r = seleccionarHerramientas({ objetivo: "consulta el clima", herramientas, rol: "usuario", maximo: 5 });
  assert.ok(r.enviadas.includes("get_weather"));
  assert.equal(r.enviadas.includes("mcp_tool"), false);
  assert.ok(r.candidatas <= herramientas.size);
  assert.ok(r.ms >= 0);
  assert.equal(r.nota.includes("no concede permisos"), true);
  const academicas = seleccionarHerramientas({ objetivo: "tutor de biología", herramientas, rol: "usuario" });
  assert.ok(academicas.categorias.length > 0);
  const admin = seleccionarHerramientas({ objetivo: "abre aplicación", herramientas, rol: "admin" });
  assert.ok(admin.enviadas.includes("open_application"));
  const invitado = seleccionarHerramientas({ objetivo: "abre aplicación", herramientas, rol: "invitado" });
  assert.equal(invitado.enviadas.includes("open_application"), false);
});

test("23-30. credenciales, privacidad, cuotas y retry", () => {
  const cred = crearCredentialManager({ claves });
  assert.equal(cred.estado("GEMINI_API_KEY").estado, "CONFIGURADO");
  assert.equal(JSON.stringify(cred.listar(["GEMINI_API_KEY"])).includes("true"), true);
  assert.equal(JSON.stringify(cred.listar(["GEMINI_API_KEY"])).includes("AIza"), false);
  assert.match(cred.revocar("GEMINI_API_KEY").instruccion, /\.env/);
  assert.equal(evaluarEnvio({ tipo: "SECRETA", proveedorExterno: true }).permitido, false);
  assert.equal(evaluarEnvio({ tipo: "SENSIBLE", proveedorExterno: true }).permitido, false);
  assert.equal(evaluarEnvio({ tipo: "SENSIBLE", autorizado: true, proveedorExterno: true }).permitido, true);
  assert.equal(evaluarEnvio({ categoria: "diario", proveedorExterno: true }).permitido, false);
  const usage = crearUsage();
  assert.equal(usage.estado("gemini").cuotaRestante, "DESCONOCIDA");
  usage.registrar("gemini", { tokens: 10 });
  assert.equal(usage.estado("gemini").tokensInformados, 10);
  const retry = crearRetryPolicy();
  assert.equal(retry.clasificar({ message: "HTTP 401" }), "AUTENTICACION");
  assert.equal(retry.debeReintentar("g", { message: "HTTP 401" }, 0), false);
  assert.equal(retry.debeReintentar("g", { message: "timeout" }, 0), true);
  retry.registrarFallo("g", new Error("timeout"));
  assert.ok(retry.estado("g").fallos >= 1);
});

test("31-40. IA local, motor, herramientas y seguridad", async () => {
  const local = detectarOllama({ existe: () => false });
  assert.equal(local.estado, "NO_DISPONIBLE");
  assert.equal(local.instalado, false);
  assert.equal(estadoLocalGeneral({ ollama: local }).ocr.estado, "NO_DISPONIBLE");
  const estado = await engine.estado();
  assert.equal(estado.conectores.length >= 18, true);
  assert.equal(estado.credenciales, undefined);
  const ruta = engine.ruta({ datos: "SENSIBLE" });
  assert.equal(ruta.externo, false);
  assert.ok(diag.instantanea().consultas > 0);
  const registro = crearRegistro({ connectors: engine });
  assert.equal(registro.size, 150);
  for (const id of ["list_connectors", "get_provider_capabilities", "select_preferred_provider", "get_local_ocr_status"]) {
    assert.ok(registro.has(id), `Falta ${id}`);
  }
  assert.equal(interpretarComandoVoz("cambia al modo solo local").tipo, "CONECTORES_SOLO_LOCAL");
  assert.equal(interpretarComandoVoz("qué proveedores tienes disponibles").tipo, "CONECTORES_PROVEEDORES");
  assert.equal(ejecutor().ok, true);
});
