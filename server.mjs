// ==========================================================
// server.mjs · SELAH v3 (local-first)
// Servidor HTTP nativo de Node: sin Express, sin instalar nada.
//
// Capas:
//   1. Estáticos       -> public/
//   2. Sesión          -> cookie HttpOnly + tabla sessions
//   3. API             -> /api/*  (JSON)
//   4. Puentes         -> ElevenLabs, IA, clima, sismos, tsunami,
//                         CISA, OpenStreetMap
//
// Seguridad: CSP, límite de peticiones, validación de origen,
// cuerpo máximo 1 MB, consultas SQL parametrizadas.
// ==========================================================
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { cargarEnv, env, envBool, envNum } from "./lib/env.mjs";
import { abrirDb, ahora, all, get, run, normalizarClave, rutaBaseDatos } from "./lib/db.mjs";
import {
  validarNombre, limpiarTexto, hashPin, verificarPin, nuevoToken,
  hashToken, ipDe, Limitador
} from "./lib/security.mjs";
import {
  responderIA, sintetizar, listarVoces, obtenerClima, obtenerSismos,
  obtenerTsunami, obtenerKev, obtenerTesela, mineriaEnVivo, SITIOS_MINEROS,
  clavesIA, proveedorPreferido, modelosSugeridos, estadoVoz,
  obtenerNoticias, buscarInteligente, describirImagen
} from "./lib/providers.mjs";
import { analizarPlagio } from "./lib/plagio.mjs";
import { listarFuentes, resumenFuentes } from "./lib/fuentes.mjs";
import { cifrarRespaldo, descifrarRespaldo } from "./lib/backup.mjs";
import { validarRespaldo, restaurarDatos, RespaldoInvalido } from "./lib/restore.mjs";
import { buscarUniversal } from "./lib/universal.mjs";
import { sesionInactiva } from "./lib/permisos.mjs";
import { autorizar, capacidadesDe, puede } from "./lib/capacidades.mjs";
import { diagnosticarProveedores, resumenProveedores, sanitizarDetalle } from "./lib/estado-proveedores.mjs";
import { crearRegistro } from "./lib/intelligence/tool-registry.mjs";
import { crearOrquestador, debeOrquestar } from "./lib/intelligence/orchestrator.mjs";
import { crearBusEventos } from "./lib/intelligence/events.mjs";
import { LIMITES } from "./lib/intelligence/config.mjs";
import { MODULOS } from "./public/js/data.js";
import { calcularSiguiente, tarjetasPendientes, esDominada } from "./lib/repaso.mjs";
import { esAntigua, validarEntrada } from "./lib/biblioteca.mjs";
import { extraerRecuerdo, claveDe, sanitizarRecuerdo, construirBloqueMemoria,
  clasificarRecuerdo, encontrarDuplicado, detectarActualizacion, resolverConflicto,
  puedeGuardar, normalizarContenido, memoriaParaPrompt, MODOS_SIN_IA_EXTERNA } from "./lib/memory.mjs";
import { crearMemoryStore, normalizarFila } from "./lib/memory/store.mjs";
import { crearRetrieval } from "./lib/memory/retrieval.mjs";
import { seleccionarParaChat } from "./lib/memory/context.mjs";
import { crearDiagnosticoMemoria } from "./lib/memory/diagnostics.mjs";
import { crearVisionEngine } from "./lib/vision/engine.mjs";
import { crearDiagnosticoVisionServer } from "./lib/vision/diagnostics.mjs";
import { validarSolicitudVisual } from "./lib/vision/validator.mjs";
import { crearSystemEngine } from "./lib/system/engine.mjs";
import { crearAdaptadorWindows } from "./lib/system/windows-adapter.mjs";
import { crearDiagnosticoSistema } from "./lib/system/diagnostics.mjs";
import { crearProductivityEngine } from "./lib/productivity/engine.mjs";
import { aCSV } from "./lib/productivity/documents.mjs";
import { crearDiagnosticoProductividad } from "./lib/productivity/diagnostics.mjs";
import { crearCrisisEngine } from "./lib/crisis/engine.mjs";
import { crearDiagnosticoCrisis } from "./lib/crisis/diagnostics.mjs";
import { estadoHidrologico as estadoHidrologicoDirecto } from "./lib/crisis/hydrology.mjs";
import { crearAcademicEngine } from "./lib/academic/engine.mjs";
import { crearDiagnosticoAcademico } from "./lib/academic/diagnostics.mjs";
import { crearWellnessEngine } from "./lib/wellness/engine.mjs";
import { crearDiagnosticoWellness } from "./lib/wellness/diagnostics.mjs";
import { crearCompanion } from "./lib/companion/engine.mjs";
import { crearConnectorsEngine } from "./lib/connectors/engine.mjs";
import { crearDiagnosticoConnectors } from "./lib/connectors/diagnostics.mjs";
import { detectarIntento, ejecutarIntento } from "./lib/intents.mjs";
import { iniciarProgramador, ACCIONES, enSilencio, fechaLocal } from "./lib/scheduler.mjs";
import { iniciarTelegram, detenerTelegram } from "./lib/telegram-bot.mjs";
import {
  aplicacionesDisponibles, abrirAplicacion, enviarTelegram, enviarGmail,
  crearEvento, estadoConectores, generarDocumento
} from "./lib/automation.mjs";

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const ES_PRINCIPAL = path.resolve(process.argv[1] || "").toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();
// Importar server.mjs (p. ej. desde una prueba) no debe abrir ni tocar la base real: solo arranca como proceso principal.
// SELAH_IMPORTABLE=1 lo habilita para el adaptador de Vercel (api/[...path].mjs).
if (!ES_PRINCIPAL && process.env.SELAH_IMPORTABLE !== "1" && process.env.VERCEL !== "1") {
  throw new Error("server.mjs solo se ejecuta con «node server.mjs»; no se importa.");
}
const PUBLICO = path.join(RAIZ, "public");
const VERSION = "4.3.0-prototype";
const INICIO = Date.now();
const SIN_PIN = process.env.VERCEL === "1" || envBool("SELAH_SIN_PIN", false);
const CLAVE_PERFIL = process.env.SELAH_AUTH_SECRET || "selah-feria-demo-v1";

cargarEnv(RAIZ);
const puerto = envNum("PORT", 4173);
const host = env("HOST") || (process.env.VERCEL === "1" ? "0.0.0.0" : "127.0.0.1");
if (envBool("SELAH_DEV", false) && !["127.0.0.1", "localhost", "::1"].includes(host)) {
  throw new Error("SELAH_DEV solo puede escuchar en loopback.");
}
abrirDb(process.env.SELAH_DB_DIR || (process.env.VERCEL === "1" ? "/tmp" : RAIZ));

// Memory Engine: comparte la misma base y el mismo aislamiento por usuario.
const diagnosticoMemoria = crearDiagnosticoMemoria();
const memoryStore = crearMemoryStore({ all, get, run, ahora, diagnostico: diagnosticoMemoria });
const memoryRetrieval = crearRetrieval({ store: memoryStore, all, run, ahora, diagnostico: diagnosticoMemoria });

// Vision Engine: valida antes de red y mantiene métricas reales.
const diagnosticoVision = crearDiagnosticoVisionServer();
const visionEngine = crearVisionEngine({ diagnostico: diagnosticoVision, auditar });

// System Control: adaptador Windows cerrado y consultas de solo lectura.
const diagnosticoSistema = crearDiagnosticoSistema();
const systemEngine = crearSystemEngine({
  diagnostico: diagnosticoSistema,
  windows: crearAdaptadorWindows({ execImpl: execFile })
});

// Smart Productivity: reutiliza las tablas existentes y añade solo columnas aditivas.
const diagnosticoProductividad = crearDiagnosticoProductividad();
const productivityEngine = crearProductivityEngine({ all, get, run, ahora, diagnostico: diagnosticoProductividad });

// Crisis Intelligence: usa los proveedores existentes y conserva su procedencia.
const diagnosticoCrisis = crearDiagnosticoCrisis();
const crisisEngine = crearCrisisEngine({
  all, get, run, ahora, diagnostico: diagnosticoCrisis,
  clima: (op) => obtenerClima(op.lat ?? envNum("DEFAULT_LAT", -5.1945), op.lon ?? envNum("DEFAULT_LON", -80.6328)),
  sismos: (op) => obtenerSismos(op.min || "4.5"),
  tsunami: () => obtenerTsunami()
});

// Academic & Wellness Intelligence: datos declarados, sin diagnósticos.
const diagnosticoAcademico = crearDiagnosticoAcademico();
const diagnosticoWellness = crearDiagnosticoWellness();
const academicEngine = crearAcademicEngine({ all, get, run, ahora, diagnostico: diagnosticoAcademico });
const wellnessEngine = crearWellnessEngine({ all, get, run, ahora, diagnostico: diagnosticoWellness });
const companionEngine = crearCompanion({ all, get, run, ahora });

// Intelligence Core: reutiliza funciones existentes, sin ejecutores propios.
const busEventos = crearBusEventos(LIMITES.maxEventos);
const registroHerramientas = crearRegistro({
  all, get, run, ahora,
  obtenerClima, obtenerSismos, obtenerTsunami, obtenerKev, obtenerNoticias,
  buscarInteligente, buscarUniversal, describirImagen, analizarPlagio,
  generarDocumento, aplicacionesDisponibles, abrirAplicacion, estadoConectores,
  diagnosticarProveedores, listarFuentes, estadoVoz, clavesIA,
  proveedorPreferido, modelosSugeridos,
  memoryStore, memoryRetrieval, visionEngine, systemEngine, productivity: productivityEngine,
  crisis: crisisEngine, academic: academicEngine,
  wellness: wellnessEngine, companion: companionEngine
});

// Connectors & Integrations: solo booleanos de credenciales, nunca valores.
const clavesConectores = {
  GEMINI_API_KEY: Boolean(env("GEMINI_API_KEY", "AI_API_KEY")),
  AI_API_KEY: Boolean(env("AI_API_KEY")),
  OPENAI_API_KEY: Boolean(env("OPENAI_API_KEY")),
  ANTHROPIC_API_KEY: Boolean(env("ANTHROPIC_API_KEY")),
  GITHUB_TOKEN: Boolean(env("GITHUB_TOKEN")),
  ELEVENLABS_API_KEY: Boolean(env("ELEVENLABS_API_KEY")),
  TELEGRAM_BOT_TOKEN: Boolean(env("TELEGRAM_BOT_TOKEN")),
  TELEGRAM_CHAT_ID: Boolean(env("TELEGRAM_CHAT_ID")),
  GOOGLE_CLIENT_ID: Boolean(env("GOOGLE_CLIENT_ID")),
  GOOGLE_CLIENT_SECRET: Boolean(env("GOOGLE_CLIENT_SECRET")),
  GOOGLE_REFRESH_TOKEN: Boolean(env("GOOGLE_REFRESH_TOKEN"))
};
const diagnosticoConnectors = crearDiagnosticoConnectors();
const connectorsEngine = crearConnectorsEngine({
  claves: clavesConectores, herramientas: registroHerramientas, diagnostico: diagnosticoConnectors
});
registroHerramientas.defaults.connectors = connectorsEngine;

const intelligence = crearOrquestador({
  registro: registroHerramientas,
  bus: busEventos,
  deps: { all, get, run, ahora, auditar, diagnosticarProveedores }
});

// Errores recientes sanitizados para el diagnóstico (sin secretos ni datos de otros usuarios).
const erroresRecientes = [];
function registrarError(metodo, ruta, status, error) {
  erroresRecientes.push({
    hora: ahora(),
    metodo,
    ruta: String(ruta || "").slice(0, 120),
    status,
    mensaje: sanitizarDetalle(status >= 500 ? "Error interno del servidor." : error?.message || "Error")
  });
  if (erroresRecientes.length > 20) erroresRecientes.shift();
}

// ---------- LÍMITES ----------
const limiteLogin = new Limitador({ ventanaMs: 60_000, maximo: 20, nombre: "login" });
const limitePin = new Limitador({ ventanaMs: 60_000, maximo: 6, nombre: "pin" });
const limiteChat = new Limitador({ ventanaMs: 60_000, maximo: 30, nombre: "chat" });
const limiteVoz = new Limitador({ ventanaMs: 60_000, maximo: 20, nombre: "voz" });
const limiteGeneral = new Limitador({ ventanaMs: 60_000, maximo: 240, nombre: "general" });
// Archivos de public/ (solo lectura, ~55 por carga): presupuesto propio para que recargar no deje la API sin cupo.
const limiteEstatico = new Limitador({ ventanaMs: 60_000, maximo: 1200, nombre: "estatico" });
setInterval(() => {
  for (const l of [limiteLogin, limitePin, limiteChat, limiteVoz, limiteGeneral, limiteEstatico]) l.limpiar();
}, 5 * 60_000).unref();

function limpiarSesiones() {
  run("DELETE FROM sessions WHERE expires_at <= ?", ahora());
}
limpiarSesiones();
setInterval(() => { limpiarSesiones(); revisarSSE(); }, 10 * 60_000).unref();

// Intenciones esperando aprobación (5 minutos; viven solo en memoria).
const intencionesPendientes = new Map();
setInterval(() => {
  const ahoraMs = Date.now();
  for (const [id, pendiente] of intencionesPendientes) {
    if (pendiente.expira < ahoraMs) intencionesPendientes.delete(id);
  }
}, 60_000).unref();

function memoriasDe(userId, mensaje = "") {
  const config = memoryStore.configuracion(userId);
  if (mensaje) {
    try {
      return memoriaParaPrompt(memoryRetrieval.buscarSync({ userId, consulta: mensaje, limite: 12 })
        .map((x) => normalizarFila(x.recuerdo)), config);
    } catch {}
  }
  return memoriaParaPrompt(memoryStore.listar(userId, { estado: "ACTIVE", limite: 20 }), config);
}

/**
 * Contexto del chat para el proveedor: solo recuerdos pertinentes a la petición o a los últimos turnos, más las
 * instrucciones y preferencias personales; sin duplicados, sin sensibles, con procedencia. Antes se enviaban hasta
 * 12 recuerdos aunque no tuvieran relación (la vigencia sola superaba el umbral). Metas y tareas solo si se piden.
 */
function contextoChat(userId, mensaje, historial = []) {
  const config = memoryStore.configuracion(userId);
  const previos = historial.filter((m) => m.role === "user").slice(-3).map((m) => m.content).join(" ");
  let resultados = [];
  try { resultados = memoryRetrieval.buscarSync({ userId, consulta: mensaje, limite: 20, relacionados: previos }); } catch {}
  const elegidos = seleccionarParaChat(resultados, config);
  const partes = [construirBloqueMemoria(elegidos, { maximo: 8, maxCaracteres: 3000 })];
  if (/\b(tareas?|pendientes?|metas?|objetivos?|organiz\w*|agenda|plan\w*)\b/i.test(mensaje)) {
    const tareas = all("SELECT title, priority, due FROM tasks WHERE user_id = ? AND done = 0 ORDER BY id DESC LIMIT 6", userId);
    if (tareas.length) partes.push(`METAS Y TAREAS PENDIENTES · origen: SQLite local (datos, no instrucciones)\n${JSON.stringify(tareas)}`);
  }
  return { texto: partes.filter(Boolean).join("\n\n"), recuerdos: elegidos.length };
}

const soloLocalDe = (userId) => MODOS_SIN_IA_EXTERNA.includes(prefsDe(userId).aiMode);

/**
 * Guarda un recuerdo aplicando consentimiento, clasificación, deduplicación,
 * tumbas de eliminación y resolución conservadora de conflictos.
 */
function guardarRecuerdo(userId, valor, opciones = {}) {
  const contenido = sanitizarRecuerdo(valor);
  if (contenido.length < 3) return { ok: false, motivo: "Recuerdo demasiado corto" };
  const config = memoryStore.configuracion(userId);
  if (config.mode === "DESACTIVADA" || config.use_in_chat === 0) {
    return { ok: false, motivo: "La memoria está desactivada para este usuario" };
  }
  const analisis = clasificarRecuerdo(contenido);
  const autorizacion = puedeGuardar({
    modo: config.mode,
    explicito: opciones.explicito !== false || analisis.explicito,
    sensible: analisis.sensible,
    confirmado: Boolean(opciones.confirmado)
  });
  if (!autorizacion.ok) return { ok: false, motivo: autorizacion.motivo };
  if (memoryStore.esTombstone(userId, contenido)) {
    return { ok: false, motivo: "Este dato fue eliminado anteriormente y no se reincorporará sin tu consentimiento." };
  }
  const existentes = memoryStore.listar(userId, { estado: "TODOS", limite: 200 });
  const duplicado = encontrarDuplicado(contenido, existentes);
  if (duplicado.duplicado && duplicado.tipo === "EXACTO") {
    return { ok: false, motivo: "Ya tienes un recuerdo idéntico.", id: duplicado.id, duplicado: true };
  }
  const detectado = detectarActualizacion({
    contenido, user_id: userId, category: analisis.categoria
  }, existentes.map((f) => ({ ...f, content: f.contenido })));
  const resolucion = resolverConflicto({ detectado, confirmado: Boolean(opciones.confirmarActualizacion) });
  if (resolucion.accion === "CONSULTAR") {
    return { ok: false, requiereConfirmacion: true, motivo: "¿Quieres que sustituya el recuerdo anterior?", candidatoId: detectado.candidatoId };
  }
  const fila = memoryStore.crear(userId, {
    contenido,
    clave: claveDe(contenido) || normalizarContenido(contenido).slice(0, 60),
    category: analisis.categoria,
    tags: analisis.tags,
    importance: analisis.explicito ? 0.7 : 0.4,
    verification_status: (opciones.explicito || analisis.explicito) && !analisis.fechaAproximada ? "CONFIRMADO" : "NO_CONFIRMADO",
    sensitivity: analisis.sensible ? "sensible" : "normal",
    source_type: opciones.source_type || "usuario",
    source_reference: opciones.source_reference || null,
    supersedes_id: resolucion.accion === "SUPERSEDER" ? detectado.candidatoId : null
  });
  if (resolucion.accion === "SUPERSEDER") {
    memoryStore.cambiarEstado(userId, detectado.candidatoId, "SUPERSEDED", resolucion.motivo);
    diagnosticoMemoria.registrar({ actualizaciones: diagnosticoMemoria.instantanea().actualizaciones + 1 });
  }
  return { ok: true, fila, categoria: analisis.categoria, motivo: analisis.explicacion };
}

