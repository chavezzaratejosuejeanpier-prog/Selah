// ==========================================================
// lib/db.mjs · Base de datos SQLite nativa de Node (node:sqlite)
// Sin instalar nada. Un solo archivo: selah.db
//
// Organización (tablas y relaciones):
//   users 1─N sessions        sesiones del navegador
//   users 1─N messages        historial de conversación
//   users 1─N moods           chequeos de ánimo
//   users 1─N tasks           metas / pendientes
//   users 1─N notes           "Mis conocimientos"
//   users 1─N routines        rutinas con racha
//   users 1─N readings        biometría (pulso, estrés, energía)
//   users 1─N notifications   avisos internos
//   users 1─N progress        eventos de progreso
//   users 1─N reports         análisis de originalidad
//   users 1─N connectors      estado de integraciones
//   users 1─N prefs           preferencias (clave/valor JSON)
//   users 1─N audit           bitácora de seguridad
// ==========================================================
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

let db = null;
let rutaDb = "";

const ESQUEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    name_key TEXT UNIQUE,
    email TEXT,
    role TEXT NOT NULL DEFAULT 'usuario',
    pin_hash TEXT,
    created_at TEXT NOT NULL,
    last_seen TEXT
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS prefs (
    user_id INTEGER NOT NULL,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, key),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation_id INTEGER,
    user_id INTEGER,
    role TEXT NOT NULL CHECK (role IN ('user','assistant','system')),
    content TEXT NOT NULL,
    type TEXT DEFAULT 'text',
    module TEXT,
    provider TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS moods (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    score INTEGER NOT NULL,
    energy INTEGER,
    tags TEXT,
    note TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0,
    priority TEXT DEFAULT 'media',
    due TEXT,
    descripcion TEXT,
    categoria TEXT,
    duracion_estimada INTEGER,
    status TEXT NOT NULL DEFAULT 'PENDING',
    project_id INTEGER,
    depends_on TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT,
    done_at TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    nombre TEXT NOT NULL,
    descripcion TEXT,
    objetivo TEXT,
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    fecha_inicio TEXT,
    fecha_objetivo TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS milestones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    project_id INTEGER NOT NULL,
    nombre TEXT NOT NULL,
    fecha TEXT,
    estado TEXT NOT NULL DEFAULT 'PENDING',
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS agenda_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    titulo TEXT NOT NULL,
    inicio TEXT NOT NULL,
    fin TEXT,
    descripcion TEXT,
    recordatorio_min INTEGER,
    recurrencia TEXT,
    status TEXT NOT NULL DEFAULT 'ACTIVO',
    fuente TEXT NOT NULL DEFAULT 'local',
    created_at TEXT NOT NULL,
    updated_at TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS focus_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    task_id INTEGER,
    inicio TEXT NOT NULL,
    fin TEXT,
    pausa_ms INTEGER NOT NULL DEFAULT 0,
    duracion_ms INTEGER,
    status TEXT NOT NULL DEFAULT 'RUNNING',
    creado TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS suggestions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    categoria TEXT NOT NULL,
    mensaje TEXT NOT NULL,
    motivo TEXT NOT NULL,
    estado TEXT NOT NULL DEFAULT 'PENDIENTE',
    creado TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS generated_documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    nombre TEXT NOT NULL,
    mime TEXT NOT NULL,
    bytes INTEGER NOT NULL,
    tipo TEXT NOT NULL,
    creado TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    tags TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS routines (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    level TEXT NOT NULL,
    title TEXT NOT NULL,
    items TEXT NOT NULL,
    streak INTEGER NOT NULL DEFAULT 0,
    last_done TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS readings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    kind TEXT NOT NULL,
    bpm INTEGER,
    stress INTEGER,
    sleep REAL,
    energy INTEGER,
    temp REAL,
    note TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    kind TEXT DEFAULT 'info',
    title TEXT NOT NULL,
    body TEXT,
    read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    kind TEXT NOT NULL,
    detail TEXT,
    value REAL DEFAULT 1,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    kind TEXT NOT NULL,
    score REAL NOT NULL,
    detail TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS connectors (
    user_id INTEGER NOT NULL,
    provider TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pendiente',
    config TEXT,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, provider),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS memory (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    clave TEXT NOT NULL,
    valor TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'personal',
    title TEXT,
    content TEXT,
    normalized_content TEXT,
    source_type TEXT NOT NULL DEFAULT 'usuario',
    source_reference TEXT,
    tags TEXT NOT NULL DEFAULT '[]',
    importance REAL NOT NULL DEFAULT 0.5,
    verification_status TEXT NOT NULL DEFAULT 'NO_CONFIRMADO',
    sensitivity TEXT NOT NULL DEFAULT 'normal',
    last_accessed_at TEXT,
    valid_from TEXT,
    valid_until TEXT,
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    supersedes_id INTEGER,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (user_id, clave),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS memory_tombstones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    hash TEXT NOT NULL,
    memory_id INTEGER,
    creado TEXT NOT NULL,
    UNIQUE (user_id, hash),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS memory_settings (
    user_id INTEGER NOT NULL,
    mode TEXT NOT NULL DEFAULT 'EXPLICITA',
    use_in_chat INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS schedules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    nombre TEXT NOT NULL,
    hora TEXT NOT NULL,
    accion TEXT NOT NULL,
    mensaje TEXT,
    activo INTEGER NOT NULL DEFAULT 1,
    last_run TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS flashcards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    frente TEXT NOT NULL,
    dorso TEXT NOT NULL,
    fase INTEGER NOT NULL DEFAULT 0,
    intervalo INTEGER NOT NULL DEFAULT 1,
    facilidad REAL NOT NULL DEFAULT 2.5,
    repeticiones INTEGER NOT NULL DEFAULT 0,
    aciertos INTEGER NOT NULL DEFAULT 0,
    fallos INTEGER NOT NULL DEFAULT 0,
    proxima TEXT,
    last_review TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS biblioteca (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    tipo TEXT NOT NULL,
    consulta TEXT NOT NULL,
    titulo TEXT NOT NULL,
    texto TEXT NOT NULL,
    fuente TEXT NOT NULL,
    enlace TEXT,
    guardado TEXT NOT NULL,
    actualizado TEXT NOT NULL,
    UNIQUE (user_id, tipo, consulta),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS directorio (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    categoria TEXT NOT NULL,
    telefono TEXT,
    direccion TEXT,
    enlace TEXT,
    notas TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS academic_subjects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    nombre TEXT NOT NULL,
    descripcion TEXT,
    objetivo TEXT,
    nivel TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS study_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    subject_id INTEGER,
    tema TEXT,
    objetivo TEXT,
    inicio TEXT NOT NULL,
    fin TEXT,
    estado TEXT NOT NULL DEFAULT 'EN_CURSO',
    resultado TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS assessments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    subject_id INTEGER,
    tema TEXT,
    preguntas TEXT NOT NULL,
    respuestas TEXT NOT NULL DEFAULT '[]',
    resultado TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS habits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    nombre TEXT NOT NULL,
    frecuencia TEXT,
    objetivo TEXT,
    unidad TEXT,
    activo INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS habit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    habit_id INTEGER NOT NULL,
    fecha TEXT NOT NULL,
    valor REAL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS sleep_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    inicio TEXT NOT NULL,
    fin TEXT NOT NULL,
    minutos INTEGER NOT NULL,
    interrupciones INTEGER,
    calidad TEXT,
    notas TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS activity_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    tipo TEXT NOT NULL,
    minutos INTEGER,
    distancia REAL,
    notas TEXT,
    fuente TEXT NOT NULL DEFAULT 'manual',
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS breathing_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    patron TEXT NOT NULL,
    duracion_seg INTEGER NOT NULL,
    inicio TEXT NOT NULL,
    fin TEXT,
    estado TEXT NOT NULL DEFAULT 'EN_CURSO',
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS spiritual_reflections (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    tipo TEXT NOT NULL,
    texto TEXT NOT NULL,
    fuente TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS crisis_incidents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    titulo TEXT NOT NULL,
    tipo TEXT,
    ubicacion TEXT,
    fecha TEXT,
    descripcion TEXT,
    fuente TEXT,
    estado TEXT NOT NULL DEFAULT 'REGISTRADO',
    responsable TEXT,
    notas TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS crisis_simulations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    escenario TEXT NOT NULL,
    estado TEXT NOT NULL DEFAULT 'DETENIDO',
    inicio TEXT,
    fin TEXT,
    eventos TEXT NOT NULL DEFAULT '[]',
    creado TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS audit (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    action TEXT NOT NULL,
    ip TEXT,
    meta TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT
  );
`;

// Los índices se crean DESPUÉS de migrar columnas: una base antigua
// puede no tener todavía messages.user_id.
const INDICES = `
  CREATE INDEX IF NOT EXISTS idx_messages_user ON messages(user_id, id);
  CREATE INDEX IF NOT EXISTS idx_moods_user ON moods(user_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_tasks_user ON tasks(user_id, done);
  CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(user_id, project_id, status);
  CREATE INDEX IF NOT EXISTS idx_projects_user ON projects(user_id, status);
  CREATE INDEX IF NOT EXISTS idx_events_user_inicio ON agenda_events(user_id, inicio);
  CREATE INDEX IF NOT EXISTS idx_focus_user ON focus_sessions(user_id, inicio);
  CREATE INDEX IF NOT EXISTS idx_suggestions_user ON suggestions(user_id, estado);
  CREATE INDEX IF NOT EXISTS idx_readings_user ON readings(user_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, read);
  CREATE INDEX IF NOT EXISTS idx_audit_user ON audit(user_id, id);
  CREATE INDEX IF NOT EXISTS idx_memory_user ON memory(user_id);
  CREATE INDEX IF NOT EXISTS idx_memory_user_status ON memory(user_id, status, category);
  CREATE INDEX IF NOT EXISTS idx_memory_normalized ON memory(user_id, normalized_content);
  CREATE INDEX IF NOT EXISTS idx_tombstones_user ON memory_tombstones(user_id, hash);
  CREATE INDEX IF NOT EXISTS idx_schedules_user ON schedules(user_id, hora);
  CREATE INDEX IF NOT EXISTS idx_flashcards_user ON flashcards(user_id, proxima);
  CREATE INDEX IF NOT EXISTS idx_biblioteca_user ON biblioteca(user_id, actualizado);
  CREATE INDEX IF NOT EXISTS idx_directorio_categoria ON directorio(categoria);
  CREATE INDEX IF NOT EXISTS idx_subjects_user ON academic_subjects(user_id);
  CREATE INDEX IF NOT EXISTS idx_study_user ON study_sessions(user_id, inicio);
  CREATE INDEX IF NOT EXISTS idx_assess_user ON assessments(user_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_habits_user ON habits(user_id, activo);
  CREATE INDEX IF NOT EXISTS idx_habit_logs_user ON habit_logs(user_id, fecha);
  CREATE INDEX IF NOT EXISTS idx_sleep_user ON sleep_logs(user_id, inicio);
  CREATE INDEX IF NOT EXISTS idx_activity_user ON activity_logs(user_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_breathing_user ON breathing_sessions(user_id, inicio);
  CREATE INDEX IF NOT EXISTS idx_incidentes_user ON crisis_incidents(user_id, estado);
  CREATE INDEX IF NOT EXISTS idx_simulaciones_user ON crisis_simulations(user_id, estado);
`;

export function abrirDb(raiz) {
  rutaDb = path.join(raiz, "selah.db");
  db = new DatabaseSync(rutaDb);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 4000;");
  db.exec(ESQUEMA);

  // La base antigua (v1) tenía otras columnas. Las agregamos sin borrar datos.
  asegurarColumna("users", "name_key", "TEXT");
  asegurarColumna("users", "role", "TEXT NOT NULL DEFAULT 'usuario'");
  asegurarColumna("users", "pin_hash", "TEXT");
  asegurarColumna("users", "last_seen", "TEXT");

  asegurarColumna("messages", "user_id", "INTEGER");
  asegurarColumna("messages", "module", "TEXT");
  asegurarColumna("messages", "provider", "TEXT");
  // Crisis Intelligence v1: procedencia verificable del directorio, sin borrar contactos.
  for (const [columna, definicion] of Object.entries({
    fuente: "TEXT", verificado: "INTEGER NOT NULL DEFAULT 0", fecha_verificacion: "TEXT"
  })) asegurarColumna("directorio", columna, definicion);

  // Smart Productivity v1: columnas aditivas en tasks; el contenido anterior se conserva.
  for (const [columna, definicion] of Object.entries({
    descripcion: "TEXT", categoria: "TEXT", duracion_estimada: "INTEGER",
    status: "TEXT NOT NULL DEFAULT 'PENDING'", project_id: "INTEGER",
    depends_on: "TEXT NOT NULL DEFAULT '[]'", updated_at: "TEXT"
  })) asegurarColumna("tasks", columna, definicion);
  db.exec("UPDATE tasks SET status = 'PENDING' WHERE status IS NULL OR status = ''");
  db.exec("UPDATE tasks SET depends_on = '[]' WHERE depends_on IS NULL");

  // Memoria Engine v1: columnas nuevas, sin borrar ni reescribir recuerdos existentes.
  for (const [columna, definicion] of Object.entries({
    category: "TEXT NOT NULL DEFAULT 'personal'",
    title: "TEXT",
    content: "TEXT",
    normalized_content: "TEXT",
    source_type: "TEXT NOT NULL DEFAULT 'usuario'",
    source_reference: "TEXT",
    tags: "TEXT NOT NULL DEFAULT '[]'",
    importance: "REAL NOT NULL DEFAULT 0.5",
    verification_status: "TEXT NOT NULL DEFAULT 'NO_CONFIRMADO'",
    sensitivity: "TEXT NOT NULL DEFAULT 'normal'",
    last_accessed_at: "TEXT",
    valid_from: "TEXT",
    valid_until: "TEXT",
    status: "TEXT NOT NULL DEFAULT 'ACTIVE'",
    supersedes_id: "INTEGER"
  })) asegurarColumna("memory", columna, definicion);
  db.exec("UPDATE memory SET content = valor WHERE content IS NULL OR content = ''");
  db.exec("UPDATE memory SET normalized_content = lower(valor) WHERE normalized_content IS NULL");

  asegurarColumna("sessions", "ultima_actividad", "TEXT");
  db.exec("UPDATE sessions SET ultima_actividad = created_at WHERE ultima_actividad IS NULL");

  // Rellenar name_key de usuarios antiguos (para poder iniciar sesión).
  const viejos = db.prepare("SELECT id, name FROM users WHERE name_key IS NULL").all();
  const act = db.prepare("UPDATE users SET name_key = ? WHERE id = ?");
  for (const u of viejos) {
    act.run(normalizarClave(u.name), u.id);
  }

  db.exec(INDICES);

  return { ruta: rutaDb };
}

function asegurarColumna(tabla, columna, definicion) {
  try {
    const columnas = db.prepare(`PRAGMA table_info(${tabla})`).all();
    if (!columnas.some((c) => c.name === columna)) {
      db.exec(`ALTER TABLE ${tabla} ADD COLUMN ${columna} ${definicion}`);
    }
  } catch {
    /* Si la tabla no existe todavía, el esquema la crea después. */
  }
}

/** Normaliza un nombre para comparar sin distinguir tildes ni mayúsculas. */
export function normalizarClave(nombre) {
  return String(nombre || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export const ahora = () => new Date().toISOString();

export function get(sql, ...params) {
  return db.prepare(sql).get(...params);
}
export function all(sql, ...params) {
  return db.prepare(sql).all(...params);
}
export function run(sql, ...params) {
  const r = db.prepare(sql).run(...params);
  return { cambios: Number(r.changes), id: Number(r.lastInsertRowid) };
}
export function transaccion(fn) {
  db.exec("BEGIN");
  try {
    const salida = fn();
    db.exec("COMMIT");
    return salida;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
export function dbCruda() {
  return db;
}
export function rutaBaseDatos() {
  return rutaDb;
}
export function existeDb() {
  return fs.existsSync(rutaDb);
}
