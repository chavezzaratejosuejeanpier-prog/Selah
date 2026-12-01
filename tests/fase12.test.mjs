// Fase 12 · Regresiones de seguridad y confiabilidad (base temporal, sin red).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { abrirDb, all, get, run, ahora } from "../lib/db.mjs";
import { crearMemoryStore } from "../lib/memory/store.mjs";
import { restaurarDatos } from "../lib/restore.mjs";
import { cifrarRespaldo, descifrarRespaldo } from "../lib/backup.mjs";
import { crearSugerencias } from "../lib/productivity/suggestions.mjs";
import { ejecutarProgramaciones } from "../lib/scheduler.mjs";

const temporal = fs.mkdtempSync(path.join(os.tmpdir(), "selah-fase12-"));
abrirDb(temporal);
for (const id of [1, 2]) {
  run("INSERT OR IGNORE INTO users (id, name, name_key, role, created_at) VALUES (?, ?, ?, 'usuario', ?)", id, `U${id}`, `u${id}`, ahora());
}
const store = crearMemoryStore({ all, get, run, ahora });
// Igual que construirRespaldo() en server.mjs para la tabla memory.
const exportarMemoria = (userId) => all("SELECT * FROM memory WHERE user_id = ? AND status != 'DELETED'", userId);

test("restauración: un recuerdo eliminado no vuelve aunque el respaldo sea anterior al borrado", () => {
  const borrado = store.crear(1, { contenido: "Mi clave del casillero es azul" });
  const archivado = store.crear(1, { contenido: "Prefiero el té verde" });
  store.cambiarEstado(1, archivado.id, "ARCHIVED");
  store.crear(1, { contenido: "Estudio ingeniería" });
  // Respaldo cifrado tomado ANTES del borrado (contiene el recuerdo como ACTIVE).
  const viejo = descifrarRespaldo(cifrarRespaldo({ tablas: { memory: exportarMemoria(1) } }, "clave-de-prueba"), "clave-de-prueba");
  store.cambiarEstado(1, borrado.id, "DELETED");

  const resumen = restaurarDatos(1, viejo);
  const filas = store.listar(1, { estado: null, limite: 100 });
  const contenidos = filas.map((f) => f.contenido);
  assert.ok(!contenidos.includes("Mi clave del casillero es azul"), "el tombstone debe impedir la reintroducción");
  assert.equal(resumen.memory_omitidos, 1);
  assert.equal(filas.find((f) => f.contenido === "Prefiero el té verde")?.status, "ARCHIVED", "el estado se conserva");
  assert.ok(contenidos.includes("Estudio ingeniería"));
});

test("restauración: filas DELETED dentro del respaldo se omiten aunque se pierdan los tombstones", () => {
  const datos = { tablas: { memory: [
    { clave: "x", valor: "Dato que el usuario borró", content: "Dato que el usuario borró", status: "DELETED", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" },
    { clave: "y", valor: "Dato vigente", content: "Dato vigente", status: "ACTIVE", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" }
  ] } };
  run("DELETE FROM memory_tombstones WHERE user_id = 2");
  const resumen = restaurarDatos(2, datos);
  const contenidos = store.listar(2, { estado: null, limite: 100 }).map((f) => f.contenido);
  assert.deepEqual(contenidos, ["Dato vigente"]);
  assert.equal(resumen.memory_omitidos, 1);
});

test("restauración: no toca recuerdos ni tombstones de otro usuario", () => {
  const ajeno = store.crear(2, { contenido: "Recuerdo privado del usuario dos" });
  restaurarDatos(1, { tablas: { memory: [] } });
  assert.ok(store.obtener(2, ajeno.id));
});

test("horario de silencio: bordes 21:59, 22:00, 06:59, 07:00 y cambio de día", () => {
  const en = (iso) => crearSugerencias({ all, get, run, ahora, ahoraMs: () => new Date(iso).getTime() }).enSilencio();
  assert.equal(en("2026-12-01T21:59:59"), false);
  assert.equal(en("2026-12-01T22:00:00"), true);
  assert.equal(en("2026-12-01T23:59:59"), true);
  assert.equal(en("2026-12-02T00:00:00"), true);
  assert.equal(en("2026-12-02T06:59:59"), true);
  assert.equal(en("2026-12-02T07:00:00"), false);
});

test("programador: una programación se ejecuta una sola vez por día, también tras reinicio o ticks solapados", async () => {
  run("INSERT INTO schedules (user_id, nombre, hora, accion, mensaje, activo, created_at) VALUES (1, 'Agua', '09:15', 'texto', 'Toma agua', 1, ?)", ahora());
  const contar = () => get("SELECT COUNT(*) AS c FROM notifications WHERE user_id = 1 AND title LIKE 'Programación: Agua%'").c;
  const hora = new Date("2026-12-01T09:15:05");
  // Dos ticks del mismo minuto en paralelo (intervalo de 30 s con red lenta).
  const [a, b] = await Promise.all([ejecutarProgramaciones(hora), ejecutarProgramaciones(new Date("2026-12-01T09:15:35"))]);
  assert.equal(a + b, 1);
  // "Reinicio": nueva llamada el mismo día no duplica; al día siguiente sí corre.
  assert.equal(await ejecutarProgramaciones(hora), 0);
  assert.equal(contar(), 1);
  assert.equal(await ejecutarProgramaciones(new Date("2026-12-02T09:15:10")), 1);
  assert.equal(await ejecutarProgramaciones(new Date("2026-12-02T09:16:00")), 0);
  assert.equal(contar(), 2);
});

test("eliminar purga el texto del recuerdo; archivar lo conserva; el tombstone no guarda texto", () => {
  const texto = "Mi alergia secreta es al maní tostado";
  const borrar = store.crear(1, { contenido: texto, title: "Alergia", tags: ["salud"], source_reference: "chat:42" });
  const archivar = store.crear(1, { contenido: "Me gusta el ajedrez rápido" });
  assert.equal(store.cambiarEstado(1, borrar.id, "DELETED").ok, true);
  store.cambiarEstado(1, archivar.id, "ARCHIVED");

  const fila = get("SELECT * FROM memory WHERE id = ?", borrar.id);
  assert.equal(fila.status, "DELETED");
  const volcado = JSON.stringify(fila).toLowerCase();
  for (const fragmento of ["alergia", "maní", "mani", "salud", "chat:42"]) assert.ok(!volcado.includes(fragmento), `queda "${fragmento}"`);
  const tumba = get("SELECT * FROM memory_tombstones WHERE memory_id = ?", borrar.id);
  assert.match(tumba.hash, /^[0-9a-f]{40}$/);
  assert.ok(!JSON.stringify(tumba).toLowerCase().includes("alergia"));
  assert.equal(store.obtener(1, archivar.id).contenido, "Me gusta el ajedrez rápido");
  assert.equal(store.cambiarEstado(1, borrar.id, "ACTIVE").ok, false, "DELETED es terminal");

  // Un respaldo anterior al borrado sigue sin reintroducirlo (tombstone válido).
  const resumen = restaurarDatos(1, { tablas: { memory: [{ clave: "x", valor: texto, content: texto, status: "ACTIVE", created_at: "2026-01-01", updated_at: "2026-01-01" }] } });
  assert.equal(resumen.memory_omitidos, 1);
});

test("Fase 12.2: la validación previa no bloquea filas DELETED que de todos modos se omiten", () => {
  const resumen = restaurarDatos(1, { tablas: { memory: [{ status: "DELETED", content: "sin fechas" }] } });
  assert.equal(resumen.memory_omitidos, 1);
});