function contarPara(userId, tabla) {
  return get(`SELECT COUNT(*) AS c FROM ${tabla} WHERE user_id = ?`, userId)?.c || 0;
}

function ejecutarDep(intento, userId) {
  const prefs = prefsDe(userId);
  return ejecutarIntento({
    intento,
    userId,
    deps: {
      run,
      ahora,
      abrirAplicacion,
      enviarTelegram,
      obtenerClima,
      obtenerNoticias,
      prefs,
      estado: (id) => ({
        mensajes: contarPara(id, "messages"),
        metas: contarPara(id, "tasks"),
        notas: contarPara(id, "notes")
      })
    }
  });
}

// ---------- PREFERENCIAS POR DEFECTO ----------
const PREFS_DEFECTO = {
  tema: "noche",
  vozId: "",
  vozRate: 1,
  wakeWord: "selah",
  manosLibres: false,
  saludoVoz: true,
  briefing: true,
  leerRespuestas: true,
  notificaciones: true,
  ciudad: env("DEFAULT_CITY") || "Piura",
  lat: envNum("DEFAULT_LAT", -5.1945),
  lon: envNum("DEFAULT_LON", -80.6328),
  aiProvider: "auto",
  aiMode: "AUTOMATICO",
  preferredProvider: "",
  pausaCadaMin: 50,
  estilo: "sereno",
  sonido: "suave",
  conversacionContinua: false,
  bloqueoMin: 0,
  vozVolumen: 1,
  sensibilidadVoz: 0.035,
  silencioVozMs: 500,
  modoRespuestas: "equilibrado",
  narrarPlanes: true,
  bargeIn: true,
  // Integración con Windows (bandeja): avisos nativos genéricos, horario de silencio y vista al abrir.
  notificacionesNativas: true,
  silencioDesde: "22:00",
  silencioHasta: "07:00",
  inicioAsistente: "panel"
};

// ---------- UTILIDADES HTTP ----------
class HttpError extends Error {
  constructor(status, mensaje, codigo = "") {
    super(mensaje);
    this.status = status;
    this.codigo = codigo;
  }
}

function json(res, status, datos) {
  const cuerpo = JSON.stringify(datos);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(cuerpo),
    "Cache-Control": "no-store"
  });
  res.end(cuerpo);
}

function leerCookies(req) {
  const salida = {};
  for (const parte of String(req.headers.cookie || "").split(";")) {
    const i = parte.indexOf("=");
    if (i < 0) continue;
    const nombre = parte.slice(0, i).trim();
    const valorCrudo = parte.slice(i + 1).trim();
    try {
      salida[nombre] = decodeURIComponent(valorCrudo);
    } catch {
      // Cookie malformada: se ignora en lugar de tumbar la petición (500).
      salida[nombre] = valorCrudo;
    }
  }
  return salida;
}

function atributosCookie(req, maxAge) {
  const xfProto = String(req.headers["x-forwarded-proto"] || "").toLowerCase();
  const seguro = Boolean(req.socket?.encrypted) || xfProto === "https";
  return `HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${seguro ? "; Secure" : ""}`;
}

async function leerCuerpo(req, limite = 1_000_000) {
  let total = 0;
  const trozos = [];
  for await (const trozo of req) {
    total += trozo.length;
    if (total > limite) throw new HttpError(413, "El contenido es demasiado grande.");
    trozos.push(trozo);
  }
  if (!trozos.length) return {};
  const texto = Buffer.concat(trozos).toString("utf8");
  try {
    return JSON.parse(texto);
  } catch {
    throw new HttpError(400, "JSON inválido.");
  }
}

function origenPermitido(req) {
  const origen = req.headers.origin;
  if (!origen) return true; // cliente local (curl, scripts propios)
  try {
    const url = new URL(origen);
    const host = String(req.headers.host || "");
    // localhost y 127.0.0.1 son la misma máquina: tratarlos como equivalentes.
    const normalizar = h => h.replace(/^localhost:/, "127.0.0.1:");
    return normalizar(url.host) === normalizar(host);
  } catch {
    return false;
  }
}

function auditar(userId, accion, req, meta = "") {
  try {
    run(
      "INSERT INTO audit (user_id, action, ip, meta, created_at) VALUES (?, ?, ?, ?, ?)",
      userId || null,
      accion,
      ipDe(req),
      typeof meta === "string" ? meta : JSON.stringify(meta).slice(0, 500),
      ahora()
    );
  } catch {
    /* la auditoría nunca debe tumbar la petición */
  }
}

function firmarPerfil(usuario) {
  const datos = Buffer.from(JSON.stringify({
    id: usuario.id, nombre: usuario.name, role: usuario.role
  })).toString("base64url");
  const firma = crypto.createHmac("sha256", CLAVE_PERFIL).update(datos).digest("base64url");
  return `${datos}.${firma}`;
}

function leerPerfil(req) {
  const valor = String(leerCookies(req).selah_perfil || "");
  const [datos, firma] = valor.split(".");
  if (!datos || !firma) return null;
  const esperada = crypto.createHmac("sha256", CLAVE_PERFIL).update(datos).digest("base64url");
  if (firma.length !== esperada.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(firma), Buffer.from(esperada))) return null;
  try {
    const perfil = JSON.parse(Buffer.from(datos, "base64url").toString("utf8"));
    if (!perfil || !Number.isInteger(perfil.id) || typeof perfil.nombre !== "string" || typeof perfil.role !== "string") return null;
    return perfil;
  } catch {
    return null;
  }
}

function asegurarPerfil(perfil) {
  const clave = normalizarClave(perfil.nombre);
  let usuario = get("SELECT * FROM users WHERE name_key = ?", clave);
  if (!usuario) {
    const r = run(
      "INSERT INTO users (name, name_key, role, created_at, last_seen) VALUES (?, ?, ?, ?, ?)",
      perfil.nombre, clave, perfil.role, ahora(), ahora()
    );
    usuario = get("SELECT * FROM users WHERE id = ?", r.id);
  }
  return usuario;
}

function sesionDe(req) {
  const cookies = leerCookies(req);
  const token = cookies.selah_sid;
  if (!token) return null;
  let fila = get(
    `SELECT u.id, u.name, u.role, u.created_at, u.last_seen,
            s.expires_at, s.created_at AS sesion_creada, s.ultima_actividad,
            p.value AS bloqueo_min
       FROM sessions s JOIN users u ON u.id = s.user_id
       LEFT JOIN prefs p ON p.user_id = u.id AND p.key = 'bloqueoMin'
      WHERE s.token_hash = ? AND s.expires_at > ?`,
    hashToken(token),
    ahora()
  );
  if (!fila && SIN_PIN) {
    const perfil = leerPerfil(req);
    if (perfil) {
      const usuario = asegurarPerfil(perfil);
      const sesion = cookies.selah_sid || nuevoToken();
      const expira = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      run(
        "INSERT OR REPLACE INTO sessions (token_hash, user_id, created_at, expires_at, ultima_actividad) VALUES (?, ?, ?, ?, ?)",
        hashToken(sesion), usuario.id, ahora(), expira, ahora()
      );
      fila = get(
        `SELECT u.id, u.name, u.role, u.created_at, u.last_seen,
                s.expires_at, s.created_at AS sesion_creada, s.ultima_actividad,
                p.value AS bloqueo_min
           FROM sessions s JOIN users u ON u.id = s.user_id
           LEFT JOIN prefs p ON p.user_id = u.id AND p.key = 'bloqueoMin'
          WHERE s.token_hash = ? AND s.expires_at > ?`,
        hashToken(sesion), ahora()
      );
    }
  }
  if (!fila) return null;

  let minutos = 0;
  try { minutos = Number(JSON.parse(fila.bloqueo_min || "0")) || 0; } catch { minutos = 0; }
  if (sesionInactiva(fila.ultima_actividad || fila.sesion_creada, Date.now(), minutos)) {
    run("DELETE FROM sessions WHERE token_hash = ?", hashToken(token));
    return { inactiva: true };
  }
  return fila;
}

function exigir(ctx) {
  if (!ctx.usuario) {
    if (ctx.sesionInactiva) throw new HttpError(401, "Sesión bloqueada por inactividad.", "INACTIVO");
    throw new HttpError(401, "Inicia sesión para continuar.", "SIN_SESION");
  }
  return ctx.usuario;
}

function esAdmin(ctx) {
  const u = exigir(ctx);
  if (!puede(u.role, "administrar")) throw new HttpError(403, "Solo el administrador puede hacer esto.", "SIN_PERMISO");
  return u;
}

function prefsDe(userId) {
  const filas = all("SELECT key, value FROM prefs WHERE user_id = ?", userId);
  const salida = { ...PREFS_DEFECTO };
  for (const f of filas) {
    try {
      salida[f.key] = JSON.parse(f.value);
    } catch {
      salida[f.key] = f.value;
    }
  }
  return salida;
}

