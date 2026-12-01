// ==========================================================
// lib/restore.mjs · Restauración controlada de un respaldo
// Solo repone datos del usuario actual. Las columnas están
// en lista blanca y el user_id siempre se fuerza en el servidor.
// No se restauran usuarios, sesiones, PIN ni bitácora.
// ==========================================================
import { transaccion, run, all, get } from "./db.mjs";
import { hashContenido } from "./memory/deduplication.mjs";

const TABLAS = {
  messages: ["role", "content", "type", "module", "provider", "created_at"],
  moods: ["score", "energy", "tags", "note", "created_at"],
  tasks: ["title", "done", "priority", "due", "created_at", "done_at"],
  notes: ["title", "body", "tags", "created_at"],
  routines: ["level", "title", "items", "streak", "last_done", "created_at"],
  readings: ["kind", "bpm", "stress", "sleep", "energy", "temp", "note", "created_at"],
  notifications: ["kind", "title", "body", "read", "created_at"],
  progress: ["kind", "detail", "value", "created_at"],
  reports: ["kind", "score", "detail", "created_at"],
  connectors: ["provider", "status", "config", "updated_at"],
  memory: ["clave", "valor", "category", "title", "content", "normalized_content", "source_type", "tags", "importance",
    "verification_status", "sensitivity", "status", "valid_from", "valid_until", "created_at", "updated_at"],
  schedules: ["nombre", "hora", "accion", "mensaje", "activo", "last_run", "created_at"],
  flashcards: ["frente", "dorso", "fase", "intervalo", "facilidad", "repeticiones", "aciertos", "fallos", "proxima", "last_review", "created_at"],
  biblioteca: ["tipo", "consulta", "titulo", "texto", "fuente", "enlace", "guardado", "actualizado"],
  directorio: ["nombre", "categoria", "telefono", "direccion", "enlace", "notas", "created_at", "updated_at"]
};

const MAX_FILAS = 5000;
const IGNORADAS = new Set(["users", "sessions", "audit", "settings"]);

/** Error del contenido del respaldo (400): se detecta antes de tocar la base. */
export class RespaldoInvalido extends Error {}

export function validarRespaldo(datos) {
  if (!datos || typeof datos !== "object" || !datos.tablas || typeof datos.tablas !== "object" || Array.isArray(datos.tablas)) {
    throw new RespaldoInvalido("El respaldo no contiene una sección de tablas.");
  }
  for (const [tabla, filas] of Object.entries(datos.tablas)) {
    if (IGNORADAS.has(tabla)) continue;
    if (!Object.hasOwn(TABLAS, tabla)) throw new RespaldoInvalido(`Tabla no restaurable: ${tabla}`);
    if (!Array.isArray(filas)) throw new RespaldoInvalido(`Datos inválidos en la tabla ${tabla}.`);
    if (filas.length > MAX_FILAS) throw new RespaldoInvalido(`Demasiadas filas en ${tabla} (máximo ${MAX_FILAS}).`);
  }
  return true;
}

const seInserta = (tabla, fila, columnas) => fila && typeof fila === "object" && !Array.isArray(fila)
  && !(tabla === "memory" && fila.status === "DELETED") && columnas.some((c) => fila[c] !== undefined);

/** Tipos, fechas y columnas obligatorias de cada fila que se insertaría. Sin efectos. */
function validarFilas(datos) {
  for (const [tabla, columnas] of Object.entries(TABLAS)) {
    const filas = Array.isArray(datos.tablas[tabla]) ? datos.tablas[tabla] : [];
    if (!filas.length) continue;
    const requeridas = all(`PRAGMA table_info(${tabla})`)
      .filter((c) => c.notnull && c.dflt_value === null && !c.pk && columnas.includes(c.name)).map((c) => c.name);
    filas.forEach((fila, i) => {
      if (!seInserta(tabla, fila, columnas)) return;
      const donde = `${tabla}, fila ${i + 1}`;
      for (const c of requeridas) {
        if (fila[c] === undefined || fila[c] === null || fila[c] === "") throw new RespaldoInvalido(`Falta ${c} en ${donde}.`);
      }
      for (const c of columnas) {
        const v = fila[c];
        if (v === undefined || v === null) continue;
        if (!["string", "number", "boolean", "object"].includes(typeof v) || (typeof v === "number" && !Number.isFinite(v))) {
          throw new RespaldoInvalido(`Valor inválido en ${c} (${donde}).`);
        }
        if (c.endsWith("_at") && (typeof v !== "string" || !Number.isFinite(Date.parse(v)))) {
          throw new RespaldoInvalido(`Fecha inválida en ${c} (${donde}).`);
        }
      }
    });
  }
}

export function restaurarDatos(userId, datos) {
  validarRespaldo(datos);
  validarFilas(datos);
  const resumen = {};

  transaccion(() => {
    for (const [tabla, columnas] of Object.entries(TABLAS)) {
      const filas = Array.isArray(datos.tablas[tabla]) ? datos.tablas[tabla] : [];
      const global = !all(`PRAGMA table_info(${tabla})`).some((c) => c.name === "user_id");
      if (global) run(`DELETE FROM ${tabla}`);
      else run(`DELETE FROM ${tabla} WHERE user_id = ?`, userId);

      for (const fila of filas) {
        if (!fila || typeof fila !== "object" || Array.isArray(fila)) continue;
        // Un recuerdo borrado no se reintroduce: ni si el respaldo lo marca DELETED ni si
        // existe su tombstone (memory_tombstones no se toca al restaurar).
        if (tabla === "memory" && (fila.status === "DELETED" ||
            get("SELECT 1 AS ok FROM memory_tombstones WHERE user_id = ? AND hash = ?", userId, hashContenido(fila.content || fila.valor || ""))?.ok)) {
          resumen.memory_omitidos = (resumen.memory_omitidos || 0) + 1;
          continue;
        }
        const usables = columnas.filter((c) => Object.hasOwn(fila, c) && fila[c] !== undefined);
        if (!usables.length) continue;
        const convertido = usables.map((c) => {
          const valor = fila[c];
          return typeof valor === "object" && valor !== null ? JSON.stringify(valor) : valor;
        });
        const nombres = global ? usables : ["user_id", ...usables];
        const valores = global ? convertido : [userId, ...convertido];
        const marcadores = valores.map(() => "?").join(", ");
        run(`INSERT INTO ${tabla} (${nombres.join(", ")}) VALUES (${marcadores})`, ...valores);
      }
      resumen[tabla] = filas.length - (tabla === "memory" ? resumen.memory_omitidos || 0 : 0);
    }
  });

  return resumen;
}
