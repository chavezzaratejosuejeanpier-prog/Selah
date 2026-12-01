// Fase 12.1 · Migraciones acumuladas de lib/db.mjs sobre bases temporales sintéticas (nunca la real).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { abrirDb, all, get } from "../lib/db.mjs";

const nuevaCarpeta = () => fs.mkdtempSync(path.join(os.tmpdir(), "selah-migra-"));
const columnas = (tabla) => all(`PRAGMA table_info(${tabla})`).map((c) => c.name);
const esquema = () => all("SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY name");
const integra = () => {
  assert.equal(get("PRAGMA integrity_check").integrity_check, "ok");
  assert.deepEqual(all("PRAGMA foreign_key_check"), []);
};

// Base "antigua" sintética: tablas con solo las columnas previas a cada motor (v1 + Memoria/Productividad/Crisis previas).
function crearBaseAntigua(dir, { parcial = false } = {}) {
  const db = new DatabaseSync(path.join(dir, "selah.db"));
  db.exec(`
    CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, created_at TEXT NOT NULL);
    CREATE TABLE messages (id INTEGER PRIMARY KEY AUTOINCREMENT, role TEXT NOT NULL, content TEXT NOT NULL, type TEXT, created_at TEXT NOT NULL);
    CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL);
    CREATE TABLE memory (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, clave TEXT NOT NULL, valor TEXT NOT NULL,
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE (user_id, clave));
    CREATE TABLE tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, title TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0,
      priority TEXT, due TEXT, created_at TEXT NOT NULL, done_at TEXT);
    CREATE TABLE directorio (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, categoria TEXT, telefono TEXT, direccion TEXT,
      enlace TEXT, notas TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    INSERT INTO users (id, name, created_at) VALUES (1, 'Ána Antigua', '2025-01-01'), (2, 'Beto Viejo', '2025-01-02');
    INSERT INTO messages (role, content, created_at) VALUES ('user', 'mensaje v1 sin dueño', '2025-01-01');
    INSERT INTO sessions VALUES ('h1', 1, '2025-01-01', '2099-01-01');
    INSERT INTO memory (user_id, clave, valor, created_at, updated_at) VALUES
      (1, 'color', 'Mi color es verde', '2025-01-01', '2025-01-01'), (2, 'ciudad', 'Vivo en Piura', '2025-01-01', '2025-01-01');
    INSERT INTO tasks (user_id, title, created_at) VALUES (1, 'Tarea de Ana', '2025-01-01'), (2, 'Tarea de Beto', '2025-01-01');
    INSERT INTO directorio (nombre, telefono, created_at, updated_at) VALUES ('Bomberos', '116', '2025-01-01', '2025-01-01');
  `);
  if (parcial) {
    // Migración interrumpida: algunas columnas ya existen pero los rellenos no se hicieron.
    db.exec(`ALTER TABLE memory ADD COLUMN content TEXT; ALTER TABLE memory ADD COLUMN status TEXT NOT NULL DEFAULT 'ACTIVE';
             ALTER TABLE tasks ADD COLUMN status TEXT; ALTER TABLE users ADD COLUMN name_key TEXT;`);
  }
  db.close();
}

test("1. base vacía: crea el esquema completo e íntegro", () => {
  abrirDb(nuevaCarpeta());
  const tablas = esquema().filter((o) => o.type === "table").map((o) => o.name);
  for (const t of ["users", "memory", "memory_tombstones", "tasks", "projects", "crisis_incidents", "habits", "flashcards", "suggestions"]) {
    assert.ok(tablas.includes(t), `falta ${t}`);
  }
  assert.equal(get("PRAGMA journal_mode").journal_mode, "wal");
  integra();
});