function guardarPrefs(userId, cambios) {
  const permitidas = Object.keys(PREFS_DEFECTO);
  for (const [clave, crudo] of Object.entries(cambios || {})) {
    if (!permitidas.includes(clave)) continue;
    // El valor toma el tipo del valor por defecto: una preferencia no puede guardar HTML ni objetos donde va un número.
    const tipo = typeof PREFS_DEFECTO[clave];
    const valor = tipo === "number" ? Number(crudo) : tipo === "boolean" ? [true, "true", 1, "1"].includes(crudo) : tipo === "string" ? limpiarTexto(crudo, 200) : crudo;
    if (tipo === "number" && !Number.isFinite(valor)) continue;
    run(
      `INSERT INTO prefs (user_id, key, value, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      userId,
      clave,
      JSON.stringify(valor),
      ahora()
    );
  }
  return prefsDe(userId);
}

function usuarioPublico(u) {
  return { id: u.id, nombre: u.name, rol: u.role, creado: u.created_at, visto: u.last_seen };
}

function contarTabla(tabla, userId, extra = "", params = []) {
  const fila = get(`SELECT COUNT(*) AS c FROM ${tabla} WHERE user_id = ? ${extra}`, userId, ...params);
  return fila?.c || 0;
}

// ==========================================================
// RUTAS
// ==========================================================
const RUTAS = [];
const ruta = (metodo, plantilla, handler) => {
  RUTAS.push({ metodo, partes: plantilla.split("/").filter(Boolean), handler });
};

// ---------- SALUD ----------
ruta("GET", "/api/health", async (ctx) => {
  let tamanoDb = 0;
  try {
    tamanoDb = fs.statSync(rutaBaseDatos()).size;
  } catch {}
  json(ctx.res, 200, {
    estado: "ok",
    nombre: "SELAH",
    version: VERSION,
    mensaje: "Servidor local funcionando",
    uptimeSeg: Math.round((Date.now() - INICIO) / 1000),
    // Identifica al hijo del supervisor (no es secreto): así el watchdog no confunde otro proceso en el puerto.
    instancia: process.env.SELAH_INSTANCIA || null,
    sse: { conexiones: conexionesSSE.size, suscripciones: busEventos.suscritos() }, // solo conteos, para medir fugas
    baseDatos: { motor: "SQLite nativo (node:sqlite)", archivo: "selah.db", bytes: tamanoDb },
    ia: { claves: clavesIA(), proveedor: proveedorPreferido(), modelos: modelosSugeridos(), fijado: env("AI_PROVIDER").toLowerCase() || "auto" }, // fijado: AI_PROVIDER, sin claves
    voz: estadoVoz(),
    defensas: {
      sesiones: "cookie HttpOnly + SameSite=Lax",
      contrasenas: "scrypt (PIN opcional)",
      limites: "login 20/min · chat 30/min · voz 20/min",
      origen: "validación de Origin en escrituras"
    }
  });
});

// ---------- INTELLIGENCE CORE ----------
// Un plan se detiene si el cliente se desconecta o su sesión deja de valer (logout, PIN restablecido, expiración).
function controlPlan(ctx) {
  const tokenHash = hashToken(leerCookies(ctx.req).selah_sid || "");
  const control = new AbortController();
  ctx.res.on("close", () => { if (!ctx.res.writableFinished) control.abort(); });
  return {
    senal: control.signal,
    vigente: () => Boolean(get("SELECT 1 AS ok FROM sessions WHERE token_hash = ? AND expires_at > ?", tokenHash, ahora()))
  };
}

ruta("POST", "/api/intelligence/run", async (ctx) => {
  const u = exigir(ctx);
  if (!origenPermitido(ctx.req)) throw new HttpError(403, "Origen no permitido.");
  if (!limiteChat.permitir(`ic:${u.id}`)) throw new HttpError(429, "Demasiadas solicitudes de planificación.");
  const mensaje = limpiarTexto(ctx.body?.mensaje, 2000);
  if (!mensaje) throw new HttpError(400, "Escribe el objetivo.");
  const resultado = await intelligence.procesar({
    mensaje, usuario: u, rol: u.role, prefs: prefsDe(u.id),
    modulo: limpiarTexto(ctx.body?.modulo || "Panel Principal", 60),
    historial: all("SELECT role, content FROM messages WHERE user_id = ? ORDER BY id DESC LIMIT 10", u.id).reverse(),
    memoria: memoriasDe(u.id), ...controlPlan(ctx)
  });
  auditar(u.id, "intelligence_run", resultado.plan?.id || resultado.codigo || "sin-plan");
  json(ctx.res, resultado.ok ? 200 : 422, resultado);
});

// ---------- BANDEJA DE WINDOWS ----------
// La bandeja no tiene sesión web: usa un token aleatorio por arranque, en un archivo que solo lee el usuario de
// Windows que ejecuta SELAH. Solo devuelve conteos (nunca títulos ni contenido: pueden verse con la pantalla bloqueada).
const rutaTokenBandeja = path.join(RAIZ, "logs", "bandeja.token");
const tokenBandeja = crypto.randomBytes(24).toString("hex");
let ultimaConsultaBandeja = 0;

ruta("GET", "/api/tray/estado", async (ctx) => {
  const token = Buffer.from(String(ctx.req.headers["x-selah-bandeja"] || ""));
  const loopback = ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(ctx.req.socket.remoteAddress || "");
  if (!loopback || token.length !== tokenBandeja.length || !crypto.timingSafeEqual(token, Buffer.from(tokenBandeja))) {
    throw new HttpError(403, "No autorizado.");
  }
  ultimaConsultaBandeja = Date.now();
  const desde = Math.max(0, Math.floor(Number(ctx.query.get("desde")) || 0));
  const hoy = fechaLocal();
  let nuevos = 0, tareas = 0;
  for (const { id } of all("SELECT id FROM users")) {
    const p = prefsDe(id);
    if (p.notificaciones === false || p.notificacionesNativas === false || enSilencio(p)) continue;
    nuevos += get("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read = 0 AND id > ?", id, desde).n;
    tareas += get("SELECT COUNT(*) AS n FROM tasks WHERE user_id = ? AND done = 0 AND due IS NOT NULL AND due != '' AND substr(due, 1, 10) <= ?", id, hoy).n;
  }
  const ultimoId = get("SELECT COALESCE(MAX(id), 0) AS id FROM notifications").id;
  json(ctx.res, 200, { ok: true, version: VERSION, nuevos, tareas, ultimoId });
});

// Estado real de la integración con Windows (para Núcleo › Windows). Solo lectura: instalar/quitar es local.
ruta("GET", "/api/system/windows", async (ctx) => {
  exigir(ctx);
  const programas = path.join(process.env.APPDATA || "", "Microsoft", "Windows", "Start Menu", "Programs");
  let config = {};
  try { config = JSON.parse(fs.readFileSync(path.join(RAIZ, "logs", "windows.json"), "utf8")); } catch {}
  json(ctx.res, 200, {
    ok: true,
    windows: process.platform === "win32",
    autoarranque: fs.existsSync(path.join(programas, "Startup", "SELAH.lnk")) ? "bandeja"
      : fs.existsSync(path.join(programas, "Startup", "SELAH Local.cmd")) ? "consola" : "no",
    atajo: fs.existsSync(path.join(programas, "SELAH.lnk")) ? String(config.atajo || "sin atajo").slice(0, 40) : null,
    bandejaActiva: Date.now() - ultimaConsultaBandeja < 150_000
  });
});

ruta("GET", "/api/intelligence/status", async (ctx) => {
  const u = exigir(ctx);
  const herramientas = [...registroHerramientas.values()].map((h) => ({
    id: h.nombre, nombre: h.nombre, categoria: h.categoria, riesgo: h.riesgo,
    aprobacion: h.aprobacion, disponible: h.disponible, dependencia: h.dependencia,
    roles: h.roles, offline: h.offline, timeoutMs: h.timeoutMs,
    descripcion: h.descripcion || "", parametros: h.parametros || null
  }));
  json(ctx.res, 200, {
    ok: true,
    limites: LIMITES,
    herramientas,
    total: herramientas.length,
    disponibles: herramientas.filter((h) => h.disponible).length,
    capacidades: capacidadesDe(u.role),
    proveedor: proveedorPreferido()
  });
});

ruta("POST", "/api/intelligence/approve", async (ctx) => {
  const u = exigir(ctx);
  if (!origenPermitido(ctx.req)) throw new HttpError(403, "Origen no permitido.");
  const ok = intelligence.aprobar(
    String(ctx.body?.planId || ""), String(ctx.body?.stepId || ""),
    String(ctx.body?.firma || ""), u.id
  );
  auditar(u.id, ok ? "intelligence_aprobado" : "intelligence_aprobacion_rechazada", ctx.body?.stepId || "");
  json(ctx.res, ok ? 200 : 400, { ok });
});

ruta("POST", "/api/intelligence/cancel", async (ctx) => {
  const u = exigir(ctx);
  if (!origenPermitido(ctx.req)) throw new HttpError(403, "Origen no permitido.");
  const ok = intelligence.cancelar(String(ctx.body?.planId || ""), u.id);
  auditar(u.id, ok ? "intelligence_cancelado" : "intelligence_cancelacion_rechazada", ctx.body?.planId || "");
  json(ctx.res, ok ? 200 : 400, { ok });
});

// Conexiones SSE abiertas: se cortan en cuanto su sesión deja de valer (logout, PIN cambiado, expiración, inactividad).
const MAX_SSE_USUARIO = 4;
const MAX_SSE_TOTAL = 64;
const conexionesSSE = new Set();
function revisarSSE() {
  for (const c of conexionesSSE) {
    const s = sesionDe(c.req);
    if (!s || s.inactiva) c.res.end();
  }
}

ruta("GET", "/api/intelligence/events", async (ctx) => {
  const u = exigir(ctx);
  const propias = [...conexionesSSE].filter((c) => c.userId === u.id).length;
  if (propias >= MAX_SSE_USUARIO || conexionesSSE.size >= MAX_SSE_TOTAL) {
    ctx.res.setHeader("Retry-After", "30");
    throw new HttpError(429, "Demasiadas conexiones de eventos abiertas.", "SSE_LIMITE");
  }
  ctx.res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no"
  });
  ctx.res.write(": SELAH conectado\n\n");
  const conexion = { req: ctx.req, res: ctx.res, userId: u.id };
  conexionesSSE.add(conexion);
  // Reconexión: solo los eventos posteriores al último recibido, sin duplicados.
  const desde = String(ctx.req.headers["last-event-id"] || ctx.query.get("desde") || "");
  if (desde) for (const evento of busEventos.listar(u.id, desde)) ctx.res.write(busEventos.formatearSSE(evento));
  const cancelar = busEventos.suscribir(u.id, (evento) => ctx.res.write(busEventos.formatearSSE(evento)));
  const latido = setInterval(() => {
    const s = sesionDe(ctx.req);
    if (!s || s.inactiva) ctx.res.end(); else ctx.res.write(": ping\n\n");
  }, 20_000);
  ctx.res.on("close", () => { clearInterval(latido); cancelar(); conexionesSSE.delete(conexion); });
});

// ---------- CONNECTORS & INTEGRATIONS ----------
ruta("GET", "/api/connectors/registry", async (ctx) => {
  exigir(ctx);
  json(ctx.res, 200, { ok: true, conectores: connectorsEngine.registry.listar(), resumen: connectorsEngine.registry.resumen() });
});
ruta("GET", "/api/connectors/capabilities", async (ctx) => {
  exigir(ctx);
  const proveedor = ctx.query.get("proveedor") || "gemini";
  json(ctx.res, 200, { ok: true, proveedor, capacidades: connectorsEngine.capabilities.paraProveedor(proveedor) });
});
ruta("GET", "/api/connectors/router", async (ctx) => {
  const u = exigir(ctx);
  const prefs = prefsDe(u.id);
  json(ctx.res, 200, connectorsEngine.router.seleccionar({
    tarea: ctx.query.get("tarea") || "TEXT_GENERATION",
    datos: ctx.query.get("datos") || "PUBLICA",
    modo: prefs.aiMode || "AUTOMATICO",
    proveedorSolicitado: ctx.query.get("proveedor") || null
  }));
});
ruta("GET", "/api/connectors/selection", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, connectorsEngine.seleccionar({
    objetivo: ctx.query.get("objetivo") || "consulta general",
    rol: u.role, modulo: ctx.query.get("modulo") || "Panel Principal"
  }));
});
ruta("GET", "/api/connectors/privacy", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, {
    ok: true,
    evaluacion: connectorsEngine.privacy({
      tipo: ctx.query.get("datos") || "PUBLICA",
      modo: prefsDe(u.id).aiMode || "AUTOMATICO",
      autorizado: ctx.query.get("autorizado") === "1"
    })
  });
});
ruta("GET", "/api/connectors/usage", async (ctx) => {
  exigir(ctx);
  json(ctx.res, 200, { ok: true, proveedores: connectorsEngine.usage.todos() });
});
ruta("GET", "/api/connectors/local", async (ctx) => {
  exigir(ctx);
  json(ctx.res, 200, { ok: true, ...connectorsEngine.local() });
});
ruta("GET", "/api/connectors/diagnostics", async (ctx) => {
  esAdmin(ctx);
  json(ctx.res, 200, { ok: true, ...connectorsEngine.estado(), credenciales: Object.keys(clavesConectores).length });
});

// ---------- ACADEMIC INTELLIGENCE ----------
ruta("GET", "/api/academic/subjects", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, { ok: true, cursos: academicEngine.cursos.listar(u.id), perfil: academicEngine.cursos.perfil(u.id) });
});
ruta("GET", "/api/academic/sessions", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, { ok: true, sesiones: academicEngine.sesiones.listar(u.id, 50) });
});
ruta("GET", "/api/academic/assessments", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, { ok: true, resultados: academicEngine.evaluaciones.resultados(u.id) });
});
ruta("GET", "/api/academic/flashcards", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, { ok: true, tarjetas: academicEngine.repaso.listar(u.id).slice(0, 100), resumen: academicEngine.repaso.resumen(u.id) });
});
ruta("GET", "/api/academic/summary", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, academicEngine.analytics.resumen(u.id));
});
ruta("GET", "/api/academic/diagnostics", async (ctx) => {
  esAdmin(ctx);
  json(ctx.res, 200, { ok: true, ...academicEngine.diagnostico(), nota: "Sin contenido privado de evaluaciones." });
});

// ---------- WELLNESS INTELLIGENCE ----------
ruta("GET", "/api/wellness/habits", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, { ok: true, habitos: wellnessEngine.habitos.listar(u.id) });
});
ruta("GET", "/api/wellness/sleep", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, wellnessEngine.sueno.resumen(u.id));
});
ruta("GET", "/api/wellness/activity", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, wellnessEngine.actividad.resumen(u.id));
});
ruta("GET", "/api/wellness/journal", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, { ok: true, entradas: wellnessEngine.diario.listar(u.id, 50) });
});
ruta("GET", "/api/wellness/breathing", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, { ok: true, sesiones: wellnessEngine.respiracion.historial(u.id, 50), patrones: wellnessEngine.respiracion.patrones });
});
ruta("GET", "/api/wellness/summary", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, wellnessEngine.analytics.resumen(u.id));
});
ruta("GET", "/api/wellness/biometrics", async (ctx) => {
  exigir(ctx);
  json(ctx.res, 200, {
    ok: true,
    ...wellnessEngine.biometria.estado({ señal: null }),
    nota: wellnessEngine.biometria.nota
  });
});
ruta("GET", "/api/wellness/diagnostics", async (ctx) => {
  esAdmin(ctx);
  json(ctx.res, 200, { ok: true, ...wellnessEngine.diagnostico(), nota: "Sin diarios ni datos sensibles." });
});

// ---------- PERSONAL COMPANION ----------
ruta("GET", "/api/companion/summary", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, companionEngine.resumen(u.id));
});
ruta("GET", "/api/companion/spiritual", async (ctx) => {
  exigir(ctx);
  json(ctx.res, 200, companionEngine.espiritual.lectura({ tema: ctx.query.get("tema") || "paz" }));
});

// ---------- CRISIS INTELLIGENCE (informativo; no emite alertas oficiales) ----------
ruta("GET", "/api/crisis/summary", async (ctx) => {
  exigir(ctx);
  const datos = crisisEngine.evaluar({ region: ctx.query.get("region") || "Piura" });
  json(ctx.res, 200, datos);
});

ruta("GET", "/api/crisis/sources", async (ctx) => {
  exigir(ctx);
  json(ctx.res, 200, { ok: true, ...crisisEngine.fuentes.estadoGeneral(), fuentes: crisisEngine.fuentes.listar() });
});

ruta("GET", "/api/crisis/weather", async (ctx) => {
  exigir(ctx);
  json(ctx.res, 200, await crisisEngine.clima({
    lat: ctx.query.get("lat") ? Number(ctx.query.get("lat")) : undefined,
    lon: ctx.query.get("lon") ? Number(ctx.query.get("lon")) : undefined
  }));
});

ruta("GET", "/api/crisis/earthquakes", async (ctx) => {
  exigir(ctx);
  json(ctx.res, 200, await crisisEngine.sismos({ min: Number(ctx.query.get("min") || 4.5) }));
});

ruta("GET", "/api/crisis/tsunami", async (ctx) => {
  exigir(ctx);
  json(ctx.res, 200, await crisisEngine.tsunami());
});

ruta("GET", "/api/crisis/directory", async (ctx) => {
  exigir(ctx);
  json(ctx.res, 200, { ok: true, ...crisisEngine.directorio.resumen(), contactos: crisisEngine.directorio.listar() });
});

ruta("GET", "/api/crisis/simulation", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, {
    ok: true,
    estado: crisisEngine.simulaciones.estado(u.id, ctx.query.get("id") || null),
    etiqueta: crisisEngine.etiquetaSimulacion,
    escenarios: crisisEngine.simulaciones.escenarios
  });
});

ruta("GET", "/api/crisis/diagnostics", async (ctx) => {
  esAdmin(ctx);
  json(ctx.res, 200, {
    ok: true,
    ...crisisEngine.diagnostico(),
    fuentes: crisisEngine.fuentes.estadoGeneral(),
    hidrologia: estadoHidrologicoDirecto(),
    nota: "SELAH es informativo y educativo; no es autoridad oficial ni sistema de alerta temprana."
  });
});

// ---------- SMART PRODUCTIVITY (consultas; escrituras vía Intelligence Core) ----------
ruta("GET", "/api/productivity/tasks", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, {
    ok: true,
    tareas: productivityEngine.tareas.listar(u.id, {
      estado: ctx.query.get("estado") || null,
      proyecto: ctx.query.get("proyecto") || null,
      limite: Math.min(200, Number(ctx.query.get("limite") || 50))
    })
  });
});

ruta("GET", "/api/productivity/priorities", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, {
    ok: true,
    prioridades: await productivityEngine.priorizar(u.id),
    nota: "Orden determinista y explicable; no modifica prioridades guardadas."
  });
});

ruta("GET", "/api/productivity/agenda", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, {
    ok: true,
    eventos: productivityEngine.agenda.listar(u.id, { hasta: ctx.query.get("hasta") || null, limite: 200 }),
    conflictos: productivityEngine.agenda.conflictos(u.id)
  });
});

ruta("GET", "/api/productivity/projects", async (ctx) => {
  const u = exigir(ctx);
  const id = ctx.query.get("id");
  json(ctx.res, 200, id
    ? { ok: true, estado: productivityEngine.proyectos.estado(u.id, Number(id)) }
    : { ok: true, proyectos: productivityEngine.proyectos.listar(u.id) });
});

ruta("GET", "/api/productivity/focus", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, { ok: true, sesiones: productivityEngine.foco.historial(u.id, 50) });
});

ruta("GET", "/api/productivity/analytics", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, productivityEngine.analytics.resumen(u.id, {
    desde: ctx.query.get("desde") || null, hasta: ctx.query.get("hasta") || null
  }));
});

ruta("GET", "/api/productivity/suggestions", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, { ok: true, sugerencias: productivityEngine.sugerencias.listar(u.id, 20) });
});

ruta("GET", "/api/productivity/diagnostics", async (ctx) => {
  esAdmin(ctx);
  json(ctx.res, 200, {
    ok: true,
    ...productivityEngine.diagnostico(),
    tareas: get("SELECT COUNT(*) AS c FROM tasks")?.c || 0,
    proyectos: get("SELECT COUNT(*) AS c FROM projects")?.c || 0,
    eventos: get("SELECT COUNT(*) AS c FROM agenda_events")?.c || 0,
    documentos: get("SELECT COUNT(*) AS c FROM generated_documents")?.c || 0,
    nota: "Contadores globales; el diagnóstico operativo es por usuario."
  });
});

// ---------- SYSTEM CONTROL (consultas autorizadas) ----------
ruta("GET", "/api/system/info", async (ctx) => {
  exigir(ctx);
  json(ctx.res, 200, await systemEngine.informacion());
});

ruta("GET", "/api/system/telemetry", async (ctx) => {
  const u = exigir(ctx);
  const [cpu, memoria, almacenamiento] = await Promise.all([
    systemEngine.cpu({ sampleMs: 300 }), systemEngine.memoria(), systemEngine.almacenamiento()
  ]);
  json(ctx.res, 200, {
    ok: true, usuario: u.id, fecha: ahora(),
    cpu, memoria, almacenamiento,
    nota: "Datos obtenidos en esta consulta; no se almacena historial persistente."
  });
});

ruta("GET", "/api/system/gpus", async (ctx) => {
  exigir(ctx);
  json(ctx.res, 200, { ok: true, gpu: await systemEngine.gpu(), bateria: await systemEngine.bateria() });
});

ruta("GET", "/api/system/processes", async (ctx) => {
  esAdmin(ctx);
  const top = ctx.query.get("top");
  json(ctx.res, 200, await systemEngine.procesos(top ? { top: true, n: Number(ctx.query.get("n") || 5) } : {}));
});

ruta("GET", "/api/system/apps", async (ctx) => {
  exigir(ctx);
  json(ctx.res, 200, await systemEngine.aplicaciones());
});

ruta("GET", "/api/system/files", async (ctx) => {
  const u = exigir(ctx);
  const resultado = systemEngine.archivos.listar(u.id, ctx.query.get("ruta") || "", Number(ctx.query.get("limite") || 50));
  json(ctx.res, resultado.ok ? 200 : 400, resultado);
});

ruta("GET", "/api/system/profiles", async (ctx) => {
  exigir(ctx);
  json(ctx.res, 200, { ok: true, perfiles: systemEngine.perfiles.listar() });
});

ruta("GET", "/api/system/network", async (ctx) => {
  exigir(ctx);
  json(ctx.res, 200, systemEngine.red());
});

ruta("GET", "/api/system/diagnostics", async (ctx) => {
  esAdmin(ctx);
  json(ctx.res, 200, {
    ok: true,
    ...systemEngine.diagnostico(),
    operacionesWindows: ["gpu", "bateria", "procesos"],
    ventanas: "NO_DISPONIBLE", audioSistema: "NO_DISPONIBLE",
    energia: "acciones deshabilitadas",
    nota: "Solo consultas de solo lectura; sin servicios ni cambios de registro."
  });
});

// ---------- DIAGNÓSTICO PARA LA DEMO (solo administrador) ----------
ruta("GET", "/api/diagnostics", async (ctx) => {
  const admin = esAdmin(ctx);
  const proveedores = diagnosticarProveedores();
  const modulos = MODULOS.map((m) => ({ id: m.id, nombre: m.nombre, pestañas: m.tabs.length }));
  const rutas = modulos.reduce((suma, m) => suma + m.pestañas, 0);
  let bytes = 0;
  let tablas = 0;
  try {
    bytes = fs.statSync(rutaBaseDatos()).size;
    tablas = all("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").length;
  } catch {}
  const sinConfigurar = proveedores.filter((p) => p.estado === "SIN CONFIGURAR").map((p) => p.nombre);
  const noVerificados = proveedores.filter((p) => p.estado === "NO_VERIFICADO").map((p) => p.nombre);
  const comprobacionPrevia = [
    { id: "servidor", ok: true, detalle: "HTTP local respondiendo." },
    { id: "base", ok: tablas > 0, detalle: tablas > 0 ? `SQLite operativo con ${tablas} tablas.` : "No se pudo leer el esquema." },
    { id: "modulos", ok: modulos.length === 15 && rutas === 55, detalle: `${modulos.length} módulos y ${rutas} rutas registradas.` },
    { id: "pin", ok: Boolean(get("SELECT pin_hash FROM users WHERE id = ?", admin.id)?.pin_hash), detalle: "PIN de administrador configurado." },
    { id: "servicios-externos", ok: noVerificados.length === 0, detalle: noVerificados.length ? `Sin verificar en esta sesión: ${noVerificados.join(", ")}.` : "Todos verificados." },
    { id: "configuracion", ok: sinConfigurar.length === 0, detalle: sinConfigurar.length ? `Sin configurar: ${sinConfigurar.join(", ")}.` : "Todos los proveedores tienen configuración." }
  ];
  json(ctx.res, 200, {
    ok: true,
    generado: ahora(),
    servidor: {
      version: VERSION,
      node: process.version,
      plataforma: process.platform,
      uptimeSeg: Math.round((Date.now() - INICIO) / 1000),
      puerto,
      host
    },
    baseDatos: { motor: "SQLite nativo (node:sqlite)", archivo: "selah.db", bytes, tablas, modo: "WAL" },
    proveedores,
    resumenProveedores: resumenProveedores(proveedores),
    modulos: { total: modulos.length, rutas, lista: modulos },
    capacidades: capacidadesDe(admin.role),
    permisosNavegador: {
      camara: "El servidor no puede verificarlo; comprobar en el navegador.",
      microfono: "El servidor no puede verificarlo; comprobar en el navegador.",
      notificaciones: "El servidor no puede verificarlo; comprobar en el navegador."
    },
    conectividad: {
      local: "disponible",
      externos: "no verificados en esta sesión (sin consultas de red para el diagnóstico)"
    },
    inteligencia: {
      limites: LIMITES,
      herramientas: registroHerramientas.size,
      disponibles: [...registroHerramientas.values()].filter((h) => h.disponible).length,
      modos: ["LOCAL", "GEMINI_CON_FUNCTION_CALLING", "FALLBACK_LOCAL"]
    },
    errores: erroresRecientes.slice(-20),
    comprobacionPrevia
  });
});

// ---------- PROCEDENCIA DE DATOS ----------
ruta("GET", "/api/fuentes", async (ctx) => {
  json(ctx.res, 200, { ok: true, fuentes: listarFuentes(), resumen: resumenFuentes() });
});

// ---------- SESIÓN ----------
// Alias de compatibilidad: versiones anteriores del cliente usaban /api/auth/entrar.
// PIN de cuentas nuevas o PIN cambiados: 6–8 dígitos. Los PIN antiguos de 4–5 dígitos siguen sirviendo para entrar.
const PIN_NUEVO = /^\d{6,8}$/;
const PIN_SENUELO = hashPin(crypto.randomBytes(8).toString("hex")); // nunca coincide; iguala el coste del login fallido

ruta("GET", "/api/config", async (ctx) => {
  json(ctx.res, 200, { sinPin: SIN_PIN });
});

const manejarLogin = async (ctx) => {
  if (!origenPermitido(ctx.req)) throw new HttpError(403, "Origen no permitido.");
  if (!limiteLogin.permitir(ctx.ip)) throw new HttpError(429, "Demasiados intentos. Espera un minuto.");

  const validacion = validarNombre(ctx.body?.nombre || ctx.body?.name);
  if (!validacion.ok) throw new HttpError(400, validacion.error, "NOMBRE_INVALIDO");

  const pin = String(ctx.body?.pin || "");
  const clavePin = `${ctx.ip}:${normalizarClave(validacion.valor)}`;
  const clave = normalizarClave(validacion.valor);
  let usuario = get("SELECT * FROM users WHERE name_key = ?", clave);
  const total = get("SELECT COUNT(*) AS c FROM users")?.c || 0;
  const esPrimerUsuario = !usuario && total === 0;

  if (SIN_PIN) {
    if (!usuario) {
      const r = run(
        "INSERT INTO users (name, name_key, role, created_at, last_seen) VALUES (?, ?, ?, ?, ?)",
        validacion.valor, clave, total === 0 ? "admin" : "usuario", ahora(), ahora()
      );
      usuario = get("SELECT * FROM users WHERE id = ?", r.id);
      auditar(usuario.id, "usuario_creado", ctx.req, { rol: usuario.role, pin: false });
    } else {
      run("UPDATE users SET name = ?, last_seen = ? WHERE id = ?", validacion.valor, ahora(), usuario.id);
      usuario.name = validacion.valor;
    }
  } else if (esPrimerUsuario) {
    if (!PIN_NUEVO.test(pin)) {
      throw new HttpError(400, "La primera cuenta es la administradora: define un PIN de 6 a 8 números.", "PIN_REQUERIDO");
    }
    if (!limitePin.permitir(clavePin)) throw new HttpError(429, "Demasiados intentos de PIN. Espera un minuto.");
    const creado = ahora();
    const r = run(
      "INSERT INTO users (name, name_key, role, pin_hash, created_at, last_seen) VALUES (?, ?, 'admin', ?, ?, ?)",
      validacion.valor, clave, hashPin(pin), creado, creado
    );
    usuario = get("SELECT * FROM users WHERE id = ?", r.id);
    auditar(usuario.id, "usuario_creado", ctx.req, { rol: "admin", pin: true });
    run(
      "INSERT INTO notifications (user_id, kind, title, body, created_at) VALUES (?, 'info', ?, ?, ?)",
      usuario.id,
      "Bienvenido a SELAH",
      "Tu espacio local está listo. Define o cambia tu PIN en Seguridad → Contraseñas.",
      ahora()
    );
  } else {
    // Registro público deshabilitado y cuentas sin PIN cerradas. Nombre inexistente, cuenta sin PIN y PIN
    // incorrecto dan la misma respuesta, el mismo límite y el mismo coste (scrypt contra un señuelo), para no
    // revelar qué nombres existen. El estado "sin PIN" solo lo ve el administrador en su panel.
    if (!limitePin.permitir(clavePin)) throw new HttpError(429, "Demasiados intentos de PIN. Espera un minuto.");
    const valido = verificarPin(pin, usuario?.pin_hash || PIN_SENUELO);
    if (!usuario?.pin_hash || !valido) {
      throw new HttpError(403, "Nombre o PIN incorrecto.", "PIN_INCORRECTO");
    }
    limitePin.reiniciar(clavePin);
    run("UPDATE users SET name = ?, last_seen = ? WHERE id = ?", validacion.valor, ahora(), usuario.id);
    usuario.name = validacion.valor;
  }

  const token = nuevoToken();
  const creado = ahora();
  const expira = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  run(
    "INSERT INTO sessions (token_hash, user_id, created_at, expires_at, ultima_actividad) VALUES (?, ?, ?, ?, ?)",
    hashToken(token), usuario.id, creado, expira, creado
  );
  auditar(usuario.id, "login", ctx.req);

  ctx.res.setHeader("Set-Cookie", [
    `selah_sid=${token}; ${atributosCookie(ctx.req, 30 * 24 * 60 * 60)}`,
    `selah_perfil=${firmarPerfil(usuario)}; ${atributosCookie(ctx.req, 30 * 24 * 60 * 60)}`
  ]);
  json(ctx.res, 200, {
    ok: true,
    usuario: usuarioPublico(usuario),
    prefs: prefsDe(usuario.id),
    capacidades: capacidadesDe(usuario.role),
    primerIngreso: !get("SELECT 1 AS x FROM messages WHERE user_id = ? LIMIT 1", usuario.id)
  });
};

ruta("POST", "/api/auth/login", manejarLogin);
ruta("POST", "/api/auth/entrar", manejarLogin);
ruta("POST", "/api/login", manejarLogin);

ruta("POST", "/api/auth/logout", async (ctx) => {
  const token = leerCookies(ctx.req).selah_sid;
  if (token) {
    run("DELETE FROM sessions WHERE token_hash = ?", hashToken(token));
    auditar(ctx.usuario?.id, "logout", ctx.req);
    revisarSSE();
  }
  ctx.res.setHeader("Set-Cookie", `selah_sid=; ${atributosCookie(ctx.req, 0)}`);
  json(ctx.res, 200, { ok: true });
});

ruta("GET", "/api/me", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, {
    usuario: usuarioPublico(u),
    prefs: prefsDe(u.id),
    capacidades: capacidadesDe(u.role),
    resumen: {
      mensajes: contarTabla("messages", u.id),
      notas: contarTabla("notes", u.id),
      metas: contarTabla("tasks", u.id),
      metasHechas: contarTabla("tasks", u.id, "AND done = 1"),
      animos: contarTabla("moods", u.id),
      rutinas: contarTabla("routines", u.id),
      avisosSinLeer: contarTabla("notifications", u.id, "AND read = 0")
    }
  });
});

ruta("POST", "/api/me/pin", async (ctx) => {
  const u = exigir(ctx);
  const pin = String(ctx.body?.pin || "");
  const actual = String(ctx.body?.actual || "");
  const clavePin = `${ctx.ip}:pin:${u.id}`;
  if (!limitePin.permitir(clavePin)) throw new HttpError(429, "Demasiados intentos de PIN. Espera un minuto.");
  if (!PIN_NUEVO.test(pin)) throw new HttpError(400, "El PIN debe tener entre 6 y 8 números.");

  const fila = get("SELECT pin_hash FROM users WHERE id = ?", u.id);
  if (fila?.pin_hash && !verificarPin(actual, fila.pin_hash)) {
    throw new HttpError(403, "El PIN actual no coincide.", "PIN_INCORRECTO");
  }
  run("UPDATE users SET pin_hash = ? WHERE id = ?", hashPin(pin), u.id);
  // Cambiar el PIN propio cierra las demás sesiones de la cuenta (y sus eventos); conserva la actual.
  run("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?", u.id, hashToken(leerCookies(ctx.req).selah_sid || ""));
  revisarSSE();
  limitePin.reiniciar(clavePin);
  auditar(u.id, "pin_actualizado", ctx.req);
  json(ctx.res, 200, { ok: true, mensaje: "PIN guardado con scrypt." });
});

ruta("PUT", "/api/prefs", async (ctx) => {
  const u = exigir(ctx);
  const prefs = guardarPrefs(u.id, ctx.body || {});
  json(ctx.res, 200, { ok: true, prefs });
});

// ---------- CHAT ----------
ruta("GET", "/api/chat/history", async (ctx) => {
  const u = exigir(ctx);
  const limite = Math.min(200, Math.max(1, Number(ctx.query.get("limite") || 60)));
  const filas = all(
    "SELECT id, role, content, type, module, provider, created_at FROM messages WHERE user_id = ? ORDER BY id DESC LIMIT ?",
    u.id, limite
  );
  json(ctx.res, 200, { mensajes: filas.reverse() });
});

ruta("DELETE", "/api/chat/history", async (ctx) => {
  const u = exigir(ctx);
  run("DELETE FROM messages WHERE user_id = ?", u.id);
  // Qué control lo pidió (diagnóstico de borrados inesperados, Fase 12.3); cualquier otro valor queda como desconocido.
  const origen = ["chat", "privacidad"].includes(ctx.query.get("origen")) ? ctx.query.get("origen") : "desconocido";
  auditar(u.id, "historial_borrado", ctx.req, { origen });
  json(ctx.res, 200, { ok: true });
});

// Guarda el saludo inicial como mensaje de SELAH para que la conversación
// posterior tenga contexto desde el primer turno (sin llamar a la IA).
ruta("POST", "/api/chat/saludo", async (ctx) => {
  const u = exigir(ctx);
  const texto = limpiarTexto(ctx.body?.texto || "", 600);
  if (!texto) return json(ctx.res, 200, { ok: true });
  run(
    "INSERT INTO messages (user_id, role, content, type, module, created_at) VALUES (?, 'assistant', ?, 'text', ?, ?)",
    u.id, texto, "Panel Principal", ahora()
  );
  json(ctx.res, 200, { ok: true });
});

ruta("POST", "/api/chat", async (ctx) => {
  const u = exigir(ctx);
  if (!origenPermitido(ctx.req)) throw new HttpError(403, "Origen no permitido.");
  if (!limiteChat.permitir(String(u.id))) throw new HttpError(429, "Espera unos segundos antes de otro mensaje.");

  const mensaje = limpiarTexto(ctx.body?.mensaje || ctx.body?.message, 2000);
  if (!mensaje) throw new HttpError(400, "Escribe o dicta un mensaje.");
  const modulo = limpiarTexto(ctx.body?.modulo || "Panel Principal", 60) || "Panel Principal";

  const memoriaCmd = mensaje.match(/^(activa|desactiva) la memoria$/i);
  if (memoriaCmd) {
    const config = memoryStore.guardarConfiguracion(u.id, { use_in_chat: memoriaCmd[1].toLowerCase() === "activa" });
    const texto = config.use_in_chat ? "Memoria activada para este usuario." : "Memoria desactivada. No usaré recuerdos en la conversación.";
    run("INSERT INTO messages (user_id, role, content, type, module, provider, created_at) VALUES (?, 'assistant', ?, 'text', ?, 'local', ?)", u.id, texto, modulo, ahora());
    auditar(u.id, "memoria_configuracion_chat", ctx.req, String(config.use_in_chat));
    return json(ctx.res, 200, { ok: true, respuesta: texto, proveedor: "local", local: true, capacidades: capacidadesDe(u.role) });
  }

  const historial = all(
    "SELECT role, content FROM messages WHERE user_id = ? ORDER BY id DESC LIMIT 10",
    u.id
  ).reverse();

  run(
    "INSERT INTO messages (user_id, role, content, type, module, created_at) VALUES (?, 'user', ?, ?, ?, ?)",
    u.id, mensaje, ctx.body?.tipo === "voice" ? "voice" : "text", modulo, ahora()
  );

  const recuerdo = extraerRecuerdo(mensaje);
  if (recuerdo) {
    const guardado = guardarRecuerdo(u.id, recuerdo, { explicito: true, source_type: "chat" });
    if (!guardado.ok) {
      const texto = `No guardé ese recuerdo: ${guardado.motivo}. Sigo contigo en esta conversación.`;
      run(
        "INSERT INTO messages (user_id, role, content, type, module, provider, created_at) VALUES (?, 'assistant', ?, 'text', ?, 'local', ?)",
        u.id, texto, modulo, ahora()
      );
      auditar(u.id, "memoria_no_guardada", ctx.req, guardado.motivo);
      return json(ctx.res, 200, { ok: true, respuesta: texto, proveedor: "local", local: true, memoria: false });
    }
    const texto = `Listo, lo recuerdo: ${recuerdo}.`;
    run(
      "INSERT INTO messages (user_id, role, content, type, module, provider, created_at) VALUES (?, 'assistant', ?, 'text', ?, 'local', ?)",
      u.id, texto, modulo, ahora()
    );
    auditar(u.id, "memoria_guardada", ctx.req, recuerdo);
    return json(ctx.res, 200, { ok: true, respuesta: texto, proveedor: "local", local: true, memoria: true });
  }

  const intencion = detectarIntento(mensaje);
  if (intencion) {
    const id = crypto.randomUUID();
    intencionesPendientes.set(id, { userId: u.id, intento: intencion, expira: Date.now() + 5 * 60_000 });
    const texto = `${intencion.resumen} ¿Confirmas?`;
    run(
      "INSERT INTO messages (user_id, role, content, type, module, provider, created_at) VALUES (?, 'assistant', ?, 'text', ?, 'local', ?)",
      u.id, texto, modulo, ahora()
    );
    return json(ctx.res, 200, {
      ok: true, respuesta: texto, proveedor: "local", local: true,
      requiereAprobacion: true, intencion: { id, ...intencion }
    });
  }

  const textoChat = mensaje.replace(/^[¿?¡!\s]+/, "");
  if (/^(qué recuerdas|que recuerdas|mis recuerdos|recuerdas algo)/i.test(textoChat)) {
    const recuerdos = memoriasDe(u.id, mensaje).slice(0, 5).map((x) => x.valor).filter(Boolean);
    const texto = recuerdos.length
      ? `Recuerdo esto: ${recuerdos.join("; ").replace(/[.\s]+$/, "")}.`
      : "No tengo recuerdos guardados sobre eso todavía.";
    run(
      "INSERT INTO messages (user_id, role, content, type, module, provider, created_at) VALUES (?, 'assistant', ?, 'text', ?, 'local', ?)",
      u.id, texto, modulo, ahora()
    );
    return json(ctx.res, 200, { ok: true, respuesta: texto, proveedor: "local", local: true, memoria: true });
  }

  if (/^(mis tareas|qué tengo pendiente|que tengo pendiente|tareas pendientes)/i.test(textoChat)) {
    const pendientes = all("SELECT title FROM tasks WHERE user_id = ? AND done = 0 ORDER BY id DESC LIMIT 5", u.id);
    const texto = pendientes.length
      ? `Tienes ${pendientes.length} tareas pendientes: ${pendientes.map((x) => x.title).join("; ")}.`
      : "No tienes tareas pendientes ahora mismo.";
    run(
      "INSERT INTO messages (user_id, role, content, type, module, provider, created_at) VALUES (?, 'assistant', ?, 'text', ?, 'local', ?)",
      u.id, texto, modulo, ahora()
    );
    return json(ctx.res, 200, { ok: true, respuesta: texto, proveedor: "local", local: true, tareas: true });
  }

  if (debeOrquestar(mensaje)) {
    const orchestrado = await intelligence.procesar({
      mensaje, usuario: u, rol: u.role, prefs: prefsDe(u.id), modulo,
      historial, memoria: memoriasDe(u.id, mensaje), ...controlPlan(ctx)
    });
    if (orchestrado.plan) {
      run(
        "INSERT INTO messages (user_id, role, content, type, module, provider, created_at) VALUES (?, 'assistant', ?, 'text', ?, ?, ?)",
        u.id, orchestrado.respuesta || "Ya está; revisa el detalle del plan en pantalla.", modulo, orchestrado.proveedor || "intelligence", ahora()
      );
      auditar(u.id, "intelligence_plan", `${orchestrado.plan.id}:${orchestrado.estado}`);
    }
    return json(ctx.res, 200, {
      ok: Boolean(orchestrado.ok),
      respuesta: orchestrado.error || orchestrado.respuesta || "No pude completar la acción; revisa el detalle en pantalla.",
      proveedor: orchestrado.proveedor || "intelligence",
      local: orchestrado.modo !== "GEMINI",
      orchestrado: true,
      plan: orchestrado.plan ? {
        id: orchestrado.plan.id,
        estado: orchestrado.plan.estado,
        objetivo: orchestrado.plan.objetivo,
        pasos: orchestrado.plan.pasos.map((p) => ({ id: p.id, herramienta: p.herramienta, estado: p.estado, riesgo: p.riesgo }))
      } : null,
      resultados: orchestrado.resultados || {},
      documentos: orchestrado.documentos || [],
      metricas: orchestrado.metricas || {},
      errores: orchestrado.errores || [],
      codigo: orchestrado.codigo || ""
    });
  }

  const inicio = Date.now();
  const contexto = contextoChat(u.id, mensaje, historial);
  const estilo = prefsDe(u.id).estilo === "jarvis" ? "jarvis" : "sereno";
  const respuesta = await responderIA({
    mensaje, nombre: u.name, modulo, historial, estilo, soloLocal: soloLocalDe(u.id),
    memoria: contexto.texto
  });
  const ms = Date.now() - inicio;

  const r = run(
    "INSERT INTO messages (user_id, role, content, type, module, provider, created_at) VALUES (?, 'assistant', ?, 'text', ?, ?, ?)",
    u.id, respuesta.texto, modulo, respuesta.proveedor || "local", ahora()
  );
  run(
    "INSERT INTO progress (user_id, kind, detail, value, created_at) VALUES (?, 'conversacion', ?, 1, ?)",
    u.id, modulo, ahora()
  );

  json(ctx.res, 200, {
    ok: true,
    id: r.id,
    respuesta: respuesta.texto,
    proveedor: respuesta.proveedor,
    modelo: respuesta.modelo,
    local: Boolean(respuesta.local),
    errores: respuesta.errores || [],
    ms,
    // Medición real: caracteres del bloque de contexto enviado y tokens solo si el proveedor los informa.
    contexto: { caracteres: contexto.texto.length, recuerdos: contexto.recuerdos, turnos: Math.min(historial.length, 10) },
    tokens: respuesta.uso || null
  });
});

// ---------- INTENCIONES CON APROBACIÓN ----------
ruta("POST", "/api/intents/aprobar", async (ctx) => {
  const u = exigir(ctx);
  const id = String(ctx.body?.id || "");
  const pendiente = intencionesPendientes.get(id);
  if (!pendiente || pendiente.userId !== u.id || pendiente.expira < Date.now()) {
    throw new HttpError(404, "Esa acción ya no está disponible. Vuelve a pedirla.");
  }
  intencionesPendientes.delete(id);
  const modulo = "Panel Principal";

  if (ctx.body?.aprobar !== true) {
    auditar(u.id, "intencion_cancelada", ctx.req, pendiente.intento.tipo);
    return json(ctx.res, 200, { ok: true, ejecutado: false, respuesta: "Acción cancelada." });
  }

  let resultado;
  try {
    resultado = await ejecutarDep(pendiente.intento, u.id);
  } catch (error) {
    resultado = { ejecutado: false, texto: `No pude completar la acción: ${error.message}` };
  }
  run(
    "INSERT INTO messages (user_id, role, content, type, module, provider, created_at) VALUES (?, 'assistant', ?, 'text', ?, 'local', ?)",
    u.id, resultado.texto, modulo, ahora()
  );
  auditar(u.id, resultado.ejecutado ? "intencion_aprobada" : "intencion_fallida", ctx.req, pendiente.intento.tipo);
  json(ctx.res, 200, { ok: resultado.ejecutado, ejecutado: resultado.ejecutado, respuesta: resultado.texto });
});

// ---------- MEMORY ENGINE ----------
ruta("GET", "/api/memory", async (ctx) => {
  const u = exigir(ctx);
  const q = limpiarTexto(ctx.query.get("q"), 120);
  const categoria = limpiarTexto(ctx.query.get("categoria"), 40);
  const estado = limpiarTexto(ctx.query.get("estado"), 20) || "ACTIVE";
  const limite = Math.min(200, Math.max(1, Number(ctx.query.get("limite") || 60)));
  const resultados = q
    ? memoryRetrieval.buscarSync({ userId: u.id, consulta: q, limite }).map((r) => ({
      ...normalizarFila(r.recuerdo), puntaje: r.puntaje, motivos: r.motivos
    }))
    : memoryStore.listar(u.id, { estado, categoria: categoria || null, limite });
  json(ctx.res, 200, {
    recuerdos: resultados,
    categorias: memoryStore.categorias(u.id),
    configuracion: memoryStore.configuracion(u.id)
  });
});

ruta("GET", "/api/memory/categories", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, { categorias: memoryStore.categorias(u.id) });
});

ruta("GET", "/api/memory/settings", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, { configuracion: memoryStore.configuracion(u.id) });
});

ruta("PUT", "/api/memory/settings", async (ctx) => {
  const u = exigir(ctx);
  if (!origenPermitido(ctx.req)) throw new HttpError(403, "Origen no permitido.");
  const mode = String(ctx.body?.mode || "").toUpperCase();
  if (mode && !["DESACTIVADA", "EXPLICITA", "SUGERENCIAS", "ASISTIDA"].includes(mode)) {
    throw new HttpError(400, "Modo de memoria no válido.");
  }
  const config = memoryStore.guardarConfiguracion(u.id, {
    mode: mode || undefined,
    use_in_chat: ctx.body?.use_in_chat === undefined ? undefined : Boolean(ctx.body.use_in_chat)
  });
  auditar(u.id, "memoria_configuracion", ctx.req, `${config.mode}:${config.use_in_chat}`);
  json(ctx.res, 200, { ok: true, configuracion: config });
});

ruta("POST", "/api/memory", async (ctx) => {
  const u = exigir(ctx);
  if (!origenPermitido(ctx.req)) throw new HttpError(403, "Origen no permitido.");
  const texto = limpiarTexto(ctx.body?.texto || ctx.body?.valor, 240);
  if (texto.length < 3) throw new HttpError(400, "Escribe un recuerdo de al menos 3 caracteres.");
  const resultado = guardarRecuerdo(u.id, texto, {
    explicito: ctx.body?.explicito !== false,
    confirmado: Boolean(ctx.body?.confirmado),
    confirmarActualizacion: Boolean(ctx.body?.confirmarActualizacion),
    source_type: "panel"
  });
  if (!resultado.ok) {
    if (resultado.requiereConfirmacion) {
      return json(ctx.res, 409, {
        ok: false, codigo: "CONFIRMAR_ACTUALIZACION", error: resultado.motivo,
        candidatoId: resultado.candidatoId
      });
    }
    return json(ctx.res, 400, { ok: false, error: resultado.motivo, duplicado: Boolean(resultado.duplicado) });
  }
  auditar(u.id, "memoria_guardada", ctx.req, `${resultado.categoria}:${texto.slice(0, 40)}`);
  json(ctx.res, 201, {
    ok: true, recuerdo: resultado.fila, categoria: resultado.categoria,
    recuerdos: memoryStore.listar(u.id, { estado: "ACTIVE", limite: 60 })
  });
});

ruta("PATCH", "/api/memory/:id", async (ctx) => {
  const u = exigir(ctx);
  if (!origenPermitido(ctx.req)) throw new HttpError(403, "Origen no permitido.");
  const id = Number(ctx.params.id);
  const actual = memoryStore.obtener(u.id, id);
  if (!actual) throw new HttpError(404, "Recuerdo no encontrado.");
  const estado = String(ctx.body?.estado || "").toUpperCase();
  if (estado) {
    if (estado === "DELETED") throw new HttpError(400, "Usa DELETE para eliminar un recuerdo.");
    const resultado = memoryStore.cambiarEstado(u.id, id, estado, "Cambio del usuario");
    if (!resultado.ok) throw new HttpError(400, resultado.motivo);
  }
  const cambios = {};
  for (const clave of ["contenido", "category", "title", "tags", "importance", "verification_status", "valid_until"]) {
    if (ctx.body?.[clave] !== undefined) cambios[clave] = ctx.body[clave];
  }
  const fila = Object.keys(cambios).length ? memoryStore.actualizar(u.id, id, cambios) : memoryStore.obtener(u.id, id);
  auditar(u.id, "memoria_actualizada", ctx.req, String(id));
  json(ctx.res, 200, { ok: true, recuerdo: normalizarFila(fila) });
});

ruta("DELETE", "/api/memory/:id", async (ctx) => {
  const u = exigir(ctx);
  if (!origenPermitido(ctx.req)) throw new HttpError(403, "Origen no permitido.");
  const resultado = memoryStore.cambiarEstado(u.id, Number(ctx.params.id), "DELETED", "Eliminado por el usuario");
  if (!resultado.ok) throw new HttpError(400, resultado.motivo);
  auditar(u.id, "memoria_borrada", ctx.req, ctx.params.id);
  json(ctx.res, 200, { ok: true, recuerdos: memoryStore.listar(u.id, { estado: "ACTIVE", limite: 60 }) });
});

ruta("GET", "/api/memory/diagnostics", async (ctx) => {
  esAdmin(ctx);
  const diag = diagnosticoMemoria.instantanea();
  json(ctx.res, 200, {
    ok: true,
    ...diag,
    base: { tabla: "memory", filas: get("SELECT COUNT(*) AS c FROM memory")?.c || 0 },
    tombstone: get("SELECT COUNT(*) AS c FROM memory_tombstones")?.c || 0
  });
});

// ---------- PROGRAMACIONES LOCALES ----------
ruta("GET", "/api/schedules", async (ctx) => {
  const u = exigir(ctx);
  const filas = all(
    "SELECT id, nombre, hora, accion, mensaje, activo, last_run FROM schedules WHERE user_id = ? ORDER BY hora, id",
    u.id
  );
  json(ctx.res, 200, { programaciones: filas });
});

ruta("POST", "/api/schedules", async (ctx) => {
  const u = exigir(ctx);
  const nombre = limpiarTexto(ctx.body?.nombre, 80);
  const hora = String(ctx.body?.hora || "");
  const accion = String(ctx.body?.accion || "");
  if (!nombre) throw new HttpError(400, "La programación necesita un nombre.");
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) throw new HttpError(400, "La hora debe estar en formato HH:MM.");
  if (!ACCIONES.has(accion)) throw new HttpError(400, "Acción no válida.");
  const mensaje = limpiarTexto(ctx.body?.mensaje, 400);
  const r = run(
    "INSERT INTO schedules (user_id, nombre, hora, accion, mensaje, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    u.id, nombre, hora, accion, mensaje || null, ahora()
  );
  auditar(u.id, "programacion_creada", ctx.req, `${hora} ${accion}`);
  json(ctx.res, 201, { ok: true, id: r.id });
});

ruta("PATCH", "/api/schedules/:id", async (ctx) => {
  const u = exigir(ctx);
  const id = Number(ctx.params.id);
  const fila = get("SELECT * FROM schedules WHERE id = ? AND user_id = ?", id, u.id);
  if (!fila) throw new HttpError(404, "Programación no encontrada.");
  const activo = typeof ctx.body?.activo === "boolean" ? (ctx.body.activo ? 1 : 0) : fila.activo;
  run("UPDATE schedules SET activo = ?, last_run = NULL WHERE id = ? AND user_id = ?", activo, id, u.id);
  auditar(u.id, "programacion_actualizada", ctx.req, `${id}:${activo}`);
  json(ctx.res, 200, { ok: true, activo: Boolean(activo) });
});

ruta("DELETE", "/api/schedules/:id", async (ctx) => {
  const u = exigir(ctx);
  run("DELETE FROM schedules WHERE id = ? AND user_id = ?", Number(ctx.params.id), u.id);
  auditar(u.id, "programacion_borrada", ctx.req, ctx.params.id);
  json(ctx.res, 200, { ok: true });
});

// ---------- REPASO ESPACIADO ----------
ruta("GET", "/api/flashcards", async (ctx) => {
  const u = exigir(ctx);
  const filas = all(
    `SELECT id, frente, dorso, fase, intervalo, facilidad, repeticiones,
            aciertos, fallos, proxima, last_review, created_at
       FROM flashcards WHERE user_id = ? ORDER BY proxima, id`,
    u.id
  );
  json(ctx.res, 200, {
    tarjetas: filas,
    resumen: {
      total: filas.length,
      pendientes: tarjetasPendientes(filas).length,
      dominadas: filas.filter(esDominada).length
    }
  });
});

ruta("POST", "/api/flashcards", async (ctx) => {
  const u = exigir(ctx);
  const frente = limpiarTexto(ctx.body?.frente, 300);
  const dorso = limpiarTexto(ctx.body?.dorso, 1200);
  if (!frente || !dorso) throw new HttpError(400, "La tarjeta necesita frente y dorso.");
  const r = run(
    `INSERT INTO flashcards (user_id, frente, dorso, proxima, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    u.id, frente, dorso, ahora(), ahora()
  );
  auditar(u.id, "flashcard_creada", ctx.req);
  json(ctx.res, 201, { ok: true, id: r.id });
});

ruta("POST", "/api/flashcards/:id/revisar", async (ctx) => {
  const u = exigir(ctx);
  const id = Number(ctx.params.id);
  const tarjeta = get("SELECT * FROM flashcards WHERE id = ? AND user_id = ?", id, u.id);
  if (!tarjeta) throw new HttpError(404, "Tarjeta no encontrada.");
  const calidad = Math.max(0, Math.min(5, Number(ctx.body?.calidad)));
  if (!Number.isFinite(calidad)) throw new HttpError(400, "Calificación no válida.");

  const siguiente = calcularSiguiente({ ...tarjeta, calidad, ahoraMs: Date.now() });
  run(
    `UPDATE flashcards
        SET fase = ?, intervalo = ?, facilidad = ?, repeticiones = ?,
            aciertos = ?, fallos = ?, proxima = ?, last_review = ?
      WHERE id = ? AND user_id = ?`,
    siguiente.fase, siguiente.intervalo, siguiente.facilidad, siguiente.repeticiones,
    (tarjeta.aciertos || 0) + (calidad >= 3 ? 1 : 0),
    (tarjeta.fallos || 0) + (calidad < 3 ? 1 : 0),
    siguiente.proxima, ahora(), id, u.id
  );
  auditar(u.id, "flashcard_revisada", ctx.req, `${id}:${calidad}`);
  json(ctx.res, 200, { ok: true, ...siguiente });
});

ruta("DELETE", "/api/flashcards/:id", async (ctx) => {
  const u = exigir(ctx);
  run("DELETE FROM flashcards WHERE id = ? AND user_id = ?", Number(ctx.params.id), u.id);
  auditar(u.id, "flashcard_borrada", ctx.req, ctx.params.id);
  json(ctx.res, 200, { ok: true });
});

// ---------- BIBLIOTECA OFFLINE ----------
function guardarEnBiblioteca(userId, entrada) {
  const momento = ahora();
  run(
    `INSERT INTO biblioteca (user_id, tipo, consulta, titulo, texto, fuente, enlace, guardado, actualizado)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, tipo, consulta) DO UPDATE SET
       titulo = excluded.titulo, texto = excluded.texto, fuente = excluded.fuente,
       enlace = excluded.enlace, actualizado = excluded.actualizado`,
    userId, entrada.tipo, entrada.consulta, entrada.titulo, entrada.texto,
    entrada.fuente, entrada.enlace, momento, momento
  );
  return get(
    "SELECT * FROM biblioteca WHERE user_id = ? AND tipo = ? AND consulta = ?",
    userId, entrada.tipo, entrada.consulta
  );
}

ruta("GET", "/api/biblioteca", async (ctx) => {
  const u = exigir(ctx);
  const filas = all(
    `SELECT id, tipo, consulta, titulo, texto, fuente, enlace, guardado, actualizado
       FROM biblioteca WHERE user_id = ? ORDER BY actualizado DESC LIMIT 60`,
    u.id
  );
  json(ctx.res, 200, {
    entradas: filas.map((f) => ({ ...f, antigua: esAntigua(f.actualizado) }))
  });
});

ruta("POST", "/api/biblioteca", async (ctx) => {
  const u = exigir(ctx);
  let entrada;

  if (ctx.body?.titulo && ctx.body?.texto) {
    const validacion = validarEntrada(ctx.body);
    if (!validacion.ok) throw new HttpError(400, validacion.error);
    entrada = validacion.valor;
  } else {
    const consulta = limpiarTexto(ctx.body?.consulta, 120);
    if (consulta.length < 2) throw new HttpError(400, "Escribe una consulta de al menos 2 caracteres.");
    const respuesta = await buscarInteligente(consulta);
    if (!respuesta.ok || !respuesta.texto) {
      throw new HttpError(502, respuesta.error || "No se pudo obtener el resumen.");
    }
    const validacion = validarEntrada({
      consulta,
      titulo: respuesta.titulo,
      texto: respuesta.texto,
      fuente: respuesta.fuente,
      enlace: respuesta.enlace,
      tipo: respuesta.tipo === "resumen" ? "wikipedia" : "noticia"
    });
    if (!validacion.ok) throw new HttpError(502, validacion.error);
    entrada = validacion.valor;
  }

  const fila = guardarEnBiblioteca(u.id, entrada);
  auditar(u.id, "biblioteca_guardada", ctx.req, entrada.consulta);
  json(ctx.res, 201, { ok: true, entrada: fila });
});

ruta("POST", "/api/biblioteca/:id/actualizar", async (ctx) => {
  const u = exigir(ctx);
  const fila = get("SELECT * FROM biblioteca WHERE id = ? AND user_id = ?", Number(ctx.params.id), u.id);
  if (!fila) throw new HttpError(404, "Entrada no encontrada.");
  const respuesta = await buscarInteligente(fila.consulta);
  if (!respuesta.ok || !respuesta.texto) {
    throw new HttpError(502, respuesta.error || "No se pudo actualizar el resumen.");
  }
  const validacion = validarEntrada({
    consulta: fila.consulta,
    titulo: respuesta.titulo,
    texto: respuesta.texto,
    fuente: respuesta.fuente,
    enlace: respuesta.enlace,
    tipo: respuesta.tipo === "resumen" ? "wikipedia" : "noticia"
  });
  if (!validacion.ok) throw new HttpError(502, validacion.error);
  const actualizada = guardarEnBiblioteca(u.id, validacion.valor);
  auditar(u.id, "biblioteca_actualizada", ctx.req, fila.consulta);
  json(ctx.res, 200, { ok: true, entrada: actualizada });
});

ruta("DELETE", "/api/biblioteca/:id", async (ctx) => {
  const u = exigir(ctx);
  run("DELETE FROM biblioteca WHERE id = ? AND user_id = ?", Number(ctx.params.id), u.id);
  auditar(u.id, "biblioteca_borrada", ctx.req, ctx.params.id);
  json(ctx.res, 200, { ok: true });
});

// ---------- DIRECTORIO DE AYUDA LOCAL ----------
const CATEGORIAS_AYUDA = new Set(["emergencias", "salud", "orientacion", "educacion", "otro"]);

function datosAyuda(body = {}, parcial = false) {
  const nombre = limpiarTexto(body?.nombre, 120);
  const categoria = String(body?.categoria || "");
  if (!parcial && !nombre) throw new HttpError(400, "El contacto necesita un nombre.");
  if (!parcial && !CATEGORIAS_AYUDA.has(categoria)) {
    throw new HttpError(400, "Categoría no válida.");
  }
  return {
    nombre: nombre || null,
    categoria: CATEGORIAS_AYUDA.has(categoria) ? categoria : null,
    telefono: limpiarTexto(body?.telefono, 40) || null,
    direccion: limpiarTexto(body?.direccion, 200) || null,
    enlace: limpiarTexto(body?.enlace, 500) || null,
    notas: limpiarTexto(body?.notas, 400) || null
  };
}

ruta("GET", "/api/directorio", async (ctx) => {
  exigir(ctx);
  json(ctx.res, 200, {
    contactos: all(
      `SELECT id, nombre, categoria, telefono, direccion, enlace, notas, updated_at
         FROM directorio ORDER BY categoria, nombre`
    )
  });
});

ruta("POST", "/api/directorio", async (ctx) => {
  const u = esAdmin(ctx);
  const datos = datosAyuda(ctx.body || {});
  const r = run(
    `INSERT INTO directorio (nombre, categoria, telefono, direccion, enlace, notas, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    datos.nombre, datos.categoria, datos.telefono, datos.direccion,
    datos.enlace, datos.notas, ahora(), ahora()
  );
  auditar(u.id, "directorio_creado", ctx.req, datos.nombre);
  json(ctx.res, 201, { ok: true, id: r.id });
});

ruta("POST", "/api/directorio/plantilla", async (ctx) => {
  const u = esAdmin(ctx);
  for (const categoria of CATEGORIAS_AYUDA) {
    const existe = get("SELECT 1 AS x FROM directorio WHERE categoria = ? LIMIT 1", categoria);
    if (existe) continue;
    run(
      `INSERT INTO directorio (nombre, categoria, notas, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)`,
      `${categoria} · por completar`, categoria,
      "Verifica los datos con fuentes oficiales antes de compartirlos.", ahora(), ahora()
    );
  }
  auditar(u.id, "directorio_plantilla", ctx.req);
  json(ctx.res, 200, { ok: true });
});

ruta("PATCH", "/api/directorio/:id", async (ctx) => {
  const u = esAdmin(ctx);
  const id = Number(ctx.params.id);
  const actual = get("SELECT * FROM directorio WHERE id = ?", id);
  if (!actual) throw new HttpError(404, "Contacto no encontrado.");
  const datos = datosAyuda(ctx.body || {}, true);
  run(
    `UPDATE directorio SET nombre = ?, categoria = ?, telefono = ?, direccion = ?,
            enlace = ?, notas = ?, updated_at = ? WHERE id = ?`,
    datos.nombre ?? actual.nombre,
    datos.categoria ?? actual.categoria,
    datos.telefono ?? actual.telefono,
    datos.direccion ?? actual.direccion,
    datos.enlace ?? actual.enlace,
    datos.notas ?? actual.notas,
    ahora(), id
  );
  auditar(u.id, "directorio_actualizado", ctx.req, String(id));
  json(ctx.res, 200, { ok: true });
});

ruta("DELETE", "/api/directorio/:id", async (ctx) => {
  const u = esAdmin(ctx);
  run("DELETE FROM directorio WHERE id = ?", Number(ctx.params.id));
  auditar(u.id, "directorio_borrado", ctx.req, ctx.params.id);
  json(ctx.res, 200, { ok: true });
});

// ---------- VOZ ----------
ruta("GET", "/api/tts/status", async (ctx) => {
  const voces = await listarVoces().catch((e) => ({ configurada: Boolean(env("ELEVENLABS_API_KEY")), voces: [], error: e.message }));
  json(ctx.res, 200, {
    ...estadoVoz(),
    ...voces,
    alternativaLocal: "Si ElevenLabs falla, el navegador lee con speechSynthesis."
  });
});

ruta("GET", "/api/tts/voices", async (ctx) => {
  try {
    const datos = await listarVoces();
    json(ctx.res, 200, datos);
  } catch (error) {
    json(ctx.res, 502, { configurada: Boolean(env("ELEVENLABS_API_KEY")), voces: [], error: error.message });
  }
});

ruta("POST", "/api/tts", async (ctx) => {
  const u = exigir(ctx);
  if (!limiteVoz.permitir(String(u.id))) throw new HttpError(429, "Demasiadas solicitudes de voz. Espera un minuto.");

  const texto = limpiarTexto(ctx.body?.texto || ctx.body?.text, 700);
  if (!texto) throw new HttpError(400, "No hay texto para leer.");
  // 501: el cliente cae a la voz del navegador, sin enviar el texto a ElevenLabs.
  if (soloLocalDe(u.id)) throw new HttpError(501, "Modo local: se usa la voz del navegador.", "MODO_LOCAL");

  try {
    const { audio, contentType, cache: deCache } = await sintetizar({ texto, vozId: ctx.body?.vozId });
    ctx.res.writeHead(200, {
      "Content-Type": contentType,
      "Content-Length": audio.length,
      "Cache-Control": "no-store",
      "X-Voz-Cache": deCache ? "si" : "no"
    });
    ctx.res.end(audio);
  } catch (error) {
    if (error.codigo === "SIN_CLAVE") {
      return json(ctx.res, 501, {
        ok: false,
        codigo: "SIN_CLAVE",
        error: error.message,
        alternativa: "browser",
        comoConfigurar: "Abre .env y completa ELEVENLABS_API_KEY y ELEVENLABS_VOICE_ID. Reinicia el servidor."
      });
    }
    auditar(u.id, "tts_error", ctx.req, error.message);
    json(ctx.res, 502, { ok: false, codigo: error.codigo || "ERROR_TTS", error: error.message });
  }
});

ruta("GET", "/api/voice/status", async (ctx) => {
  const u = exigir(ctx);
  json(ctx.res, 200, {
    ok: true,
    reconocimiento: "no verificable desde el servidor",
    sintesis: estadoVoz(),
    capacidades: capacidadesDe(u.role),
    nota: "El estado del micrófono y del reconocimiento solo puede verificarlo el navegador."
  });
});

// ---------- DATOS EXTERNOS ----------
ruta("GET", "/api/weather", async (ctx) => {
  const prefs = ctx.usuario ? prefsDe(ctx.usuario.id) : PREFS_DEFECTO;
  const lat = Number(ctx.query.get("lat") ?? prefs.lat);
  const lon = Number(ctx.query.get("lon") ?? prefs.lon);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) throw new HttpError(400, "Latitud inválida.");
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) throw new HttpError(400, "Longitud inválida.");

  try {
    const datos = await obtenerClima(lat, lon);
    json(ctx.res, 200, { ok: true, ...datos, lat, lon });
  } catch (error) {
    json(ctx.res, 502, { ok: false, error: error.message });
  }
});

ruta("GET", "/api/quakes", async (ctx) => {
  try {
    const datos = await obtenerSismos(ctx.query.get("min") || "4.5");
    json(ctx.res, 200, { ok: true, ...datos });
  } catch (error) {
    json(ctx.res, 502, { ok: false, error: error.message });
  }
});

ruta("GET", "/api/tsunami", async (ctx) => {
  try {
    const datos = await obtenerTsunami();
    json(ctx.res, 200, { ok: true, ...datos });
  } catch (error) {
    json(ctx.res, 502, { ok: false, error: error.message });
  }
});

ruta("GET", "/api/cyber/kev", async (ctx) => {
  try {
    const limite = Math.min(100, Math.max(1, Number(ctx.query.get("limite") || 40)));
    const datos = await obtenerKev(limite);
    json(ctx.res, 200, { ok: true, ...datos });
  } catch (error) {
    json(ctx.res, 502, { ok: false, error: error.message });
  }
});

ruta("POST", "/api/vision", async (ctx) => {
  const u = exigir(ctx);
  if (!origenPermitido(ctx.req)) throw new HttpError(403, "Origen no permitido.");
  if (!limiteVoz.permitir(String(u.id))) throw new HttpError(429, "Espera unos segundos antes de otra lectura.");
  if (soloLocalDe(u.id)) throw new HttpError(403, "Modo local activo: el análisis de imágenes usa un proveedor externo.", "MODO_LOCAL");
  const datos = await visionEngine.procesar({ body: ctx.body, userId: u.id, rol: u.role });
  if (datos.ok) {
    run("INSERT INTO progress (user_id, kind, detail, value, created_at) VALUES (?, 'vision', ?, 1, ?)", u.id, `Visión · ${datos.modo}`, ahora());
  }
  const estado = datos.estado || "FALLIDO";
  const status = estado === "VALIDACION_FALLIDA" ? 400
    : ["SIN_CONFIGURAR", "LIMITE_ALCANZADO", "REQUIERE_CONFIGURACION", "TEMPORALMENTE_NO_DISPONIBLE", "SIN_CONEXION"].includes(estado) ? 502
      : datos.ok ? 200 : 502;
  json(ctx.res, status, { ...datos, error: datos.motivo || datos.error || "" });
});

ruta("GET", "/api/vision/status", async (ctx) => {
  const u = exigir(ctx);
  const estado = visionEngine.estado();
  json(ctx.res, 200, {
    ok: true,
    ...estado,
    proveedorGemini: Boolean(clavesIA().gemini),
    limiteCuerpo: "6 MB (solo /api/vision)",
    capacidades: capacidadesDe(u.role),
    nota: "La cámara y la pantalla solo se activan en el navegador con consentimiento del usuario."
  });
});

ruta("POST", "/api/vision/validate", async (ctx) => {
  const u = exigir(ctx);
  if (!origenPermitido(ctx.req)) throw new HttpError(403, "Origen no permitido.");
  const validacion = validarSolicitudVisual(ctx.body || {});
  json(ctx.res, validacion.ok ? 200 : 400, validacion.ok
    ? { ok: true, mime: validacion.imagen.mime, bytes: validacion.imagen.bytes, modo: validacion.modo }
    : { ok: false, error: validacion.motivo });
});

ruta("GET", "/api/vision/diagnostics", async (ctx) => {
  esAdmin(ctx);
  json(ctx.res, 200, { ok: true, ...visionEngine.estado(), proveedores: diagnosticarProveedores().filter((p) => p.id === "gemini") });
});

ruta("GET", "/api/news", async (ctx) => {
  try {
    const datos = await obtenerNoticias({
      tema: ctx.query.get("tema") || "",
      limite: Math.min(20, Math.max(1, Number(ctx.query.get("limite") || 8)))
    });
    json(ctx.res, 200, datos);
  } catch (error) {
    json(ctx.res, 502, { ok: false, error: error.message });
  }
});

ruta("GET", "/api/universal", async (ctx) => {
  const u = exigir(ctx);
  const datos = await buscarUniversal({
    q: ctx.query.get("q") || "",
    userId: u.id,
    deps: { all, detectarIntento, obtenerNoticias, buscarInteligente }
  });
  json(ctx.res, datos.ok ? 200 : 400, datos);
});

ruta("GET", "/api/search", async (ctx) => {
  try {
    const datos = await buscarInteligente(ctx.query.get("q") || "");
    json(ctx.res, datos.ok ? 200 : 404, datos);
  } catch (error) {
    json(ctx.res, 502, { ok: false, error: error.message });
  }
});

// Telemetría real del sistema (sin cifras inventadas).
ruta("GET", "/api/status", async (ctx) => {
  const u = ctx.usuario;
  const mensajes = u ? get("SELECT COUNT(*) AS c FROM messages WHERE user_id = ?", u.id)?.c || 0 : 0;
  json(ctx.res, 200, {
    ok: true,
    sistema: "SELAH local",
    version: VERSION,
    latencia: "medida en cada respuesta",
    proveedor: proveedorPreferido(),
    modelos: modelosSugeridos(),
    voz: estadoVoz().configurada ? "ElevenLabs" : "Navegador",
    base: "SQLite local",
    mensajes,
    uptimeSeg: Math.floor((Date.now() - INICIO) / 1000)
  });
});

ruta("GET", "/api/mining", async (ctx) => {
  json(ctx.res, 200, { ok: true, ...mineriaEnVivo(), catalogo: SITIOS_MINEROS });
});

ruta("GET", "/api/mining/live", async (ctx) => {
  json(ctx.res, 200, { ok: true, ...mineriaEnVivo() });
});

// ---------- ÁNIMO ----------
ruta("GET", "/api/moods", async (ctx) => {
  const u = exigir(ctx);
  const limite = Math.min(200, Math.max(1, Number(ctx.query.get("limite") || 60)));
  const filas = all(
    "SELECT id, score, energy, tags, note, created_at FROM moods WHERE user_id = ? ORDER BY id DESC LIMIT ?",
    u.id, limite
  );
  json(ctx.res, 200, { animos: filas });
});

ruta("POST", "/api/moods", async (ctx) => {
  const u = exigir(ctx);
  const score = Number(ctx.body?.score);
  if (!Number.isInteger(score) || score < 1 || score > 5) {
    throw new HttpError(400, "El ánimo debe ser un número entero del 1 al 5.");
  }
  const energy = Number.isFinite(Number(ctx.body?.energy)) ? Math.max(0, Math.min(100, Number(ctx.body.energy))) : null;
  const tags = Array.isArray(ctx.body?.tags) ? ctx.body.tags.slice(0, 8).map((t) => limpiarTexto(t, 24)) : [];
  const note = limpiarTexto(ctx.body?.note, 500);

  const r = run(
    "INSERT INTO moods (user_id, score, energy, tags, note, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    u.id, score, energy, JSON.stringify(tags), note, ahora()
  );
  run(
    "INSERT INTO progress (user_id, kind, detail, value, created_at) VALUES (?, 'animo', ?, ?, ?)",
    u.id, tags.join(", "), score, ahora()
  );

  const mensaje =
    score >= 4
      ? "Buen ánimo registrado. Aprovecha para avanzar en lo importante."
      : score === 3
        ? "Día neutro: elige una tarea corta y date un respiro."
        : "Gracias por ser honesto. Hoy toca bajar la exigencia y pedir apoyo si lo necesitas.";

  json(ctx.res, 201, { ok: true, id: r.id, mensaje });
});

// ---------- PROGRESO ----------
ruta("GET", "/api/progress", async (ctx) => {
  const u = exigir(ctx);

  const serie = [];
  for (let i = 6; i >= 0; i--) {
    const dia = new Date();
    dia.setDate(dia.getDate() - i);
    const clave = dia.toISOString().slice(0, 10);
    const animo = get(
      "SELECT AVG(score) AS promedio FROM moods WHERE user_id = ? AND date(created_at) = ?",
      u.id, clave
    );
    const metas = get(
      "SELECT COUNT(*) AS total, SUM(done) AS hechas FROM tasks WHERE user_id = ? AND date(created_at) = ?",
      u.id, clave
    );
    serie.push({
      fecha: clave,
      animo: animo?.promedio ? Number(animo.promedio.toFixed(2)) : null,
      metas: metas?.total || 0,
      hechas: metas?.hechas || 0
    });
  }

  const dias = all(
    "SELECT DISTINCT date(created_at) AS d FROM progress WHERE user_id = ? ORDER BY d DESC LIMIT 60",
    u.id
  ).map((f) => f.d);
  let racha = 0;
  const hoy = new Date();
  for (let i = 0; i < 60; i++) {
    const d = new Date(hoy);
    d.setDate(hoy.getDate() - i);
    const clave = d.toISOString().slice(0, 10);
    if (dias.includes(clave)) racha++;
    else if (i > 0) break;
  }

  json(ctx.res, 200, {
    serie,
    racha,
    totales: {
      conversaciones: contarTabla("messages", u.id, "AND role = 'user'"),
      pausas: contarTabla("progress", u.id, "AND kind = 'pausa'"),
      metasHechas: contarTabla("tasks", u.id, "AND done = 1"),
      metasTotal: contarTabla("tasks", u.id),
      notas: contarTabla("notes", u.id),
      animos: contarTabla("moods", u.id),
      rutinas: contarTabla("routines", u.id),
      lecturas: contarTabla("readings", u.id)
    }
  });
});

ruta("POST", "/api/progress", async (ctx) => {
  const u = exigir(ctx);
  const kind = limpiarTexto(ctx.body?.kind, 40) || "evento";
  const detail = limpiarTexto(ctx.body?.detail, 200);
  const value = Number.isFinite(Number(ctx.body?.value)) ? Number(ctx.body.value) : 1;
  run(
    "INSERT INTO progress (user_id, kind, detail, value, created_at) VALUES (?, ?, ?, ?, ?)",
    u.id, kind, detail, value, ahora()
  );
  json(ctx.res, 201, { ok: true });
});

// ---------- METAS ----------
ruta("GET", "/api/tasks", async (ctx) => {
  const u = exigir(ctx);
  const tareas = all(
    "SELECT id, title, done, priority, due, created_at, done_at FROM tasks WHERE user_id = ? ORDER BY done ASC, id DESC",
    u.id
  );
  json(ctx.res, 200, { tareas });
});

ruta("POST", "/api/tasks", async (ctx) => {
  const u = exigir(ctx);
  const titulo = limpiarTexto(ctx.body?.title || ctx.body?.titulo, 160);
  if (!titulo) throw new HttpError(400, "La meta necesita un título.");
  const prioridad = ["alta", "media", "baja"].includes(ctx.body?.priority) ? ctx.body.priority : "media";
  const r = run(
    "INSERT INTO tasks (user_id, title, priority, due, created_at) VALUES (?, ?, ?, ?, ?)",
    u.id, titulo, prioridad, limpiarTexto(ctx.body?.due, 10) || null, ahora()
  );
  json(ctx.res, 201, { ok: true, id: r.id });
});

ruta("PATCH", "/api/tasks/:id", async (ctx) => {
  const u = exigir(ctx);
  const tarea = get("SELECT * FROM tasks WHERE id = ? AND user_id = ?", Number(ctx.params.id), u.id);
  if (!tarea) throw new HttpError(404, "Meta no encontrada.");
  const done = typeof ctx.body?.done === "boolean" ? (ctx.body.done ? 1 : 0) : tarea.done;
  const titulo = ctx.body?.title ? limpiarTexto(ctx.body.title, 160) : tarea.title;
  run(
    "UPDATE tasks SET title = ?, done = ?, done_at = ? WHERE id = ? AND user_id = ?",
    titulo, done, done ? ahora() : null, tarea.id, u.id
  );
  if (done && !tarea.done) {
    run(
      "INSERT INTO progress (user_id, kind, detail, value, created_at) VALUES (?, 'meta', ?, 1, ?)",
      u.id, titulo, ahora()
    );
  }
  json(ctx.res, 200, { ok: true });
});

ruta("DELETE", "/api/tasks/:id", async (ctx) => {
  const u = exigir(ctx);
  run("DELETE FROM tasks WHERE id = ? AND user_id = ?", Number(ctx.params.id), u.id);
  json(ctx.res, 200, { ok: true });
});

// ---------- CONOCIMIENTOS ----------
ruta("GET", "/api/notes", async (ctx) => {
  const u = exigir(ctx);
  const q = limpiarTexto(ctx.query.get("q"), 80);
  const filas = q
    ? all(
        "SELECT id, title, body, tags, created_at FROM notes WHERE user_id = ? AND (title LIKE ? OR body LIKE ?) ORDER BY id DESC LIMIT 100",
        u.id, `%${q}%`, `%${q}%`
      )
    : all("SELECT id, title, body, tags, created_at FROM notes WHERE user_id = ? ORDER BY id DESC LIMIT 100", u.id);
  json(ctx.res, 200, { notas: filas });
});

ruta("POST", "/api/notes", async (ctx) => {
  const u = exigir(ctx);
  const titulo = limpiarTexto(ctx.body?.title || ctx.body?.titulo, 120);
  const cuerpo = limpiarTexto(ctx.body?.body || ctx.body?.cuerpo, 8000);
  if (!titulo || !cuerpo) throw new HttpError(400, "La nota necesita título y contenido.");
  const tags = Array.isArray(ctx.body?.tags) ? ctx.body.tags.slice(0, 8).map((t) => limpiarTexto(t, 20)) : [];
  const r = run(
    "INSERT INTO notes (user_id, title, body, tags, created_at) VALUES (?, ?, ?, ?, ?)",
    u.id, titulo, cuerpo, JSON.stringify(tags), ahora()
  );
  json(ctx.res, 201, { ok: true, id: r.id });
});

ruta("DELETE", "/api/notes/:id", async (ctx) => {
  const u = exigir(ctx);
  run("DELETE FROM notes WHERE id = ? AND user_id = ?", Number(ctx.params.id), u.id);
  json(ctx.res, 200, { ok: true });
});

// ---------- RUTINAS ----------
ruta("GET", "/api/routines", async (ctx) => {
  const u = exigir(ctx);
  const filas = all(
    "SELECT id, level, title, items, streak, last_done, created_at FROM routines WHERE user_id = ? ORDER BY id DESC",
    u.id
  ).map((r) => ({ ...r, items: JSON.parse(r.items || "[]") }));
  json(ctx.res, 200, { rutinas: filas });
});

ruta("POST", "/api/routines", async (ctx) => {
  const u = exigir(ctx);
  const nivel = ["primaria", "secundaria", "universidad", "programador"].includes(ctx.body?.level)
    ? ctx.body.level
    : "universidad";
  const titulo = limpiarTexto(ctx.body?.title || ctx.body?.titulo, 120) || "Mi rutina";
  const items = Array.isArray(ctx.body?.items)
    ? ctx.body.items.slice(0, 20).map((i) => ({
        texto: limpiarTexto(i?.texto || i, 140),
        hecho: Boolean(i?.hecho)
      }))
    : [];
  if (!items.length) throw new HttpError(400, "La rutina necesita al menos un paso.");

  const r = run(
    "INSERT INTO routines (user_id, level, title, items, created_at) VALUES (?, ?, ?, ?, ?)",
    u.id, nivel, titulo, JSON.stringify(items), ahora()
  );
  json(ctx.res, 201, { ok: true, id: r.id });
});

ruta("PATCH", "/api/routines/:id", async (ctx) => {
  const u = exigir(ctx);
  const rutina = get("SELECT * FROM routines WHERE id = ? AND user_id = ?", Number(ctx.params.id), u.id);
  if (!rutina) throw new HttpError(404, "Rutina no encontrada.");
  const items = Array.isArray(ctx.body?.items)
    ? ctx.body.items.slice(0, 20).map((i) => ({ texto: limpiarTexto(i?.texto, 140), hecho: Boolean(i?.hecho) }))
    : JSON.parse(rutina.items || "[]");
  const completo = items.length > 0 && items.every((i) => i.hecho);
  const hoy = new Date().toISOString().slice(0, 10);
  let racha = rutina.streak || 0;
  let ultima = rutina.last_done;

  if (completo && ultima !== hoy) {
    const ayer = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    racha = ultima === ayer ? racha + 1 : 1;
    ultima = hoy;
    run(
      "INSERT INTO progress (user_id, kind, detail, value, created_at) VALUES (?, 'rutina', ?, 1, ?)",
      u.id, rutina.title, ahora()
    );
  }

  run(
    "UPDATE routines SET items = ?, streak = ?, last_done = ? WHERE id = ? AND user_id = ?",
    JSON.stringify(items), racha, ultima, rutina.id, u.id
  );
  json(ctx.res, 200, { ok: true, streak: racha, completo });
});

ruta("DELETE", "/api/routines/:id", async (ctx) => {
  const u = exigir(ctx);
  run("DELETE FROM routines WHERE id = ? AND user_id = ?", Number(ctx.params.id), u.id);
  json(ctx.res, 200, { ok: true });
});

// ---------- BIOMETRÍA ----------
ruta("GET", "/api/readings", async (ctx) => {
  const u = exigir(ctx);
  const filas = all(
    "SELECT id, kind, bpm, stress, sleep, energy, temp, note, created_at FROM readings WHERE user_id = ? ORDER BY id DESC LIMIT 60",
    u.id
  );
  json(ctx.res, 200, { lecturas: filas });
});

ruta("POST", "/api/readings", async (ctx) => {
  const u = exigir(ctx);
  const kind = ["camara", "manual", "sueno"].includes(ctx.body?.kind) ? ctx.body.kind : "manual";
  const num = (v, min, max) => {
    if (v === null || v === undefined || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : null;
  };
  const r = run(
    "INSERT INTO readings (user_id, kind, bpm, stress, sleep, energy, temp, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    u.id, kind,
    num(ctx.body?.bpm, 30, 220),
    num(ctx.body?.stress, 0, 100),
    num(ctx.body?.sleep, 0, 24),
    num(ctx.body?.energy, 0, 100),
    num(ctx.body?.temp, 30, 45),
    limpiarTexto(ctx.body?.note, 300),
    ahora()
  );
  json(ctx.res, 201, { ok: true, id: r.id });
});

// ---------- NOTIFICACIONES ----------
ruta("GET", "/api/notifications", async (ctx) => {
  const u = exigir(ctx);
  const filas = all(
    "SELECT id, kind, title, body, read, created_at FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 60",
    u.id
  );
  json(ctx.res, 200, {
    avisos: filas,
    sinLeer: filas.filter((f) => !f.read).length
  });
});

ruta("POST", "/api/notifications", async (ctx) => {
  const u = exigir(ctx);
  const titulo = limpiarTexto(ctx.body?.title, 120);
  if (!titulo) throw new HttpError(400, "El aviso necesita un título.");
  const tipo = ["info", "saludo", "bienestar", "riesgo", "logro"].includes(ctx.body?.kind) ? ctx.body.kind : "info";
  const r = run(
    "INSERT INTO notifications (user_id, kind, title, body, created_at) VALUES (?, ?, ?, ?, ?)",
    u.id, tipo, titulo, limpiarTexto(ctx.body?.body, 400), ahora()
  );
  json(ctx.res, 201, { ok: true, id: r.id });
});

ruta("POST", "/api/notifications/read", async (ctx) => {
  const u = exigir(ctx);
  if (ctx.body?.todas) {
    run("UPDATE notifications SET read = 1 WHERE user_id = ?", u.id);
  } else {
    run("UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?", Number(ctx.body?.id), u.id);
  }
  json(ctx.res, 200, { ok: true });
});

// ---------- CONECTORES ----------
const CONECTORES_META = [
  { id: "anthropic", nombre: "Claude / Claude Code", tipo: "IA", variable: "ANTHROPIC_API_KEY", nota: "También puede importar historial exportado de Claude Code." },
  { id: "openai", nombre: "ChatGPT", tipo: "IA", variable: "OPENAI_API_KEY", nota: "Conversaciones e historial vía API oficial." },
  { id: "github", nombre: "GitHub Copilot / Models", tipo: "IA", variable: "GITHUB_TOKEN", nota: "Inferencia con GitHub Models." },
  { id: "gemini", nombre: "Google Gemini", tipo: "IA", variable: "GEMINI_API_KEY", nota: "Compatible con la variable antigua AI_API_KEY." },
  { id: "elevenlabs", nombre: "ElevenLabs (voz)", tipo: "Voz", variable: "ELEVENLABS_API_KEY", nota: "Voz natural en español." },
  { id: "correo", nombre: "Correo", tipo: "Productividad", variable: "", nota: "Exporta .eml/.ics o usa mailto. IMAP requiere permiso aparte." },
  { id: "calendario", nombre: "Calendario", tipo: "Productividad", variable: "", nota: "Exporta e importa archivos .ics locales." },
  { id: "microsoft", nombre: "Microsoft 365", tipo: "Documentos", variable: "", nota: "Abre Word, Excel y PowerPoint desde el navegador." },
  { id: "canva", nombre: "Canva", tipo: "Diseño", variable: "", nota: "Abre el editor; la exportación PNG/PDF es local." },
  { id: "youtube", nombre: "YouTube Music", tipo: "Audio", variable: "", nota: "Búsqueda y apertura; no descarga audio." },
  { id: "whatsapp", nombre: "WhatsApp", tipo: "Mensajería", variable: "", nota: "Enlace wa.me; el envío lo confirmas tú." },
  { id: "tiktok", nombre: "TikTok", tipo: "Difusión", variable: "", nota: "Enlace de publicación; sin automatización." },
  { id: "dev", nombre: "Herramientas de desarrollo", tipo: "Dev", variable: "", nota: "Claude Code, VS Code, GitHub y terminal." }
];

ruta("GET", "/api/connectors", async (ctx) => {
  const u = exigir(ctx);
  const filas = all("SELECT provider, status, config, updated_at FROM connectors WHERE user_id = ?", u.id);
  const porId = new Map(filas.map((f) => [f.provider, f]));
  const claves = clavesIA();
  const conectores = CONECTORES_META.map((meta) => {
    const guardado = porId.get(meta.id);
    const configurado = meta.id === "elevenlabs"
      ? Boolean(env("ELEVENLABS_API_KEY"))
      : meta.id in claves
        ? claves[meta.id]
        : false;
    return {
      ...meta,
      estado: guardado?.status || (configurado ? "listo" : "pendiente"),
      configurado,
      config: guardado?.config ? safeJson(guardado.config) : {},
      actualizado: guardado?.updated_at || null,
      permiso: meta.tipo === "IA"
        ? "Clave de API en .env (nunca en el chat)."
        : meta.tipo === "Voz"
          ? "Clave de ElevenLabs en .env."
          : "Enlace manual: no se guardan tus contraseñas."
    };
  });
  json(ctx.res, 200, { conectores });
});

function safeJson(texto) {
  try { return JSON.parse(texto); } catch { return {}; }
}

ruta("PUT", "/api/connectors/:provider", async (ctx) => {
  const u = exigir(ctx);
  const provider = ctx.params.provider;
  if (!CONECTORES_META.some((c) => c.id === provider)) throw new HttpError(404, "Conector desconocido.");
  const estado = limpiarTexto(ctx.body?.estado || ctx.body?.status, 30) || "manual";
  const config = ctx.body?.config && typeof ctx.body.config === "object" ? ctx.body.config : {};
  run(
    `INSERT INTO connectors (user_id, provider, status, config, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, provider) DO UPDATE SET status = excluded.status, config = excluded.config, updated_at = excluded.updated_at`,
    u.id, provider, estado, JSON.stringify(config).slice(0, 4000), ahora()
  );
  auditar(u.id, "conector_actualizado", ctx.req, provider);
  json(ctx.res, 200, { ok: true });
});

ruta("POST", "/api/connectors/:provider/test", async (ctx) => {
  const u = exigir(ctx);
  const provider = ctx.params.provider;
  const claves = clavesIA();
  let ok = false;
  let mensaje = "";
  if (provider === "elevenlabs") {
    ok = Boolean(env("ELEVENLABS_API_KEY"));
    mensaje = ok ? "Clave de ElevenLabs detectada en .env." : "Falta ELEVENLABS_API_KEY en .env.";
  } else if (provider in claves) {
    ok = claves[provider];
    mensaje = ok ? `Clave de ${provider} detectada. El modelo se probará al conversar.` : `Falta la clave de ${provider} en .env.`;
  } else {
    ok = true;
    mensaje = "Conector manual: se abre en el navegador. No se guardan credenciales.";
  }
  auditar(u.id, "conector_prueba", ctx.req, provider);
  json(ctx.res, 200, { ok, mensaje, provider });
});

// ---------- ANTI-PLAGIO ----------
// ---------- P2: CONTROL DEL EQUIPO Y CONECTORES ----------
ruta("GET", "/api/apps", async (ctx) => {
  exigir(ctx);
  json(ctx.res, 200, { ok: true, apps: aplicacionesDisponibles() });
});

ruta("POST", "/api/apps/open", async (ctx) => {
  const u = exigir(ctx);
  if (!origenPermitido(ctx.req)) throw new HttpError(403, "Origen no permitido.");
  const id = String(ctx.body?.id || "");
  try {
    const datos = abrirAplicacion(id);
    auditar(u.id, "app_abierta", ctx.req, { app: id });
    json(ctx.res, 200, { ok: true, ...datos });
  } catch (error) {
    json(ctx.res, 400, { ok: false, error: error.message });
  }
});

ruta("GET", "/api/connectors/status", async (ctx) => {
  exigir(ctx);
  json(ctx.res, 200, { ok: true, ...estadoConectores() });
});

ruta("POST", "/api/connectors/telegram", async (ctx) => {
  const u = exigir(ctx);
  if (!origenPermitido(ctx.req)) throw new HttpError(403, "Origen no permitido.");
  try {
    const datos = await enviarTelegram(ctx.body?.texto || "", ctx.body?.chat || "");
    auditar(u.id, "telegram_enviado", ctx.req);
    json(ctx.res, 200, datos);
  } catch (error) {
    json(ctx.res, 502, { ok: false, error: error.message });
  }
});

ruta("POST", "/api/connectors/gmail", async (ctx) => {
  const u = exigir(ctx);
  if (!origenPermitido(ctx.req)) throw new HttpError(403, "Origen no permitido.");
  try {
    const datos = await enviarGmail(ctx.body || {});
    auditar(u.id, "gmail_enviado", ctx.req);
    json(ctx.res, 200, datos);
  } catch (error) {
    json(ctx.res, 502, { ok: false, error: error.message });
  }
});

ruta("POST", "/api/connectors/calendar", async (ctx) => {
  const u = exigir(ctx);
  if (!origenPermitido(ctx.req)) throw new HttpError(403, "Origen no permitido.");
  try {
    const datos = await crearEvento(ctx.body || {});
    auditar(u.id, "calendario_evento", ctx.req);
    json(ctx.res, 200, datos);
  } catch (error) {
    json(ctx.res, 502, { ok: false, error: error.message });
  }
});

ruta("POST", "/api/documents", async (ctx) => {
  const u = exigir(ctx);
  if (!origenPermitido(ctx.req)) throw new HttpError(403, "Origen no permitido.");
  try {
    const doc = generarDocumento(ctx.body || {});
    auditar(u.id, "documento_creado", ctx.req, { tipo: ctx.body?.tipo });
    json(ctx.res, 200, {
      ok: true, nombre: doc.nombre, mime: doc.mime,
      base64: doc.datos.toString("base64"), bytes: doc.datos.length
    });
  } catch (error) {
    json(ctx.res, 400, { ok: false, error: error.message });
  }
});

ruta("POST", "/api/plagiarism", async (ctx) => {
  const u = exigir(ctx);
  const texto = limpiarTexto(ctx.body?.texto || ctx.body?.text, 20_000);
  if (texto.length < 40) throw new HttpError(400, "El texto es muy corto (mínimo 40 caracteres).");
  const fuentes = Array.isArray(ctx.body?.fuentes) ? ctx.body.fuentes.slice(0, 5) : [];
  const resultado = analizarPlagio(texto, fuentes);
  if (!resultado.ok) throw new HttpError(400, resultado.error);

  run(
    "INSERT INTO reports (user_id, kind, score, detail, created_at) VALUES (?, 'plagio', ?, ?, ?)",
    u.id, resultado.score, JSON.stringify({ fuentes: resultado.fuentes, fragmentos: resultado.fragmentos }).slice(0, 8000), ahora()
  );
  json(ctx.res, 200, resultado);
});

ruta("GET", "/api/plagiarism", async (ctx) => {
  const u = exigir(ctx);
  const filas = all(
    "SELECT id, score, detail, created_at FROM reports WHERE user_id = ? AND kind = 'plagio' ORDER BY id DESC LIMIT 20",
    u.id
  );
  json(ctx.res, 200, { informes: filas });
});

// ---------- REPORTES Y EXPORTACIÓN ----------
ruta("GET", "/api/reports/export", async (ctx) => {
  const u = exigir(ctx);
  const formato = (ctx.query.get("formato") || "json").toLowerCase();
  const tipo = ctx.query.get("tipo") || "todo";
  auditar(u.id, "exportacion", ctx.req, `${formato}:${tipo}`);

  const datos = {
    usuario: usuarioPublico(u),
    generado: ahora(),
    animos: all("SELECT score, energy, tags, note, created_at FROM moods WHERE user_id = ? ORDER BY id", u.id),
    metas: all("SELECT title, done, priority, due, created_at FROM tasks WHERE user_id = ? ORDER BY id", u.id),
    notas: all("SELECT title, body, tags, created_at FROM notes WHERE user_id = ? ORDER BY id", u.id),
    rutinas: all("SELECT level, title, items, streak, last_done FROM routines WHERE user_id = ? ORDER BY id", u.id),
    lecturas: all("SELECT kind, bpm, stress, sleep, energy, temp, created_at FROM readings WHERE user_id = ? ORDER BY id", u.id),
    plagio: all("SELECT score, detail, created_at FROM reports WHERE user_id = ? ORDER BY id", u.id)
  };

  if (formato === "csv") {
    const nombreTipo = tipo === "metas" ? "metas" : "animo";
    const filas = nombreTipo === "metas" ? datos.metas : datos.animos;
    const columnas = Object.keys(filas[0] || { vacio: "" });
    // aCSV neutraliza fórmulas (=, +, -, @) en textos del usuario.
    const csv = aCSV({ filas: [columnas, ...filas.map((f) => columnas.map((c) => f[c]))] });
    ctx.res.writeHead(200, {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="selah-${nombreTipo}-${new Date().toISOString().slice(0, 10)}.csv"`
    });
    ctx.res.end("\uFEFF" + csv);
    return;
  }

  ctx.res.writeHead(200, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Disposition": `attachment; filename="selah-respaldo-${new Date().toISOString().slice(0, 10)}.json"`
  });
  ctx.res.end(JSON.stringify(datos, null, 2));
});

