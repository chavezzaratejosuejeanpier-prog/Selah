// Fase 12.1 · Contrato del catálogo de herramientas, verificado por código (sin ejecutar herramientas reales).
import test from "node:test";
import assert from "node:assert/strict";
import { crearRegistro, declaracionesGemini } from "../lib/intelligence/tool-registry.mjs";
import { validarLlamadas } from "../lib/intelligence/validator.mjs";

const registro = crearRegistro({});
const herramientas = [...registro.values()];
const RIESGOS = ["READ_ONLY", "WRITE", "EXTERNAL", "SYSTEM", "SENSITIVE"];
const TIPOS = ["string", "number", "integer", "boolean", "array", "object"];
// Efectos que nunca deben ocurrir sin que la persona apruebe el paso.
const EFECTO_CON_APROBACION = /DELETE|MKDIR|COPY|RENAME|proceso|schedules|memory/i;
const fallos = (regla) => herramientas.filter((h) => !regla(h)).map((h) => h.nombre);

test("catálogo: 150 herramientas con identificador único y válido para function calling", () => {
  assert.equal(herramientas.length, 150);
  assert.equal(new Set(herramientas.map((h) => h.nombre)).size, 150);
  assert.deepEqual(fallos((h) => /^[a-z][a-z0-9_]{2,63}$/.test(h.nombre)), []);
  assert.deepEqual(fallos((h) => typeof h.descripcion === "string" && h.descripcion.length >= 10), []);
});

test("catálogo: esquemas de parámetros cerrados y acotados", () => {
  assert.deepEqual(fallos((h) => h.parametros?.type === "object"), []);
  assert.deepEqual(fallos((h) => (h.parametros.required || []).every((k) => Object.hasOwn(h.parametros.properties || {}, k))), []);
  assert.deepEqual(fallos((h) => Object.values(h.parametros.properties || {}).every((p) => TIPOS.includes(p.type))), []);
  assert.deepEqual(fallos((h) => Object.values(h.parametros.properties || {})
    .filter((p) => p.type === "string").every((p) => p.maxLength || p.enum || p.pattern)), [], "toda cadena tiene límite");
});

test("catálogo: roles, riesgos, aprobaciones, efectos y dependencias coherentes", () => {
  assert.deepEqual(fallos((h) => RIESGOS.includes(h.riesgo)), []);
  assert.deepEqual(fallos((h) => h.roles.length > 0 && h.roles.every((r) => r === "admin" || r === "usuario")), [], "invitado no ejecuta herramientas");
  assert.deepEqual(fallos((h) => !["EXTERNAL", "SYSTEM", "SENSITIVE"].includes(h.riesgo) || h.aprobacion), []);
  assert.deepEqual(fallos((h) => !h.efectos.some((e) => EFECTO_CON_APROBACION.test(e)) || h.aprobacion), []);
  assert.deepEqual(fallos((h) => !h.efectos.length || h.riesgo !== "READ_ONLY"), [], "READ_ONLY no tiene efectos");
  const enviaContenido = (h) => /gemini/i.test(h.dependencia) || (/calendar/i.test(h.dependencia) && h.riesgo !== "READ_ONLY");
  assert.deepEqual(fallos((h) => !enviaContenido(h) || (h.riesgo === "EXTERNAL" && h.aprobacion)), [], "envío a IA o escritura en cuentas: EXTERNAL con aprobación");
  assert.deepEqual(fallos((h) => Number.isInteger(h.timeoutMs) && h.timeoutMs > 0 && h.timeoutMs <= 60_000), []);
  assert.deepEqual(fallos((h) => typeof h.ejecutar === "function"), []);
  // Las dos de Calendar son stubs "sin configurar": sin verificación hasta que exista el conector.
  assert.deepEqual(fallos((h) => typeof h.verificar === "function" || /sin configurar/.test(h.dependencia)), []);
  assert.equal(registro.get("delete_memory").riesgo, "SENSITIVE");
});

test("catálogo: lo que ve el modelo depende del rol", () => {
  assert.equal(declaracionesGemini(registro, "invitado").length, 0);
  const nombresUsuario = declaracionesGemini(registro, "usuario").map((d) => d.name);
  for (const soloAdmin of herramientas.filter((h) => !h.roles.includes("usuario"))) assert.ok(!nombresUsuario.includes(soloAdmin.nombre));
});

test("solicitudes manipuladas: herramienta inventada, rol ajeno, tipos y parámetros extra", () => {
  const { aceptadas, rechazadas } = validarLlamadas([
    { name: "borrar_todo_el_disco", args: {} },
    { name: "list_running_processes", args: {} },
    { name: "create_schedule", args: { nombre: "x", hora: "25:99", accion: "texto" } },
    { name: "create_schedule", args: { nombre: "x".repeat(500), hora: "08:00", accion: "texto" } },
    { name: "create_schedule", args: { nombre: "Aviso", hora: "08:00", accion: "texto", userId: 1, rol: "admin" } }
  ], registro, { rol: "usuario" });
  assert.equal(rechazadas.length, 4);
  assert.equal(aceptadas.length, 1);
  assert.deepEqual(Object.keys(aceptadas[0].parametros).sort(), ["accion", "hora", "nombre"], "userId/rol inyectados se descartan");
  assert.equal(validarLlamadas([{ name: "get_weather", args: {} }], registro, { rol: "invitado" }).aceptadas.length, 0);
  assert.ok(validarLlamadas(Array.from({ length: 30 }, () => ({ name: "get_weather", args: {} })), registro, { rol: "usuario", maximo: 12 }).aceptadas.length <= 12);
});