test("2, 6, 7. base antigua: añade columnas, rellena y conserva datos por usuario", () => {
  const dir = nuevaCarpeta();
  crearBaseAntigua(dir);
  abrirDb(dir);
  for (const c of ["name_key", "role", "pin_hash", "last_seen"]) assert.ok(columnas("users").includes(c));
  for (const c of ["content", "normalized_content", "status", "category", "sensitivity"]) assert.ok(columnas("memory").includes(c));
  for (const c of ["status", "project_id", "depends_on"]) assert.ok(columnas("tasks").includes(c));
  assert.ok(columnas("directorio").includes("verificado"));
  assert.ok(columnas("sessions").includes("ultima_actividad"));
  // Conservación y rellenos.
  assert.equal(get("SELECT name_key FROM users WHERE id = 1").name_key, "ana antigua");
  assert.equal(get("SELECT role FROM users WHERE id = 2").role, "usuario");
  assert.equal(get("SELECT pin_hash FROM users WHERE id = 1").pin_hash, null, "sin PIN ⇒ requiere asignación por admin");
  assert.equal(get("SELECT content FROM memory WHERE user_id = 1").content, "Mi color es verde");
  assert.equal(get("SELECT status FROM memory WHERE user_id = 2").status, "ACTIVE");
  assert.equal(get("SELECT status FROM tasks WHERE title = 'Tarea de Ana'").status, "PENDING");
  assert.equal(get("SELECT ultima_actividad FROM sessions").ultima_actividad, "2025-01-01");
  assert.equal(get("SELECT COUNT(*) AS c FROM messages WHERE user_id IS NULL").c, 1, "mensajes v1 quedan sin dueño, no se asignan a nadie");
  // Aislamiento: cada fila conserva su dueño.
  assert.deepEqual(all("SELECT user_id, title FROM tasks ORDER BY user_id").map((f) => [f.user_id, f.title]), [[1, "Tarea de Ana"], [2, "Tarea de Beto"]]);
  assert.deepEqual(all("SELECT user_id, content FROM memory ORDER BY user_id").map((f) => f.user_id), [1, 2]);
  integra();
});

test("3, 5. base parcialmente migrada (migración interrumpida): se completa sin perder datos", () => {
  const dir = nuevaCarpeta();
  crearBaseAntigua(dir, { parcial: true });
  abrirDb(dir);
  assert.equal(get("SELECT content FROM memory WHERE user_id = 2").content, "Vivo en Piura", "relleno pendiente aplicado");
  assert.equal(get("SELECT status FROM tasks WHERE user_id = 2").status, "PENDING");
  assert.equal(get("SELECT name_key FROM users WHERE id = 2").name_key, "beto viejo");
  assert.equal(get("SELECT COUNT(*) AS c FROM memory").c, 2);
  integra();
});

test("5. fallo durante la migración (base bloqueada): error explícito, datos intactos y reintento correcto", () => {
  const dir = nuevaCarpeta();
  crearBaseAntigua(dir);
  const bloqueo = new DatabaseSync(path.join(dir, "selah.db"));
  bloqueo.exec("BEGIN EXCLUSIVE");
  assert.throws(() => abrirDb(dir), /locked|busy/i);
  bloqueo.exec("ROLLBACK");
  bloqueo.close();
  abrirDb(dir);
  assert.equal(get("SELECT COUNT(*) AS c FROM memory").c, 2);
  assert.equal(get("SELECT content FROM memory WHERE user_id = 1").content, "Mi color es verde");
  integra();
});

test("4. reejecución: abrir dos veces deja el mismo esquema y los mismos datos", () => {
  const dir = nuevaCarpeta();
  crearBaseAntigua(dir);
  abrirDb(dir);
  const antes = { esquema: esquema(), filas: all("SELECT * FROM memory"), tareas: all("SELECT * FROM tasks") };
  abrirDb(dir);
  assert.deepEqual(esquema(), antes.esquema);
  assert.deepEqual(all("SELECT * FROM memory"), antes.filas);
  assert.deepEqual(all("SELECT * FROM tasks"), antes.tareas);
  integra();
});