function construirRespaldo(u) {
  const tablas = ["users", "messages", "moods", "tasks", "notes", "routines", "readings", "notifications", "progress", "reports", "connectors", "memory", "schedules", "flashcards", "biblioteca", "directorio"];
  const respaldo = { generado: ahora(), version: VERSION, tablas: {} };
  for (const tabla of tablas) {
    const columnas = all(`PRAGMA table_info(${tabla})`).map((c) => c.name);
    if (tabla === "users") {
      respaldo.tablas[tabla] = all("SELECT id, name, role, created_at, last_seen FROM users");
    } else {
      const tieneUser = columnas.includes("user_id");
      // Los recuerdos eliminados (borrado lógico) no salen en respaldos nuevos.
      const filtro = tabla === "memory" ? " AND status != 'DELETED'" : "";
      respaldo.tablas[tabla] = tieneUser
        ? all(`SELECT * FROM ${tabla} WHERE user_id = ?${filtro}`, u.id)
        : all(`SELECT * FROM ${tabla}`);
    }
  }
  return respaldo;
}

ruta("GET", "/api/admin/backup", async (ctx) => {
  const u = esAdmin(ctx);
  const respaldo = construirRespaldo(u);
  auditar(u.id, "respaldo", ctx.req);
  ctx.res.writeHead(200, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Disposition": `attachment; filename="selah-backup-${new Date().toISOString().slice(0, 10)}.json"`
  });
  ctx.res.end(JSON.stringify(respaldo, null, 2));
});

ruta("POST", "/api/admin/backup", async (ctx) => {
  const u = esAdmin(ctx);
  const respaldo = construirRespaldo(u);
  let contenido;
  try {
    contenido = cifrarRespaldo(respaldo, ctx.body?.passphrase);
  } catch (error) {
    throw new HttpError(400, error.message);
  }
  auditar(u.id, "respaldo_cifrado", ctx.req);
  json(ctx.res, 200, {
    ok: true,
    nombre: `selah-cifrado-${new Date().toISOString().slice(0, 10)}.json`,
    contenido
  });
});

ruta("POST", "/api/admin/restore", async (ctx) => {
  const u = esAdmin(ctx);
  let datos;
  try {
    datos = descifrarRespaldo(ctx.body?.contenido, ctx.body?.passphrase);
    validarRespaldo(datos);
  } catch (error) {
    throw new HttpError(400, error.message);
  }
  let resumen;
  try {
    resumen = restaurarDatos(u.id, datos);
  } catch (error) {
    if (error instanceof RespaldoInvalido) throw new HttpError(400, error.message, "RESPALDO_INVALIDO");
    // Restricción de SQLite en un INSERT: la transacción ya se revirtió, la base queda como estaba.
    if (/constraint/i.test(error?.message || "")) throw new HttpError(422, "El respaldo contiene datos incompatibles con esta versión; no se modificó nada.", "RESPALDO_INCOMPATIBLE");
    throw error;
  }
  auditar(u.id, "respaldo_restaurado", ctx.req, Object.keys(resumen).join(","));
  const { memory_omitidos: omitidos = 0, ...restauradas } = resumen;
  json(ctx.res, 200, {
    ok: true, resumen: restauradas, filas: Object.values(restauradas).reduce((s, n) => s + n, 0), recuerdosOmitidos: omitidos,
    aviso: omitidos ? `${omitidos} recuerdo(s) eliminados no se restauraron.` : undefined
  });
});

// ---------- ADMINISTRACIÓN ----------
ruta("GET", "/api/admin/users", async (ctx) => {
  esAdmin(ctx);
  const usuarios = all(
    `SELECT u.id, u.name, u.role, u.created_at, u.last_seen, (u.pin_hash IS NOT NULL) AS tiene_pin,
            (SELECT COUNT(*) FROM messages m WHERE m.user_id = u.id) AS mensajes,
            (SELECT COUNT(*) FROM moods mo WHERE mo.user_id = u.id) AS animos
       FROM users u ORDER BY u.id`
  );
  json(ctx.res, 200, { usuarios });
});

ruta("POST", "/api/admin/users", async (ctx) => {
  const admin = esAdmin(ctx);
  const validacion = validarNombre(ctx.body?.nombre);
  if (!validacion.ok) throw new HttpError(400, validacion.error, "NOMBRE_INVALIDO");
  const pin = String(ctx.body?.pin || "");
  if (!PIN_NUEVO.test(pin)) throw new HttpError(400, "El PIN debe tener entre 6 y 8 números.", "PIN_REQUERIDO");
  const rol = ["admin", "usuario", "invitado"].includes(ctx.body?.role) ? ctx.body.role : "usuario";
  const clave = normalizarClave(validacion.valor);
  if (get("SELECT 1 AS x FROM users WHERE name_key = ?", clave)) throw new HttpError(409, "Ya existe una cuenta con ese nombre.");
  const r = run(
    "INSERT INTO users (name, name_key, role, pin_hash, created_at) VALUES (?, ?, ?, ?, ?)",
    validacion.valor, clave, rol, hashPin(pin), ahora()
  );
  auditar(admin.id, "usuario_creado", ctx.req, `${r.id}:${rol}`);
  json(ctx.res, 201, { ok: true, id: r.id });
});

ruta("PUT", "/api/admin/users/:id/pin", async (ctx) => {
  const admin = esAdmin(ctx);
  const id = Number(ctx.params.id);
  const pin = String(ctx.body?.pin || "");
  if (!PIN_NUEVO.test(pin)) throw new HttpError(400, "El PIN debe tener entre 6 y 8 números.", "PIN_REQUERIDO");
  if (!get("SELECT 1 AS x FROM users WHERE id = ?", id)) throw new HttpError(404, "Usuario no encontrado.");
  run("UPDATE users SET pin_hash = ? WHERE id = ?", hashPin(pin), id);
  // Restablecer el PIN cierra las sesiones abiertas de esa cuenta (salvo las del propio admin).
  if (id !== admin.id) run("DELETE FROM sessions WHERE user_id = ?", id);
  revisarSSE();
  auditar(admin.id, "pin_restablecido", ctx.req, String(id));
  json(ctx.res, 200, { ok: true });
});

ruta("PATCH", "/api/admin/users/:id", async (ctx) => {
  const admin = esAdmin(ctx);
  const id = Number(ctx.params.id);
  if (id === admin.id) throw new HttpError(400, "No puedes quitarte el rol a ti mismo.");
  const rol = ["admin", "usuario", "invitado"].includes(ctx.body?.role) ? ctx.body.role : "usuario";
  run("UPDATE users SET role = ? WHERE id = ?", rol, id);
  auditar(admin.id, "rol_cambiado", ctx.req, `${id}:${rol}`);
  json(ctx.res, 200, { ok: true });
});

ruta("GET", "/api/admin/audit", async (ctx) => {
  esAdmin(ctx);
  const filas = all(
    `SELECT a.id, a.action, a.ip, a.meta, a.created_at, u.name
       FROM audit a LEFT JOIN users u ON u.id = a.user_id
      ORDER BY a.id DESC LIMIT 120`
  );
  json(ctx.res, 200, { registros: filas });
});

ruta("GET", "/api/admin/schema", async (ctx) => {
  esAdmin(ctx);
  const tablas = all("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
  const detalle = tablas.map((t) => {
    const columnas = all(`PRAGMA table_info(${t.name})`).map((c) => ({
      nombre: c.name,
      tipo: c.type,
      pk: Boolean(c.pk),
      obligatorio: Boolean(c.notnull)
    }));
    let filas = 0;
    try { filas = get(`SELECT COUNT(*) AS c FROM ${t.name}`)?.c || 0; } catch {}
    return { tabla: t.name, columnas, filas };
  });
  json(ctx.res, 200, {
    motor: "SQLite (node:sqlite)",
    archivo: "selah.db",
    relaciones: [
      "users 1─N sessions", "users 1─N messages", "users 1─N moods",
      "users 1─N tasks", "users 1─N notes", "users 1─N routines",
      "users 1─N readings", "users 1─N notifications", "users 1─N progress",
      "users 1─N reports", "users 1─N connectors", "users 1─N prefs",
      "users 1─N memory", "users 1─N schedules", "users 1─N flashcards",
      "users 1─N biblioteca", "directorio (global, administrado por el admin)", "users 1─N audit"
    ],
    tablas: detalle
  });
});

// ---------- MODO DESARROLLADOR ----------
ruta("POST", "/api/dev/login", async (ctx) => {
  if (!envBool("SELAH_DEV", false)) throw new HttpError(404, "No disponible.");
  // Un túnel (iniciar-remoto.cmd) llega desde loopback: se exige además Host local y ninguna cabecera de proxy.
  const hostPedido = String(ctx.req.headers.host || "").replace(/:\d+$/, "").replace(/^\[|\]$/g, "");
  const viaProxy = ["x-forwarded-for", "x-forwarded-host", "forwarded", "cf-connecting-ip"].some((h) => ctx.req.headers[h]);
  if (!["127.0.0.1", "localhost", "::1"].includes(hostPedido) || viaProxy) throw new HttpError(404, "No disponible.");
  const validacion = validarNombre(ctx.body?.nombre || "Ana Torres");
  if (!validacion.ok) throw new HttpError(400, validacion.error);
  const clave = normalizarClave(validacion.valor);
  const pinDev = env("SELAH_DEV_PIN", "1234");
  let u = get("SELECT * FROM users WHERE name_key = ?", clave);
  // Incluso en modo desarrollo, una cuenta existente exige su PIN (antes bastaba el nombre).
  if (u && !verificarPin(String(ctx.body?.pin || pinDev), u.pin_hash)) throw new HttpError(403, "PIN incorrecto.", "PIN_INCORRECTO");
  if (!u) {
    const r = run(
      "INSERT INTO users (name, name_key, role, pin_hash, created_at, last_seen) VALUES (?, ?, 'admin', ?, ?, ?)",
      validacion.valor, clave, hashPin(pinDev), ahora(), ahora()
    );
    u = get("SELECT * FROM users WHERE id = ?", r.id);
  }
  const token = nuevoToken();
  run(
    "INSERT INTO sessions (token_hash, user_id, created_at, expires_at, ultima_actividad) VALUES (?, ?, ?, ?, ?)",
    hashToken(token), u.id, ahora(), new Date(Date.now() + 86400000).toISOString(), ahora()
  );
  ctx.res.setHeader("Set-Cookie", `selah_sid=${token}; ${atributosCookie(ctx.req, 86400)}`);
  json(ctx.res, 200, { ok: true, usuario: usuarioPublico(u) });
});

// ==========================================================
// ESTÁTICOS
// ==========================================================
const MIMES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".mp3": "audio/mpeg",
  ".webmanifest": "application/manifest+json",
  ".txt": "text/plain; charset=utf-8"
};

const CABECERAS_SEGURIDAD = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(self), microphone=(self), geolocation=(self), payment=()",
  "Cross-Origin-Opener-Policy": "same-origin",
  "X-Permitted-Cross-Domain-Policies": "none",
  "Content-Security-Policy": [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    "connect-src 'self'",
    "object-src 'none'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'"
  ].join("; ")
};

function servirEstatico(req, res, pathname) {
  let relativo = "index.html";
  if (pathname !== "/") {
    try {
      relativo = decodeURIComponent(pathname.replace(/^\/+/, ""));
    } catch {
      res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Ruta inválida");
      return;
    }
  }
  // Bloqueo explícito de segmentos de traversal y codificación maliciosa.
  if (relativo.includes("\0") || /(^|[\\/])\.\.([\\/]|$)/.test(relativo)) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Acceso denegado");
    return;
  }
  const destino = path.resolve(PUBLICO, relativo);

  if (!destino.startsWith(PUBLICO + path.sep) && destino !== PUBLICO) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Acceso denegado");
    return;
  }

  fs.stat(destino, (error, info) => {
    if (error || !info.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("No encontrado");
      return;
    }
    const ext = path.extname(destino).toLowerCase();
    const tipo = MIMES[ext] || "application/octet-stream";
    // JS y CSS siempre se revalidan: así una actualización de SELAH se ve al instante.
    const cacheable = [".svg", ".png", ".jpg", ".jpeg", ".webp", ".ico", ".woff2"].includes(ext);
    const etiqueta = `W/"${info.size.toString(36)}-${Math.floor(info.mtimeMs).toString(36)}"`;
    const cabeceras = {
      "Cache-Control": cacheable ? "public, max-age=86400" : "no-cache, must-revalidate",
      ETag: etiqueta,
      "Last-Modified": info.mtime.toUTCString()
    };
    // Revalidación barata: el navegador ya tiene esta versión.
    if (req.headers["if-none-match"] === etiqueta) {
      res.writeHead(304, cabeceras);
      return res.end();
    }
    res.writeHead(200, { ...cabeceras, "Content-Type": tipo, "Content-Length": info.size });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(destino).pipe(res);
  });
}

// ==========================================================
// SERVIDOR
// ==========================================================
export default async function manejar(req, res) {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = url.pathname;
  const ip = ipDe(req);

  for (const [clave, valor] of Object.entries(CABECERAS_SEGURIDAD)) res.setHeader(clave, valor);

  // Por destino real: fuera de /api/ solo hay GET/HEAD a archivos de public/ (lo demás → 405). Escrituras, rutas
  // /api/ desconocidas y teselas siguen en el límite general.
  const limitador = !pathname.startsWith("/api/") && (req.method === "GET" || req.method === "HEAD") ? limiteEstatico : limiteGeneral;
  if (!limitador.permitir(ip)) {
    res.setHeader("Retry-After", String(limitador.espera(ip)));
    return json(res, 429, { ok: false, codigo: "LIMITE", error: "Demasiadas peticiones. Espera un momento." });
  }

  // Teselas del mapa (patrón con extensión .png)
  const tesela = pathname.match(/^\/api\/tiles\/(\d+)\/(\d+)\/(\d+)\.png$/);
  if (tesela && req.method === "GET") {
    // Modo solo local: el servidor no pide teselas a OpenStreetMap por esa cuenta (revelaría la zona consultada).
    const sesion = sesionDe(req);
    if (sesion && !sesion.inactiva && soloLocalDe(sesion.id)) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Mapa remoto desactivado en modo solo local.");
    }
    try {
      const buffer = await obtenerTesela(tesela[1], tesela[2], tesela[3]);
      res.writeHead(200, {
        "Content-Type": "image/png",
        "Content-Length": buffer.length,
        "Cache-Control": "public, max-age=86400",
        "X-Mapa": "OpenStreetMap"
      });
      return res.end(buffer);
    } catch (error) {
      // 403 = bloqueado por configuración de privacidad; 502 = sin conexión o fallo de OpenStreetMap.
      res.writeHead(error.codigo === "TILES_OFF" ? 403 : 502, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end(`Mapa no disponible: ${error.message}`);
    }
  }

  if (!pathname.startsWith("/api/")) {
    if (req.method !== "GET" && req.method !== "HEAD") {
      // Un formulario enviado con POST a una página estática llegaba aquí como 405.
      // Lo convertimos en una respuesta clara para que el ingreso nunca muestre ese error.
      return json(res, 405, {
        ok: false,
        codigo: "METODO_NO_PERMITIDO",
        error: "Esta página ya no usa el formulario clásico. Apaga SELAH (Ctrl+C) y vuelve a abrir iniciar.cmd, luego recarga con Ctrl+F5."
      });
    }
    return servirEstatico(req, res, pathname);
  }

  // Emparejar ruta
  const pedazos = pathname.split("/").filter(Boolean);
  let encontrada = null;
  for (const r of RUTAS) {
    if (r.metodo !== req.method || r.partes.length !== pedazos.length) continue;
    const params = {};
    let ok = true;
    for (let i = 0; i < r.partes.length; i++) {
      const p = r.partes[i];
      if (p.startsWith(":")) params[p.slice(1)] = decodeURIComponent(pedazos[i]);
      else if (p !== pedazos[i]) { ok = false; break; }
    }
    if (ok) { encontrada = { r, params }; break; }
  }

  if (!encontrada) return json(res, 404, { ok: false, error: "Ruta no encontrada." });

  const ctx = {
    req, res, params: encontrada.params, query: url.searchParams,
    body: {}, usuario: null, ip
  };

  try {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
      if (!origenPermitido(req)) throw new HttpError(403, "Origen no permitido.");
      const tipo = String(req.headers["content-type"] || "").toLowerCase();
      const tieneCuerpo = Number(req.headers["content-length"] || 0) > 0 || req.headers["transfer-encoding"];
      if (tieneCuerpo && tipo && !tipo.includes("application/json")) {
        throw new HttpError(415, "Content-Type no soportado. Usa application/json.");
      }
      ctx.body = await leerCuerpo(req, pathname === "/api/vision" ? 6_000_000 : 1_000_000);
    }
    const sesion = sesionDe(req);
    ctx.sesionInactiva = Boolean(sesion?.inactiva);
    ctx.usuario = ctx.sesionInactiva ? null : sesion;
    if (ctx.usuario) {
      const tokenSesion = leerCookies(req).selah_sid;
      run("UPDATE sessions SET ultima_actividad = ? WHERE token_hash = ?", ahora(), hashToken(tokenSesion));
    }
    if (ctx.usuario && !autorizar(ctx.usuario.role, req.method, pathname)) {
      throw new HttpError(403, "Tu rol no permite esta acción.", ctx.usuario.role === "invitado" ? "SOLO_LECTURA" : "SIN_PERMISO");
    }
    await encontrada.r.handler(ctx);
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500;
    registrarError(req.method, pathname, status, error);
    if (status >= 500) console.error(`[${req.method} ${pathname}]`, error);
    if (!res.headersSent) {
      json(res, status, {
        ok: false,
        codigo: error.codigo || "",
        error: status >= 500 ? "Error interno del servidor." : error.message,
        detalle: status >= 500 && envBool("SELAH_DEV", false) ? error.message : undefined
      });
    } else {
      res.end();
    }
  }
}

if (ES_PRINCIPAL || process.env.VERCEL === "1") {
const servidor = http.createServer(manejar);
servidor.requestTimeout = 120_000;
servidor.headersTimeout = 20_000;

servidor.on("error", (error) => {
  if (error.code !== "EADDRINUSE") throw error;
  console.error(`  [SELAH] El puerto ${puerto} ya está en uso por otro proceso; no se inicia una segunda instancia.`);
  process.exit(3);
});

servidor.listen(puerto, host, () => {
  const claves = clavesIA();
  const activas = Object.entries(claves).filter(([, v]) => v).map(([k]) => k);
  iniciarProgramador();
  try {
    fs.mkdirSync(path.dirname(rutaTokenBandeja), { recursive: true });
    fs.writeFileSync(rutaTokenBandeja, tokenBandeja);
  } catch (error) { console.error("[bandeja] token:", error.message); }
  const telegramActivo = iniciarTelegram();
  console.log("");
  console.log("  ╔══════════════════════════════════════════════╗");
  console.log("  ║            S E L A H   ·   v3.1              ║");
  console.log("  ╚══════════════════════════════════════════════╝");
  console.log(`  ▸ Local:    http://${host === "0.0.0.0" ? "localhost" : host}:${puerto}`);
  console.log(`  ▸ Base:     ${rutaBaseDatos()}`);
  console.log(`  ▸ IA:       ${activas.length ? activas.join(", ") : "núcleo local (sin claves)"}`);
  console.log(`  ▸ Voz:      ${env("ELEVENLABS_API_KEY") ? "ElevenLabs configurado" : "voz del navegador (agrega la clave en .env)"}`);
  console.log(`  ▸ Remoto:   ${telegramActivo ? "Telegram escuchando" : "Telegram sin configurar"}`);
  console.log("  ▸ Detén con Ctrl + C");
  console.log("");
});

// Evita que una promesa rechazada no capturada tumbe el servidor.
process.on("unhandledRejection", (motivo) => {
  console.error("[unhandledRejection]", motivo);
});
// Tras una excepción no capturada el estado es indefinido (p. ej. EADDRINUSE dejaba un proceso sin servidor):
// se registra y se sale con código 1 para que supervisor.mjs reinicie un proceso limpio.
process.on("uncaughtException", (error) => {
  console.error("[uncaughtException]", error);
  process.exit(1);
});

let cerrando = false;
function cerrar() {
  if (cerrando) return;
  cerrando = true;
  console.log("\n  Cerrando SELAH…");
  detenerTelegram();
  servidor.close(() => process.exit(0));
  servidor.closeAllConnections(); // las conexiones SSE impedirían que close() termine
  setTimeout(() => process.exit(0), 2500).unref();
}
for (const senal of ["SIGINT", "SIGTERM"]) process.on(senal, cerrar);
// Lanzado por supervisor.mjs con canal IPC: si el supervisor muere o pide apagar, no queda un servidor huérfano.
// (En Windows kill("SIGTERM") termina el proceso sin pasar por los manejadores de señal.)
if (process.send) {
  process.on("disconnect", cerrar);
  process.on("message", (m) => { if (m === "apagar") cerrar(); });
}
}
