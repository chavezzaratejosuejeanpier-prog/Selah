// Registro ejecutable del Intelligence Core.
// Reutiliza funciones existentes; no implementa ninguna llamada nueva al sistema.
import { obtenerClima, obtenerSismos, obtenerTsunami, obtenerKev, obtenerNoticias,
  buscarInteligente, describirImagen, clavesIA, estadoVoz,
  modelosSugeridos, proveedorPreferido } from "../providers.mjs";
import { buscarUniversal } from "../universal.mjs";
import { analizarPlagio } from "../plagio.mjs";
import { generarDocumento, aplicacionesDisponibles, abrirAplicacion,
  estadoConectores } from "../automation.mjs";
import { diagnosticarProveedores } from "../estado-proveedores.mjs";
import { all, get, ahora } from "../db.mjs";
import { formatearMemoria } from "../memory.mjs";
import { listarFuentes } from "../fuentes.mjs";
import { env } from "../env.mjs";

const cadena = (max = 200) => ({ type: "string", maxLength: max });
const numero = (min, max) => ({ type: "number", minimum: min, maximum: max });
const entero = (min, max) => ({ type: "integer", minimum: min, maximum: max });
const objeto = (properties = {}, required = []) => ({ type: "object", properties, required });

function definir(datos) {
  return {
    categoria: "general", roles: ["admin", "usuario"], riesgo: "READ_ONLY",
    aprobacion: false, dependencia: "local", timeoutMs: 15_000, offline: false,
    cancelable: false, efectos: [], disponible: true,
    ...datos
  };
}

function listarTabla(tabla, columnas, limite = 20) {
  return async ({ userId, deps, parametros }) => {
    const n = Math.max(1, Math.min(50, Number(parametros.limite) || limite));
    const filas = deps.all(`SELECT ${columnas} FROM ${tabla} WHERE user_id = ? ORDER BY id DESC LIMIT ?`, userId, n);
    return { ok: true, fuente: "SQLite local", filas, total: filas.length };
  };
}

export function crearRegistro(sistema = {}) {
  const claves = sistema.clavesIA || clavesIA;
  const tieneGemini = Boolean(claves().gemini);
  const regional = () => ({ lat: Number(env("DEFAULT_LAT", -5.1945)), lon: Number(env("DEFAULT_LON", -80.6328)) });
  const base = {
    all: sistema.all || all, get: sistema.get || get, ahora: sistema.ahora || ahora,
    obtenerClima: sistema.obtenerClima || obtenerClima,
    obtenerSismos: sistema.obtenerSismos || obtenerSismos,
    obtenerTsunami: sistema.obtenerTsunami || obtenerTsunami,
    obtenerKev: sistema.obtenerKev || obtenerKev,
    obtenerNoticias: sistema.obtenerNoticias || obtenerNoticias,
    buscarInteligente: sistema.buscarInteligente || buscarInteligente,
    buscarUniversal: sistema.buscarUniversal || buscarUniversal,
    describirImagen: sistema.describirImagen || describirImagen,
    analizarPlagio: sistema.analizarPlagio || analizarPlagio,
    generarDocumento: sistema.generarDocumento || generarDocumento,
    aplicacionesDisponibles: sistema.aplicacionesDisponibles || aplicacionesDisponibles,
    abrirAplicacion: sistema.abrirAplicacion || abrirAplicacion,
    estadoConectores: sistema.estadoConectores || estadoConectores,
    diagnosticarProveedores: sistema.diagnosticarProveedores || diagnosticarProveedores,
    listarFuentes: sistema.listarFuentes || listarFuentes,
    estadoVoz: sistema.estadoVoz || estadoVoz,
    proveedorPreferido: sistema.proveedorPreferido || proveedorPreferido,
    modelosSugeridos: sistema.modelosSugeridos || modelosSugeridos,
    clavesIA: claves, regional: sistema.regional || regional,
    memoryStore: sistema.memoryStore || null,
    memoryRetrieval: sistema.memoryRetrieval || null,
    visionEngine: sistema.visionEngine || null,
    systemEngine: sistema.systemEngine || null,
    productivity: sistema.productivity || null,
    crisis: sistema.crisis || null,
    academic: sistema.academic || null,
    wellness: sistema.wellness || null,
    companion: sistema.companion || null,
    connectors: sistema.connectors || null
  };
  const analizarConVision = async (ctx, parametros, modo) => {
    const imagen = parametros.imagen;
    const pregunta = parametros.pregunta || "";
    if (ctx.deps.visionEngine) {
      const r = await ctx.deps.visionEngine.procesar({
        body: { imagen, pregunta, modo }, userId: ctx.userId, rol: ctx.rol, senal: ctx.senal
      });
      return { ok: Boolean(r.ok), texto: r.texto || r.motivo || "", estado: r.estado, proveedor: r.proveedor || "gemini" };
    }
    const r = await ctx.deps.describirImagen({ imagen, pregunta });
    return { ok: Boolean(r.ok), texto: r.texto || "", estado: "VERIFICADO", proveedor: "gemini" };
  };
  const usoTablas = (deps) => ({
    all: deps.all, get: deps.get, ahora: deps.ahora,
    detectarIntento: () => null,
    obtenerNoticias: deps.obtenerNoticias,
    buscarInteligente: deps.buscarInteligente
  });

  const definiciones = [
    definir({ nombre: "get_weather", descripcion: "Clima actual y pronóstico por ubicación.", categoria: "informacion",
      parametros: objeto({ lat: numero(-90, 90), lon: numero(-180, 180) }),
      resultado: objeto({ fuente: cadena(), actual: objeto() }, ["fuente"]), dependencia: "Open-Meteo", timeoutMs: 15_000,
      ejecutar: async ({ deps, parametros }) => {
        const datos = await deps.obtenerClima(parametros.lat ?? deps.regional().lat, parametros.lon ?? deps.regional().lon);
        return { ok: true, fuente: datos.fuente, actualizado: datos.actualizado, actual: datos.actual, porDia: datos.porDia };
      },
      verificar: (r) => Boolean(r?.ok && r?.fuente && r?.actual) }),
    definir({ nombre: "get_earthquakes", descripcion: "Sismos recientes de USGS.", categoria: "informacion",
      parametros: objeto({ min: { type: "string", enum: ["2.5", "4.5", "todos"] } }),
      resultado: objeto({ fuente: cadena(), sismos: { type: "array" } }), dependencia: "USGS",
      ejecutar: async ({ deps, parametros }) => {
        const datos = await deps.obtenerSismos(parametros.min || "4.5");
        return { ok: true, fuente: datos.fuente, actualizado: datos.actualizado, sismos: (datos.sismos || []).slice(0, 20) };
      },
      verificar: (r) => Boolean(r?.ok && Array.isArray(r?.sismos)) }),
    definir({ nombre: "get_tsunami_alerts", descripcion: "Alertas y boletines de tsunami.", categoria: "informacion",
      parametros: objeto(), resultado: objeto({ fuente: cadena(), eventos: { type: "array" } }), dependencia: "NOAA / NWS / PTWC",
      ejecutar: async ({ deps }) => {
        const datos = await deps.obtenerTsunami();
        return { ok: true, fuente: datos.fuente, alertaActiva: datos.alertaActiva, resumen: datos.resumen, eventos: (datos.eventos || []).slice(0, 10) };
      },
      verificar: (r) => Boolean(r?.ok && typeof r?.alertaActiva !== "undefined") }),
    definir({ nombre: "get_news", descripcion: "Titulares recientes de Google News.", categoria: "informacion",
      parametros: objeto({ tema: cadena(120), limite: entero(1, 20) }), resultado: objeto({ items: { type: "array" } }), dependencia: "Google News RSS",
      ejecutar: async ({ deps, parametros }) => {
        const datos = await deps.obtenerNoticias({ tema: parametros.tema || "", limite: parametros.limite || 8 });
        return { ok: datos.ok !== false, fuente: datos.fuente, items: datos.items || [] };
      },
      verificar: (r) => Boolean(r?.ok && Array.isArray(r?.items) && r?.fuente) }),
    definir({ nombre: "search_information", descripcion: "Resumen público desde Wikipedia o noticias.", categoria: "informacion",
      parametros: objeto({ q: cadena(120) }, ["q"]), resultado: objeto({ texto: cadena(900) }), dependencia: "Wikipedia / Google News",
      ejecutar: async ({ deps, parametros }) => deps.buscarInteligente(parametros.q),
      verificar: (r) => Boolean(r?.ok && r?.texto) }),
    definir({ nombre: "search_offline_library", descripcion: "Busca resúmenes guardados sin internet.", categoria: "informacion", offline: true,
      parametros: objeto({ q: cadena(120) }, ["q"]),
      ejecutar: async ({ userId, deps, parametros }) => {
        const like = `%${String(parametros.q).slice(0, 120)}%`;
        const filas = deps.all("SELECT titulo, texto, fuente, actualizado FROM biblioteca WHERE user_id = ? AND (titulo LIKE ? OR texto LIKE ?) ORDER BY id DESC LIMIT 10", userId, like, like);
        return { ok: true, fuente: "Biblioteca offline", filas };
      },
      verificar: (r) => Boolean(r?.ok && Array.isArray(r?.filas)) }),
    definir({ nombre: "search_universal", descripcion: "Busca en notas, memoria, tareas y fuentes públicas.", categoria: "informacion",
      parametros: objeto({ q: cadena(120) }, ["q"]),
      ejecutar: async ({ userId, deps, parametros }) => deps.buscarUniversal({ q: parametros.q, userId, deps: usoTablas(deps) }),
      verificar: (r) => Boolean(r?.ok && Array.isArray(r?.resultados)) }),

    definir({ nombre: "list_memory", descripcion: "Lista recuerdos del usuario.", categoria: "memoria", offline: true,
      parametros: objeto({ limite: entero(1, 20) }),
      ejecutar: async ({ userId, deps, parametros }) => {
        const n = parametros.limite || 20;
        return { ok: true, fuente: "SQLite local", recuerdos: deps.all("SELECT id, clave, valor, updated_at FROM memory WHERE user_id = ? AND status = 'ACTIVE' ORDER BY updated_at DESC LIMIT ?", userId, n) };
      },
      verificar: (r) => Boolean(r?.ok && Array.isArray(r?.recuerdos)) }),
    definir({ nombre: "search_memory", descripcion: "Busca recuerdos por texto.", categoria: "memoria", offline: true,
      parametros: objeto({ q: cadena(120) }, ["q"]),
      ejecutar: async ({ userId, deps, parametros }) => {
        const like = `%${parametros.q}%`;
        return { ok: true, fuente: "SQLite local", recuerdos: deps.all("SELECT id, valor FROM memory WHERE user_id = ? AND status = 'ACTIVE' AND valor LIKE ? ORDER BY id DESC LIMIT 20", userId, like) };
      },
      verificar: (r) => Boolean(r?.ok && Array.isArray(r?.recuerdos)) }),
    definir({ nombre: "save_memory", descripcion: "Guarda un recuerdo persistente.", categoria: "memoria", riesgo: "WRITE", aprobacion: true, efectos: ["INSERT memory"], offline: true,
      parametros: objeto({ texto: { type: "string", minLength: 3, maxLength: 240 } }, ["texto"]),
      ejecutar: async ({ userId, deps, parametros }) => {
        const clave = String(parametros.texto).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9ñ\s]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
        const existe = deps.get("SELECT id FROM memory WHERE user_id = ? AND clave = ?", userId, clave);
        const ahoraISO = deps.ahora();
        const id = existe
          ? (deps.run("UPDATE memory SET valor = ?, updated_at = ? WHERE id = ?", parametros.texto, ahoraISO, existe.id), existe.id)
          : deps.run("INSERT INTO memory (user_id, clave, valor, created_at, updated_at) VALUES (?, ?, ?, ?, ?)", userId, clave, parametros.texto, ahoraISO, ahoraISO).id;
        return { ok: true, id, persistido: true };
      },
      verificar: (r, ctx) => Boolean(r?.id && ctx.deps.get("SELECT 1 AS ok FROM memory WHERE id = ? AND user_id = ?", r.id, ctx.userId)?.ok) }),
    definir({ nombre: "search_notes", descripcion: "Busca notas personales.", categoria: "memoria", offline: true,
      parametros: objeto({ q: cadena(80) }, ["q"]),
      ejecutar: async ({ userId, deps, parametros }) => {
        const like = `%${parametros.q}%`;
        return { ok: true, fuente: "SQLite local", notas: deps.all("SELECT id, title, body FROM notes WHERE user_id = ? AND (title LIKE ? OR body LIKE ?) ORDER BY id DESC LIMIT 20", userId, like, like) };
      },
      verificar: (r) => Boolean(r?.ok && Array.isArray(r?.notas)) }),
    definir({ nombre: "create_note", descripcion: "Crea una nota personal.", categoria: "memoria", riesgo: "WRITE", aprobacion: true, efectos: ["INSERT notes"], offline: true,
      parametros: objeto({ titulo: { type: "string", minLength: 1, maxLength: 120 }, cuerpo: { type: "string", minLength: 1, maxLength: 8000 } }, ["titulo", "cuerpo"]),
      ejecutar: async ({ userId, deps, parametros }) => {
        const r = deps.run("INSERT INTO notes (user_id, title, body, tags, created_at) VALUES (?, ?, ?, '[]', ?)", userId, parametros.titulo, parametros.cuerpo, deps.ahora());
        return { ok: true, id: r.id, persistido: true };
      },
      verificar: (r, ctx) => Boolean(r?.id && ctx.deps.get("SELECT 1 AS ok FROM notes WHERE id = ? AND user_id = ?", r.id, ctx.userId)?.ok) }),

    definir({ nombre: "list_tasks", descripcion: "Lista metas/tareas.", categoria: "productividad", offline: true,
      parametros: objeto({ limite: entero(1, 50) }), ejecutar: listarTabla("tasks", "id, title, done, priority, due", 20),
      verificar: (r) => Boolean(r?.ok && Array.isArray(r?.filas)) }),
    definir({ nombre: "create_task", descripcion: "Crea una tarea.", categoria: "productividad", riesgo: "WRITE", aprobacion: true, efectos: ["INSERT tasks"], offline: true,
      parametros: objeto({ titulo: { type: "string", minLength: 1, maxLength: 160 }, prioridad: { type: "string", enum: ["alta", "media", "baja"] } }, ["titulo"]),
      ejecutar: async ({ userId, deps, parametros }) => {
        const r = deps.run("INSERT INTO tasks (user_id, title, priority, created_at) VALUES (?, ?, ?, ?)", userId, parametros.titulo, parametros.prioridad || "media", deps.ahora());
        return { ok: true, id: r.id, persistido: true };
      },
      verificar: (r, ctx) => Boolean(r?.id && ctx.deps.get("SELECT 1 AS ok FROM tasks WHERE id = ? AND user_id = ?", r.id, ctx.userId)?.ok) }),
    definir({ nombre: "update_task", descripcion: "Marca una tarea como completada.", categoria: "productividad", riesgo: "WRITE", aprobacion: true, efectos: ["UPDATE tasks"], offline: true,
      parametros: objeto({ id: entero(1, 2_000_000_000), done: { type: "boolean" } }, ["id", "done"]),
      ejecutar: async ({ userId, deps, parametros }) => {
        deps.run("UPDATE tasks SET done = ?, done_at = ? WHERE id = ? AND user_id = ?", parametros.done ? 1 : 0, parametros.done ? deps.ahora() : null, parametros.id, userId);
        return { ok: true, id: parametros.id, persistido: true };
      },
      verificar: (r, ctx) => Boolean(ctx.deps.get("SELECT 1 AS ok FROM tasks WHERE id = ? AND user_id = ? AND done = ?", r.id, ctx.userId, ctx.parametros.done ? 1 : 0)?.ok) }),
    definir({ nombre: "list_schedules", descripcion: "Lista programaciones.", categoria: "productividad", offline: true,
      parametros: objeto({ limite: entero(1, 50) }), ejecutar: listarTabla("schedules", "id, nombre, hora, accion, activo", 20),
      verificar: (r) => Boolean(r?.ok && Array.isArray(r?.filas)) }),
    definir({ nombre: "create_schedule", descripcion: "Crea un aviso programado.", categoria: "productividad", riesgo: "WRITE", aprobacion: true, efectos: ["INSERT schedules"], offline: true,
      parametros: objeto({ nombre: cadena(80), hora: { type: "string", pattern: "^([01]\\d|2[0-3]):[0-5]\\d$" }, accion: { type: "string", enum: ["resumen", "pausa", "texto"] }, mensaje: cadena(400) }, ["nombre", "hora", "accion"]),
      ejecutar: async ({ userId, deps, parametros }) => {
        const r = deps.run("INSERT INTO schedules (user_id, nombre, hora, accion, mensaje, created_at) VALUES (?, ?, ?, ?, ?, ?)", userId, parametros.nombre, parametros.hora, parametros.accion, parametros.mensaje || null, deps.ahora());
        return { ok: true, id: r.id, persistido: true };
      },
      verificar: (r, ctx) => Boolean(r?.id && ctx.deps.get("SELECT 1 AS ok FROM schedules WHERE id = ? AND user_id = ?", r.id, ctx.userId)?.ok) }),
    definir({ nombre: "get_daily_briefing", descripcion: "Resumen real de pendientes, ánimo y lecturas locales.", categoria: "productividad", offline: true,
      parametros: objeto(),
      ejecutar: async ({ userId, deps }) => {
        const tareas = deps.all("SELECT title, done FROM tasks WHERE user_id = ? ORDER BY id DESC LIMIT 20", userId);
        const animos = deps.all("SELECT score, created_at FROM moods WHERE user_id = ? ORDER BY id DESC LIMIT 3", userId);
        const lecturas = deps.all("SELECT kind, bpm, sleep, energy, created_at FROM readings WHERE user_id = ? ORDER BY id DESC LIMIT 3", userId);
        return { ok: true, fuente: "SQLite local", pendientes: tareas.filter((t) => !t.done).length, animos, lecturas };
      },
      verificar: (r) => Boolean(r?.ok && Number.isFinite(r?.pendientes)) }),
    definir({ nombre: "get_calendar_events", descripcion: "Requiere integración de calendario.", categoria: "productividad",
      parametros: objeto(), disponible: false, dependencia: "Google Calendar (sin configurar)",
      ejecutar: async () => ({ ok: false, error: "Integración no disponible" }) }),
    definir({ nombre: "create_calendar_event", descripcion: "Requiere OAuth de Google Calendar.", categoria: "productividad", riesgo: "EXTERNAL", aprobacion: true,
      parametros: objeto({ titulo: cadena(200), inicio: cadena(40) }, ["titulo", "inicio"]), disponible: false, dependencia: "Google Calendar (sin configurar)",
      ejecutar: async () => ({ ok: false, error: "Integración no disponible" }) }),

    definir({ nombre: "generate_word", descripcion: "Genera un documento .docx con datos reales.", categoria: "documentos",
      parametros: objeto({ titulo: cadena(60), lineas: { type: "array", items: { type: "string" }, maxItems: 200 } }, ["titulo"]),
      resultado: objeto({ nombre: cadena(), mime: cadena(), base64: cadena() }), riesgo: "WRITE", aprobacion: false, dependencia: "OOXML local", timeoutMs: 10_000,
      ejecutar: async ({ deps, parametros }) => {
        const d = deps.generarDocumento({ tipo: "docx", titulo: parametros.titulo, lineas: parametros.lineas || [] });
        return { ok: true, nombre: d.nombre, mime: d.mime, base64: d.datos.toString("base64"), bytes: d.datos.length };
      },
      verificar: (r) => Boolean(r?.ok && r?.base64 && r?.mime.includes("wordprocessingml")) }),
    definir({ nombre: "generate_excel", descripcion: "Genera un libro .xlsx.", categoria: "documentos",
      parametros: objeto({ titulo: cadena(60), lineas: { type: "array", items: { type: "string" }, maxItems: 200 } }, ["titulo"]), riesgo: "WRITE", dependencia: "OOXML local",
      ejecutar: async ({ deps, parametros }) => {
        const d = deps.generarDocumento({ tipo: "xlsx", titulo: parametros.titulo, lineas: parametros.lineas || [] });
        return { ok: true, nombre: d.nombre, mime: d.mime, base64: d.datos.toString("base64"), bytes: d.datos.length };
      },
      verificar: (r) => Boolean(r?.ok && r?.mime.includes("spreadsheetml")) }),
    definir({ nombre: "generate_powerpoint", descripcion: "Genera una presentación .pptx.", categoria: "documentos",
      parametros: objeto({ titulo: cadena(60), lineas: { type: "array", items: { type: "string" }, maxItems: 10 } }, ["titulo"]), riesgo: "WRITE", dependencia: "OOXML local",
      ejecutar: async ({ deps, parametros }) => {
        const d = deps.generarDocumento({ tipo: "pptx", titulo: parametros.titulo, lineas: parametros.lineas || [] });
        return { ok: true, nombre: d.nombre, mime: d.mime, base64: d.datos.toString("base64"), bytes: d.datos.length };
      },
      verificar: (r) => Boolean(r?.ok && r?.mime.includes("presentationml")) }),

    definir({ nombre: "list_available_apps", descripcion: "Aplicaciones de Windows permitidas.", categoria: "sistema", offline: true,
      parametros: objeto(), ejecutar: async ({ deps }) => ({ ok: true, apps: deps.aplicacionesDisponibles() }),
      verificar: (r) => Boolean(r?.ok && Array.isArray(r?.apps)) }),
    definir({ nombre: "open_application", descripcion: "Abre una app de la lista blanca.", categoria: "sistema", riesgo: "SYSTEM", aprobacion: true, efectos: ["proceso de Windows"], dependencia: "Windows", timeoutMs: 5_000,
      parametros: objeto({ id: { type: "string", enum: ["notepad", "calc", "explorer", "chrome", "edge", "vscode", "pintar"] } }, ["id"]),
      ejecutar: async ({ deps, parametros }) => ({ ok: true, ...deps.abrirAplicacion(parametros.id), procesoIniciado: true }),
      verificar: (r) => Boolean(r?.ok && r?.nombre && r?.procesoIniciado) }),
    definir({ nombre: "get_system_status", descripcion: "Estado real del servidor y SQLite.", categoria: "sistema", roles: ["admin"], offline: true,
      parametros: objeto(), ejecutar: async ({ deps }) => ({
        ok: true, proveedor: deps.proveedorPreferido(), modelos: deps.modelosSugeridos(), voz: deps.estadoVoz(), conectores: deps.estadoConectores()
      }),
      verificar: (r) => Boolean(r?.ok && r?.proveedor) }),

    definir({ nombre: "analyze_authorized_image", descripcion: "Describe una imagen proporcionada y autorizada por el usuario.", categoria: "vision", riesgo: "EXTERNAL", aprobacion: true, dependencia: "Gemini", disponible: tieneGemini, cancelable: true, timeoutMs: 60_000,
      parametros: objeto({ imagen: { type: "string", minLength: 100, maxLength: 4_000_000 }, pregunta: cadena(500) }, ["imagen"]),
      ejecutar: async ({ deps, parametros }) => deps.describirImagen({ imagen: parametros.imagen, pregunta: parametros.pregunta || "Describe lo que ves." }),
      verificar: (r, ctx) => Boolean(r?.ok && r?.texto && ctx.parametros.imagen) }),
    definir({ nombre: "analyze_authorized_screen", descripcion: "Describe un frame de pantalla capturado por el usuario.", categoria: "vision", riesgo: "EXTERNAL", aprobacion: true, dependencia: "Gemini (captura bajo demanda)", disponible: false, cancelable: true, timeoutMs: 60_000,
      parametros: objeto({ imagen: { type: "string", minLength: 100, maxLength: 4_000_000 } }, ["imagen"]),
      ejecutar: async ({ deps, parametros }) => deps.describirImagen({ imagen: parametros.imagen, pregunta: "Describe lo que ves en la pantalla." }),
      verificar: (r) => Boolean(r?.ok && r?.texto) }),

    definir({ nombre: "list_study_cards", descripcion: "Lista tarjetas de repaso.", categoria: "aprendizaje", offline: true,
      parametros: objeto({ limite: entero(1, 50) }), ejecutar: listarTabla("flashcards", "id, frente, dorso, fase, proxima", 20),
      verificar: (r) => Boolean(r?.ok && Array.isArray(r?.filas)) }),
    definir({ nombre: "create_study_card", descripcion: "Crea una tarjeta SM-2.", categoria: "aprendizaje", riesgo: "WRITE", aprobacion: true, efectos: ["INSERT flashcards"], offline: true,
      parametros: objeto({ frente: cadena(300), dorso: cadena(1200) }, ["frente", "dorso"]),
      ejecutar: async ({ userId, deps, parametros }) => {
        const r = deps.run("INSERT INTO flashcards (user_id, frente, dorso, proxima, created_at) VALUES (?, ?, ?, ?, ?)", userId, parametros.frente, parametros.dorso, deps.ahora(), deps.ahora());
        return { ok: true, id: r.id, persistido: true };
      },
      verificar: (r, ctx) => Boolean(r?.id && ctx.deps.get("SELECT 1 AS ok FROM flashcards WHERE id = ? AND user_id = ?", r.id, ctx.userId)?.ok) }),
    definir({ nombre: "get_study_progress", descripcion: "Resumen de repaso espaciado.", categoria: "aprendizaje", offline: true,
      parametros: objeto(), ejecutar: async ({ userId, deps }) => {
        const filas = deps.all("SELECT fase, aciertos, fallos, proxima FROM flashcards WHERE user_id = ?", userId);
        return { ok: true, fuente: "SQLite local", total: filas.length, dominadas: filas.filter((f) => f.fase >= 3).length, pendientes: filas.filter((f) => !f.proxima || Date.parse(f.proxima) <= Date.now()).length };
      },
      verificar: (r) => Boolean(r?.ok && Number.isFinite(r?.total)) }),
    definir({ nombre: "analyze_text_similarity", descripcion: "Similitud local de textos (shingles + coseno).", categoria: "aprendizaje", offline: true,
      parametros: objeto({ texto: { type: "string", minLength: 40, maxLength: 20_000 }, fuentes: { type: "array", items: objeto({ nombre: cadena(120), contenido: cadena(20000) }), maxItems: 5 } }, ["texto"]),
      ejecutar: async ({ deps, parametros }) => deps.analizarPlagio(parametros.texto, parametros.fuentes || []),
      verificar: (r) => Boolean(r?.ok && Number.isFinite(r?.score)) }),

    definir({ nombre: "get_wellness_summary", descripcion: "Últimos registros de bienestar del usuario.", categoria: "bienestar", offline: true,
      parametros: objeto(), ejecutar: async ({ userId, deps }) => ({
        ok: true, fuente: "SQLite local",
        animos: deps.all("SELECT score, energy, created_at FROM moods WHERE user_id = ? ORDER BY id DESC LIMIT 5", userId),
        lecturas: deps.all("SELECT kind, bpm, stress, sleep, energy, created_at FROM readings WHERE user_id = ? ORDER BY id DESC LIMIT 5", userId)
      }), verificar: (r) => Boolean(r?.ok && Array.isArray(r?.animos)) }),
    definir({ nombre: "get_user_goals", descripcion: "Metas activas y completadas.", categoria: "bienestar", offline: true,
      parametros: objeto(), ejecutar: async ({ userId, deps }) => {
        const filas = deps.all("SELECT title, done, priority, due FROM tasks WHERE user_id = ? ORDER BY id DESC LIMIT 30", userId);
        return { ok: true, fuente: "SQLite local", total: filas.length, completadas: filas.filter((f) => f.done).length, filas };
      }, verificar: (r) => Boolean(r?.ok && Number.isFinite(r?.total)) }),
    definir({ nombre: "get_user_routines", descripcion: "Rutinas y rachas del usuario.", categoria: "bienestar", offline: true,
      parametros: objeto(), ejecutar: async ({ userId, deps }) => ({
        ok: true, rutinas: deps.all("SELECT level, title, streak, last_done FROM routines WHERE user_id = ? ORDER BY id DESC LIMIT 20", userId)
      }), verificar: (r) => Boolean(r?.ok && Array.isArray(r?.rutinas)) }),

    definir({ nombre: "get_security_alerts", descripcion: "Catálogo CISA KEV real.", categoria: "seguridad",
      parametros: objeto({ limite: entero(1, 100) }), dependencia: "CISA KEV",
      ejecutar: async ({ deps, parametros }) => {
        const datos = await deps.obtenerKev(parametros.limite || 20);
        return { ok: true, fuente: datos.fuente, total: datos.total, vulnerabilidades: datos.vulnerabilidades };
      }, verificar: (r) => Boolean(r?.ok && r?.fuente && Array.isArray(r?.vulnerabilidades)) }),
    definir({ nombre: "get_provider_status", descripcion: "Estado de proveedores sin consultar cuotas.", categoria: "seguridad", roles: ["admin"], offline: true,
      parametros: objeto(), ejecutar: async ({ deps }) => {
        const proveedores = deps.diagnosticarProveedores();
        return { ok: true, proveedores, total: proveedores.length };
      }, verificar: (r) => Boolean(r?.ok && Array.isArray(r?.proveedores)) }),
    definir({ nombre: "get_assistant_status", descripcion: "Versión, fuentes y capacidades declaradas.", categoria: "seguridad", offline: true,
      parametros: objeto(), ejecutar: async ({ deps }) => ({ ok: true, fuentes: deps.listarFuentes(), voz: deps.estadoVoz() }),
      verificar: (r) => Boolean(r?.ok && Array.isArray(r?.fuentes)) }),

    definir({ nombre: "update_memory", descripcion: "Actualiza un recuerdo existente del usuario.", categoria: "memoria",
      riesgo: "WRITE", aprobacion: true, efectos: ["UPDATE memory"], offline: true, disponible: Boolean(base.memoryStore),
      parametros: objeto({ id: entero(1, 2_000_000_000), contenido: { type: "string", minLength: 3, maxLength: 240 } }, ["id", "contenido"]),
      ejecutar: async ({ userId, deps, parametros }) => {
        const fila = deps.memoryStore.actualizar(userId, parametros.id, { contenido: parametros.contenido });
        return fila ? { ok: true, id: fila.id, persistido: true } : { ok: false, error: "Recuerdo no encontrado" };
      },
      verificar: (r, ctx) => Boolean(r?.id && ctx.deps.memoryStore.obtener(ctx.userId, r.id)) }),
    definir({ nombre: "archive_memory", descripcion: "Archiva un recuerdo conservando su historial.", categoria: "memoria",
      riesgo: "WRITE", aprobacion: true, efectos: ["UPDATE memory status"], offline: true, disponible: Boolean(base.memoryStore),
      parametros: objeto({ id: entero(1, 2_000_000_000) }, ["id"]),
      ejecutar: async ({ userId, deps, parametros }) => deps.memoryStore.cambiarEstado(userId, parametros.id, "ARCHIVED"),
      verificar: (r) => Boolean(r?.ok) }),
    definir({ nombre: "delete_memory", descripcion: "Elimina un recuerdo e impide su reincorporación automática.", categoria: "memoria",
      riesgo: "SENSITIVE", aprobacion: true, efectos: ["DELETE memory", "INSERT tombstone"], offline: true, disponible: Boolean(base.memoryStore),
      parametros: objeto({ id: entero(1, 2_000_000_000) }, ["id"]),
      ejecutar: async ({ userId, deps, parametros }) => deps.memoryStore.cambiarEstado(userId, parametros.id, "DELETED"),
      verificar: (r) => Boolean(r?.ok) }),
    definir({ nombre: "search_project_context", descripcion: "Busca recuerdos relacionados con proyectos.", categoria: "memoria",
      offline: true, disponible: Boolean(base.memoryRetrieval),
      parametros: objeto({ q: cadena(120) }),
      ejecutar: async ({ userId, deps, parametros }) => {
        const resultados = deps.memoryRetrieval.buscarSync({ userId, consulta: parametros.q || "proyecto", limite: 8 });
        return { ok: true, fuente: "SQLite local", resultados };
      },
      verificar: (r) => Boolean(r?.ok && Array.isArray(r?.resultados)) }),
    definir({ nombre: "get_memory_preferences", descripcion: "Consulta el modo de memoria autorizado del usuario.", categoria: "memoria",
      offline: true, disponible: Boolean(base.memoryStore), parametros: objeto(),
      ejecutar: async ({ userId, deps }) => ({ ok: true, fuente: "SQLite local", configuracion: deps.memoryStore.configuracion(userId) }),
      verificar: (r) => Boolean(r?.ok && r?.configuracion) }),
    definir({ nombre: "get_memory_summary", descripcion: "Resumen real de recuerdos activos por categoría.", categoria: "memoria",
      offline: true, disponible: Boolean(base.memoryStore), parametros: objeto(),
      ejecutar: async ({ userId, deps }) => {
        const categorias = deps.memoryStore.categorias(userId);
        return { ok: true, fuente: "SQLite local", categorias, total: categorias.reduce((s, c) => s + c.total, 0) };
      },
      verificar: (r) => Boolean(r?.ok && Number.isFinite(r?.total)) }),

    ...["describe_visual_scene", "identify_visible_objects", "extract_visible_text",
      "analyze_visual_document", "analyze_visible_code", "analyze_visible_chart"].map((nombre) => {
      const modos = {
        describe_visual_scene: "general", identify_visible_objects: "objetos",
        extract_visible_text: "documentos", analyze_visual_document: "documentos",
        analyze_visible_code: "codigo", analyze_visible_chart: "graficos"
      };
      return definir({
        nombre,
        descripcion: `Análisis visual autorizado: ${nombre.replaceAll("_", " ")}.`,
        categoria: "vision", riesgo: "EXTERNAL", aprobacion: true, cancelable: true,
        dependencia: "Gemini", disponible: tieneGemini, timeoutMs: 60_000,
        parametros: objeto({ imagen: { type: "string", minLength: 100, maxLength: 4_000_000 }, pregunta: cadena(500) }, ["imagen"]),
        ejecutar: (ctx) => analizarConVision(ctx, ctx.parametros, modos[nombre]),
        verificar: (r) => Boolean(r?.ok && r?.texto && r?.proveedor === "gemini")
      });
    }),
    definir({ nombre: "get_visual_session_status", descripcion: "Estado real del proveedor visual y del OCR local.", categoria: "vision",
      offline: true, roles: ["admin", "usuario"], parametros: objeto(),
      ejecutar: async ({ deps }) => deps.visionEngine ? deps.visionEngine.estado() : { ok: true, ocr: { estado: "NO_DISPONIBLE" } },
      verificar: (r) => Boolean(r?.ok || r?.ocr) }),

    definir({ nombre: "get_system_information", descripcion: "Información real del equipo sin identificadores privados.", categoria: "sistema",
      offline: true, disponible: Boolean(base.systemEngine), parametros: objeto(),
      ejecutar: async ({ deps }) => deps.systemEngine.informacion(),
      verificar: (r) => Boolean(r?.fecha && r?.sistema) }),
    definir({ nombre: "get_cpu_status", descripcion: "Uso de CPU calculado con dos muestras temporales.", categoria: "sistema",
      offline: true, disponible: Boolean(base.systemEngine), parametros: objeto(),
      ejecutar: async ({ deps }) => deps.systemEngine.cpu({ sampleMs: 400 }),
      verificar: (r) => Boolean(r?.tipo === "MEDICION" || r?.tipo === "NO_DISPONIBLE") }),
    definir({ nombre: "get_memory_status", descripcion: "RAM total, usada y disponible.", categoria: "sistema",
      offline: true, disponible: Boolean(base.systemEngine), parametros: objeto(),
      ejecutar: async ({ deps }) => deps.systemEngine.memoria(),
      verificar: (r) => Boolean(r?.totalBytes) }),
    definir({ nombre: "get_gpu_status", descripcion: "GPU real cuando existe fuente verificable.", categoria: "sistema",
      disponible: Boolean(base.systemEngine), parametros: objeto(),
      ejecutar: async ({ deps }) => deps.systemEngine.gpu(),
      verificar: (r) => Boolean(r?.tipo) }),
    definir({ nombre: "get_storage_status", descripcion: "Capacidad y espacio libre de la unidad autorizada.", categoria: "sistema",
      offline: true, disponible: Boolean(base.systemEngine), parametros: objeto(),
      ejecutar: async ({ deps }) => deps.systemEngine.almacenamiento(),
      verificar: (r) => Boolean(r?.tipo) }),
    definir({ nombre: "get_battery_status", descripcion: "Batería y estado de carga cuando pueda consultarse.", categoria: "sistema",
      disponible: Boolean(base.systemEngine), parametros: objeto(),
      ejecutar: async ({ deps }) => deps.systemEngine.bateria(),
      verificar: (r) => Boolean(r?.tipo) }),
    definir({ nombre: "get_network_status", descripcion: "Diagnóstico de red de solo lectura.", categoria: "sistema",
      offline: true, disponible: Boolean(base.systemEngine), parametros: objeto(),
      ejecutar: async ({ deps }) => deps.systemEngine.red(),
      verificar: (r) => Boolean(r?.tipo === "PARCIAL" || r?.tipo === "MEDICION") }),
    definir({ nombre: "list_running_processes", descripcion: "Procesos con datos minimizados.", categoria: "sistema", roles: ["admin"],
      disponible: Boolean(base.systemEngine), parametros: objeto(),
      ejecutar: async ({ deps }) => deps.systemEngine.procesos(),
      verificar: (r) => Boolean(r?.procesos || r?.tipo === "NO_DISPONIBLE") }),
    definir({ nombre: "get_top_processes", descripcion: "Procesos de mayor consumo, sin finalizarlos.", categoria: "sistema", roles: ["admin"],
      disponible: Boolean(base.systemEngine), parametros: objeto({ n: entero(1, 20), orden: { type: "string", enum: ["memoria", "cpu"] } }),
      ejecutar: async ({ deps, parametros }) => deps.systemEngine.procesos({ top: true, n: parametros.n || 5, orden: parametros.orden || "memoria" }),
      verificar: (r) => Boolean(r?.procesos || r?.tipo === "NO_DISPONIBLE") }),
    definir({ nombre: "list_automation_profiles", descripcion: "Perfiles disponibles y sus herramientas.", categoria: "sistema",
      offline: true, disponible: Boolean(base.systemEngine), parametros: objeto(),
      ejecutar: async ({ deps }) => ({ ok: true, fuente: "perfiles registrados", perfiles: deps.systemEngine.perfiles.listar() }),
      verificar: (r) => Boolean(r?.ok && Array.isArray(r?.perfiles)) }),
    definir({ nombre: "run_automation_profile", descripcion: "Prepara un perfil para aprobación; no ejecuta pasos automáticamente.", categoria: "sistema",
      riesgo: "WRITE", aprobacion: true, disponible: Boolean(base.systemEngine),
      parametros: objeto({ id: { type: "string", minLength: 3, maxLength: 40 } }, ["id"]),
      ejecutar: async ({ deps, parametros }) => {
        const pasos = deps.systemEngine.perfiles.pasos(parametros.id);
        return pasos ? { ok: true, id: parametros.id, pasos, requiereEjecucion: true } : { ok: false, error: "Perfil no encontrado" };
      },
      verificar: (r) => Boolean(r?.ok && Array.isArray(r?.pasos)) }),
    definir({ nombre: "list_authorized_directory", descripcion: "Lista una carpeta autorizada por el usuario.", categoria: "sistema",
      riesgo: "READ_ONLY", aprobacion: false, offline: true, disponible: Boolean(base.systemEngine),
      parametros: objeto({ ruta: cadena(240) }),
      ejecutar: async ({ deps, userId, parametros }) => deps.systemEngine.archivos.listar(userId, parametros.ruta || "", 50),
      verificar: (r) => Boolean(r?.ok && Array.isArray(r?.entradas)) }),
    definir({ nombre: "search_authorized_files", descripcion: "Busca archivos dentro de la carpeta autorizada.", categoria: "sistema",
      offline: true, disponible: Boolean(base.systemEngine), parametros: objeto({ nombre: cadena(120), extension: cadena(10) }),
      ejecutar: async ({ deps, userId, parametros }) => deps.systemEngine.archivos.buscar(userId, parametros, 50),
      verificar: (r) => Boolean(r?.ok && Array.isArray(r?.resultados)) }),
    definir({ nombre: "create_authorized_folder", descripcion: "Crea una carpeta dentro de la ruta autorizada.", categoria: "sistema",
      riesgo: "WRITE", aprobacion: true, efectos: ["MKDIR"], offline: true, disponible: Boolean(base.systemEngine),
      parametros: objeto({ ruta: { type: "string", minLength: 1, maxLength: 240 } }, ["ruta"]),
      ejecutar: async ({ deps, userId, parametros }) => deps.systemEngine.archivos.crearCarpeta(userId, parametros.ruta),
      verificar: (r) => Boolean(r?.ok && r?.verificado) }),
    definir({ nombre: "copy_authorized_file", descripcion: "Copia un archivo dentro de la carpeta autorizada, sin sobrescribir.", categoria: "sistema",
      riesgo: "WRITE", aprobacion: true, efectos: ["COPY"], offline: true, disponible: Boolean(base.systemEngine),
      parametros: objeto({ origen: cadena(240), destino: cadena(240) }, ["origen", "destino"]),
      ejecutar: async ({ deps, userId, parametros }) => deps.systemEngine.archivos.copiar(userId, parametros.origen, parametros.destino),
      verificar: (r) => Boolean(r?.ok && r?.verificado) }),
    definir({ nombre: "rename_authorized_file", descripcion: "Renombra un archivo dentro de la carpeta autorizada.", categoria: "sistema",
      riesgo: "WRITE", aprobacion: true, efectos: ["RENAME"], offline: true, disponible: Boolean(base.systemEngine),
      parametros: objeto({ origen: cadena(240), destino: cadena(240) }, ["origen", "destino"]),
      ejecutar: async ({ deps, userId, parametros }) => deps.systemEngine.archivos.renombrar(userId, parametros.origen, parametros.destino),
      verificar: (r) => Boolean(r?.ok && r?.verificado) }),
    definir({ nombre: "generate_system_report", descripcion: "Genera un Word con telemetría real consultada.", categoria: "sistema",
      riesgo: "WRITE", dependencia: "OOXML local", disponible: Boolean(base.systemEngine),
      parametros: objeto({ titulo: cadena(60) }),
      ejecutar: async ({ deps, parametros }) => {
        const info = await deps.systemEngine.informacion();
        const ram = await deps.systemEngine.memoria();
        const doc = deps.generarDocumento({
          tipo: "docx", titulo: parametros.titulo || "Informe del sistema",
          lineas: [
            `Generado: ${info.fecha || "desconocido"}`,
            `Sistema: ${info.sistema || "NO_DISPONIBLE"} ${info.version || ""}`,
            `Procesador: ${info.procesador || "NO_DISPONIBLE"}`,
            `RAM total: ${ram.totalBytes || "NO_DISPONIBLE"} bytes`,
            `RAM usada: ${ram.usoPorcentual ?? "NO_DISPONIBLE"}%`,
            "Fuente: node:os. No se incluyeron identificadores de hardware."
          ]
        });
        return { ok: true, nombre: doc.nombre, mime: doc.mime, base64: doc.datos.toString("base64"), fuente: "node:os" };
      },
      verificar: (r) => Boolean(r?.ok && r?.base64 && r?.mime.includes("wordprocessingml")) }),

    ...(() => {
      const prod = (nombre, descripcion, parametros, ejecutar, verificar, opciones = {}) => definir({
        nombre, descripcion, categoria: "productividad", offline: true,
        disponible: Boolean(base.productivity), parametros, ejecutar, verificar,
        riesgo: "READ_ONLY", aprobacion: false, ...opciones
      });
      const ok = (r) => Boolean(r?.ok || r?.tipo === "PROPUESTA" || Array.isArray(r));
      const escrito = (r) => Boolean(r?.ok && r?.persistido !== false);
      return [
        prod("get_daily_agenda", "Eventos locales del día.", objeto({ fecha: cadena(20) }),
          async ({ deps, userId, parametros }) => ({ ok: true, fuente: "SQLite local", eventos: deps.productivity.agenda.listar(userId, { desde: parametros.fecha ? `${parametros.fecha}T00:00` : null, hasta: parametros.fecha ? `${parametros.fecha}T23:59` : null }) }),
          (r) => Boolean(r?.ok && Array.isArray(r?.eventos))),
        prod("get_weekly_agenda", "Eventos locales de los próximos siete días.", objeto(),
          async ({ deps, userId }) => {
            const hoy = new Date();
            const fin = new Date(hoy.getTime() + 7 * 86_400_000);
            return { ok: true, fuente: "SQLite local", eventos: deps.productivity.agenda.listar(userId, { hasta: fin.toISOString().slice(0, 10) + "T23:59" }) };
          }, (r) => Boolean(r?.ok && Array.isArray(r?.eventos))),
        prod("create_local_event", "Crea un evento en la agenda local.", objeto({ titulo: { type: "string", minLength: 2, maxLength: 160 }, inicio: cadena(16), fin: cadena(16) }, ["titulo", "inicio"]),
          async ({ deps, userId, parametros }) => deps.productivity.agenda.crear(userId, parametros), escrito,
          { riesgo: "WRITE", aprobacion: true, efectos: ["INSERT agenda_events"] }),
        prod("update_local_event", "Actualiza un evento local.", objeto({ id: entero(1, 2_000_000_000), titulo: cadena(160) }, ["id"]),
          async ({ deps, userId, parametros }) => deps.productivity.agenda.actualizar(userId, parametros.id, parametros), escrito,
          { riesgo: "WRITE", aprobacion: true, efectos: ["UPDATE agenda_events"] }),
        prod("cancel_local_event", "Cancela un evento local.", objeto({ id: entero(1, 2_000_000_000) }, ["id"]),
          async ({ deps, userId, parametros }) => deps.productivity.agenda.cancelar(userId, parametros.id), escrito,
          { riesgo: "WRITE", aprobacion: true, efectos: ["UPDATE agenda_events"] }),
        prod("find_schedule_conflicts", "Detecta horarios superpuestos.", objeto(),
          async ({ deps, userId }) => ({ ok: true, fuente: "SQLite local", conflictos: deps.productivity.agenda.conflictos(userId) }),
          (r) => Boolean(r?.ok && Array.isArray(r?.conflictos))),
        prod("prioritize_tasks", "Ordena tareas con criterios explicables.", objeto(),
          async ({ deps, userId }) => deps.productivity.priorizar(userId), (r) => Array.isArray(r) || ok(r)),
        prod("plan_day", "Propone un plan para el día sin guardarlo.", objeto({ horas: entero(1, 12) }),
          async ({ deps, userId, parametros }) => deps.productivity.planearDia(userId, parametros), (r) => r?.tipo === "PROPUESTA"),
        prod("plan_week", "Propone una distribución semanal.", objeto({ maxHorasDia: entero(1, 12) }),
          async ({ deps, userId, parametros }) => deps.productivity.planearSemana(userId, parametros), (r) => r?.tipo === "PROPUESTA"),
        prod("create_project", "Crea un proyecto personal.", objeto({ nombre: { type: "string", minLength: 2, maxLength: 120 }, objetivo: cadena(500) }, ["nombre"]),
          async ({ deps, userId, parametros }) => deps.productivity.proyectos.crear(userId, parametros), escrito,
          { riesgo: "WRITE", aprobacion: true, efectos: ["INSERT projects"] }),
        prod("list_projects", "Lista proyectos activos.", objeto(),
          async ({ deps, userId }) => ({ ok: true, fuente: "SQLite local", proyectos: deps.productivity.proyectos.listar(userId) }),
          (r) => Boolean(r?.ok && Array.isArray(r?.proyectos))),
        prod("get_project_status", "Progreso derivado de tareas e hitos.", objeto({ id: entero(1, 2_000_000_000) }, ["id"]),
          async ({ deps, userId, parametros }) => deps.productivity.proyectos.estado(userId, parametros.id), (r) => Boolean(r?.progreso)),
        prod("create_project_milestone", "Añade un hito a un proyecto.", objeto({ project_id: entero(1, 2_000_000_000), nombre: { type: "string", minLength: 2, maxLength: 120 }, fecha: cadena(20) }, ["project_id", "nombre"]),
          async ({ deps, userId, parametros }) => deps.productivity.proyectos.agregarHito(userId, parametros), escrito,
          { riesgo: "WRITE", aprobacion: true, efectos: ["INSERT milestones"] }),
        prod("update_project_milestone", "Actualiza el estado de un hito.", objeto({ id: entero(1, 2_000_000_000), estado: { type: "string", enum: ["PENDING", "IN_PROGRESS", "COMPLETED", "BLOCKED"] } }, ["id", "estado"]),
          async ({ deps, userId, parametros }) => deps.productivity.proyectos.actualizarHito(userId, parametros.id, parametros.estado), escrito,
          { riesgo: "WRITE", aprobacion: true, efectos: ["UPDATE milestones"] }),
        prod("get_project_timeline", "Cronograma de hitos con fechas reales.", objeto({ id: entero(1, 2_000_000_000) }, ["id"]),
          async ({ deps, userId, parametros }) => deps.productivity.proyectos.cronograma(userId, parametros.id), (r) => Boolean(r?.tipo)),
        prod("create_focus_session", "Inicia una sesión de concentración.", objeto({ duracion_min: entero(1, 180), task_id: entero(1, 2_000_000_000) }),
          async ({ deps, userId, parametros }) => deps.productivity.foco.iniciar(userId, parametros), escrito,
          { riesgo: "WRITE", aprobacion: true, efectos: ["INSERT focus_sessions"] }),
        prod("pause_focus_session", "Pausa una sesión activa.", objeto({ id: entero(1, 2_000_000_000) }, ["id"]),
          async ({ deps, userId, parametros }) => deps.productivity.foco.pausar(userId, parametros.id), escrito,
          { riesgo: "WRITE", aprobacion: false, efectos: ["UPDATE focus_sessions"] }),
        prod("complete_focus_session", "Finaliza una sesión y registra duración real.", objeto({ id: entero(1, 2_000_000_000) }, ["id"]),
          async ({ deps, userId, parametros }) => deps.productivity.foco.finalizar(userId, parametros.id), (r) => Boolean(r?.ok && r?.verificado),
          { riesgo: "WRITE", aprobacion: false, efectos: ["UPDATE focus_sessions"] }),
        prod("get_focus_history", "Historial de sesiones registradas.", objeto(),
          async ({ deps, userId }) => ({ ok: true, fuente: "SQLite local", sesiones: deps.productivity.foco.historial(userId) }),
          (r) => Boolean(r?.ok && Array.isArray(r?.sesiones))),
        prod("get_productivity_summary", "Indicadores reales con fórmula declarada.", objeto({ desde: cadena(20), hasta: cadena(20) }),
          async ({ deps, userId, parametros }) => deps.productivity.analytics.resumen(userId, parametros), (r) => r?.tipo === "CALCULADO"),
        prod("generate_project_report", "Informe Word de proyectos y tareas.", objeto({ id: entero(1, 2_000_000_000) }),
          async ({ deps, userId }) => deps.productivity.reportes.word(userId, "proyecto"), (r) => Boolean(r?.ok && r?.base64),
          { riesgo: "WRITE", offline: false, dependencia: "OOXML local" }),
        prod("generate_productivity_report", "Informe Word de productividad.", objeto(),
          async ({ deps, userId }) => deps.productivity.reportes.word(userId, "productividad"), (r) => Boolean(r?.ok && r?.base64),
          { riesgo: "WRITE", offline: false, dependencia: "OOXML local" }),
        prod("generate_task_spreadsheet", "Excel con tareas reales.", objeto(),
          async ({ deps, userId }) => deps.productivity.reportes.excel(userId, "tareas"), (r) => Boolean(r?.ok && r?.base64),
          { riesgo: "WRITE", offline: false, dependencia: "OOXML local" }),
        prod("generate_project_presentation", "Presentación basada en datos autorizados.", objeto(),
          async ({ deps, userId }) => deps.productivity.reportes.ppt(userId, "proyecto"), (r) => Boolean(r?.ok && r?.base64),
          { riesgo: "WRITE", offline: false, dependencia: "OOXML local" }),
        prod("get_proactive_suggestions", "Sugerencias pendientes basadas en datos reales.", objeto(),
          async ({ deps, userId }) => ({ ok: true, fuente: "SQLite local", sugerencias: deps.productivity.sugerencias.listar(userId) }),
          (r) => Boolean(r?.ok && Array.isArray(r?.sugerencias))),
        prod("dismiss_suggestion", "Descarta una sugerencia.", objeto({ id: entero(1, 2_000_000_000) }, ["id"]),
          async ({ deps, userId, parametros }) => deps.productivity.sugerencias.descartar(userId, parametros.id), (r) => Boolean(r?.ok),
          { riesgo: "WRITE", aprobacion: false, efectos: ["UPDATE suggestions"] })
      ];
    })(),

    ...(() => {
      const cri = (nombre, descripcion, parametros, ejecutar, verificar, opciones = {}) => definir({
        nombre, descripcion, categoria: "crisis", disponible: Boolean(base.crisis),
        parametros, ejecutar, verificar, riesgo: "READ_ONLY", aprobacion: false, ...opciones
      });
      const dato = (r) => Boolean(r?.ok || r?.estado === "NO_DISPONIBLE" || r?.estado === "FUENTE_NO_DISPONIBLE");
      const escrito = (r) => Boolean(r?.ok && r?.incidente);
      return [
        cri("get_territorial_summary", "Resumen territorial con fuentes y limitaciones.", objeto({ region: cadena(80) }),
          async ({ deps, parametros }) => deps.crisis.evaluar({ region: parametros.region || "Piura" }), dato),
        cri("get_weather_observations", "Observaciones meteorológicas con unidad y fecha.", objeto({ lat: numero(-90, 90), lon: numero(-180, 180) }),
          async ({ deps, parametros }) => deps.crisis.clima(parametros), dato),
        cri("get_weather_forecast", "Pronóstico horario/diario separado de observaciones.", objeto({ lat: numero(-90, 90), lon: numero(-180, 180) }),
          async ({ deps, parametros }) => {
            const r = await deps.crisis.clima(parametros);
            return r?.ok ? { ok: true, fuente: r.fuente, fechaConsulta: r.fechaConsulta, forecast: r.forecast, nota: "Probabilidad de lluvia no es probabilidad de inundación." } : r;
          }, dato),
        cri("get_official_weather_alerts", "Avisos meteorológicos oficiales: sin integración verificada.", objeto(),
          async () => ({ ok: false, estado: "NO_DISPONIBLE", motivo: "No hay integración verificada con avisos oficiales." }), dato,
          { offline: true }),
        cri("get_regional_earthquakes", "Sismos filtrados por región y magnitud real.", objeto({ min: numero(0, 10), texto: cadena(80), lat: numero(-90, 90), lon: numero(-180, 180) }),
          async ({ deps, parametros }) => deps.crisis.sismos(parametros), dato),
        cri("get_earthquake_details", "Detalle de un registro sísmico por ID.", objeto({ id: cadena(80) }, ["id"]),
          async ({ deps, parametros }) => {
            const datos = await deps.crisis.sismos({ limite: 100 });
            const encontrado = (datos.eventos || []).find((e) => String(e.id) === String(parametros.id));
            return encontrado
              ? { ok: true, fuente: "USGS", evento: encontrado }
              : { ok: false, motivo: "Registro sísmico no encontrado en la última consulta" };
          }, dato),
        cri("get_official_tsunami_bulletins", "Boletines oficiales de tsunami y su vigencia.", objeto(),
          async ({ deps }) => deps.crisis.tsunami(), dato),
        cri("get_hydrological_information", "Información hidrológica: NO_DISPONIBLE sin fuente verificada.", objeto(),
          async ({ deps }) => deps.crisis.hidrologia(), dato, { offline: true }),
        cri("get_available_risk_layers", "Capas de riesgo disponibles (sin mapas oficiales propios).", objeto(),
          async ({ deps }) => ({ ok: true, capas: [], fuentes: deps.crisis.fuentes.estadoGeneral(), nota: "No se dibujan zonas peligrosas propias." }),
          (r) => Boolean(r?.ok && r?.fuentes)),
        cri("get_territorial_events", "Eventos normalizados y deduplicados.", objeto({ limite: entero(1, 100) }),
          async ({ deps, parametros }) => {
            const s = await deps.crisis.sismos({ limite: parametros.limite || 20 });
            const eventos = (s.eventos || []).map((e) => deps.crisis.normalizar({
              sourceId: "usgs", eventType: "sismo", title: `M${e.magnitud ?? "?"} ${e.lugar || ""}`,
              eventTime: e.hora ? new Date(e.hora).toISOString() : null,
              latitude: e.lat, longitude: e.lon, severityOriginal: `M${e.magnitud ?? "?"}`, sourceUrl: e.url, simulated: false
            }));
            return { ok: true, fuente: "USGS", eventos: deps.crisis.deduplicar(eventos) };
          }, (r) => Boolean(r?.ok && Array.isArray(r?.eventos))),
        cri("get_source_status", "Estado real del registro de fuentes.", objeto(),
          async ({ deps }) => ({ ok: true, ...deps.crisis.fuentes.estadoGeneral(), lista: deps.crisis.fuentes.listar() }),
          (r) => Boolean(r?.ok && Array.isArray(r?.lista))),
        cri("list_emergency_services", "Directorio de emergencias con procedencia.", objeto(),
          async ({ deps }) => ({ ok: true, ...deps.crisis.directorio.resumen(), contactos: deps.crisis.directorio.listar() }),
          (r) => Boolean(r?.ok && Array.isArray(r?.contactos))),
        cri("get_preparedness_information", "Recomendaciones generales de preparación (no sustituyen autoridades).", objeto(),
          async () => ({ ok: true, recomendaciones: [
            "Ten a mano los canales oficiales de tu localidad.",
            "Prepara documentos y contactos antes de una emergencia.",
            "Sigue siempre las instrucciones de las autoridades competentes."
          ], fuente: "SELAH (información general)" }), (r) => Boolean(r?.ok && Array.isArray(r?.recomendaciones)), { offline: true }),
        cri("create_crisis_incident", "Registra un incidente manual del usuario.", objeto({ titulo: { type: "string", minLength: 3, maxLength: 160 }, ubicacion: cadena(160), tipo: cadena(60) }, ["titulo"]),
          async ({ deps, userId, parametros }) => deps.crisis.incidentes.crear(userId, parametros), escrito,
          { riesgo: "WRITE", aprobacion: true, efectos: ["INSERT crisis_incidents"] }),
        cri("update_crisis_incident", "Actualiza el estado interno de un incidente.", objeto({ id: entero(1, 2_000_000_000), estado: { type: "string", enum: ["REGISTRADO", "EN_REVISION", "EN_SEGUIMIENTO", "CERRADO"] } }, ["id", "estado"]),
          async ({ deps, userId, parametros }) => deps.crisis.incidentes.actualizar(userId, parametros.id, parametros), escrito,
          { riesgo: "WRITE", aprobacion: true, efectos: ["UPDATE crisis_incidents"] }),
        cri("get_crisis_incidents", "Lista incidentes registrados por el usuario.", objeto(),
          async ({ deps, userId }) => ({ ok: true, fuente: "SQLite local", incidentes: deps.crisis.incidentes.listar(userId) }),
          (r) => Boolean(r?.ok && Array.isArray(r?.incidentes))),
        cri("generate_situation_report", "Informe Word con fuentes, fechas y limitaciones.", objeto({ region: cadena(80) }),
          async ({ deps, parametros }) => {
            const evaluacion = deps.crisis.evaluar({ region: parametros.region || "Piura" });
            const doc = deps.crisis.reportes.word({ region: parametros.region || "Piura", evaluacion, fuentes: deps.crisis.fuentes.listar().slice(0, 14) });
            return { ...doc, ok: true };
          }, (r) => Boolean(r?.ok && r?.base64), { riesgo: "WRITE", offline: false, dependencia: "OOXML local" }),
        cri("generate_territorial_report", "Excel de observaciones territoriales con fuentes.", objeto({ region: cadena(80) }),
          async ({ deps, parametros }) => {
            const evaluacion = deps.crisis.evaluar({ region: parametros.region || "Piura" });
            const doc = deps.crisis.reportes.excel({ region: parametros.region || "Piura", observaciones: evaluacion.observaciones });
            return { ...doc, ok: true };
          }, (r) => Boolean(r?.ok && r?.base64), { riesgo: "WRITE", offline: false, dependencia: "OOXML local" }),
        cri("start_crisis_simulation", "Inicia un ejercicio etiquetado como simulación.", objeto({ escenario: cadena(40), duracionSeg: entero(10, 600) }),
          async ({ deps, userId, parametros }) => deps.crisis.simulaciones.iniciar(userId, parametros),
          (r) => Boolean(r?.ok && r?.etiqueta), { riesgo: "SYSTEM", aprobacion: true, efectos: ["INSERT crisis_simulations"] }),
        cri("stop_crisis_simulation", "Detiene, cancela o pausa un ejercicio.", objeto({ id: entero(1, 2_000_000_000), estado: { type: "string", enum: ["DETENIDO", "FINALIZADO", "CANCELADO"] } }, ["id"]),
          async ({ deps, userId, parametros }) => deps.crisis.simulaciones.detener(userId, parametros.id, parametros.estado || "DETENIDO"),
          (r) => Boolean(r?.ok), { riesgo: "SYSTEM", aprobacion: true, efectos: ["UPDATE crisis_simulations"] }),
        cri("get_simulation_status", "Estado de la simulación, nunca mezclado con datos reales.", objeto({ id: entero(1, 2_000_000_000) }),
          async ({ deps, userId, parametros }) => ({ ok: true, ...(deps.crisis.simulaciones.estado(userId, parametros.id) || {}), etiqueta: "SIMULACIÓN — EJERCICIO DEMOSTRATIVO" }),
          (r) => Boolean(r?.ok))
      ];
    })(),

    ...(() => {
      const aw = (nombre, descripcion, parametros, ejecutar, verificar, opciones = {}) => definir({
        nombre, descripcion, categoria: "academia-bienestar", disponible: Boolean(base.academic && base.wellness),
        parametros, ejecutar, verificar, riesgo: "READ_ONLY", aprobacion: false, ...opciones
      });
      const ok = (r) => Boolean(r?.ok || r?.tipo === "CALCULADO" || r?.tipo === "PROPUESTA");
      const escrito = (r) => Boolean(r?.ok);
      return [
        aw("list_subjects", "Lista cursos declarados por el usuario.", objeto(),
          async ({ deps, userId }) => ({ ok: true, cursos: deps.academic.cursos.listar(userId) }),
          (r) => Boolean(r?.ok && Array.isArray(r?.cursos))),
        aw("get_subject_context", "Contexto de un curso y su material autorizado.", objeto({ id: entero(1, 2_000_000_000) }, ["id"]),
          async ({ deps, userId, parametros }) => {
            const curso = deps.academic.cursos.obtener(userId, parametros.id);
            return curso ? { ok: true, curso, conocimiento: deps.academic.conocimiento.buscar(userId, curso.nombre, 10) } : { ok: false, motivo: "Curso no encontrado" };
          }, ok),
        aw("create_study_session", "Inicia una sesión de aprendizaje.", objeto({ subject_id: entero(1, 2_000_000_000), tema: cadena(200), objetivo: cadena(300) }),
          async ({ deps, userId, parametros }) => deps.academic.sesiones.iniciar(userId, parametros), escrito,
          { riesgo: "WRITE", aprobacion: false, efectos: ["INSERT study_sessions"] }),
        aw("get_study_session", "Estado de una sesión de aprendizaje.", objeto({ id: entero(1, 2_000_000_000) }, ["id"]),
          async ({ deps, userId, parametros }) => {
            const sesion = deps.academic.sesiones.listar(userId).find((s) => s.id === parametros.id);
            return sesion ? { ok: true, sesion } : { ok: false, motivo: "Sesión no encontrada" };
          }, ok),
        aw("generate_study_questions", "Genera preguntas deterministas desde material autorizado.", objeto({ tema: cadena(200), material: cadena(4000) }, ["tema"]),
          async ({ deps, parametros }) => {
            const explicacion = deps.academic.tutor.explicar(parametros);
            const preguntas = [
              { id: 1, enunciado: `¿Qué es ${parametros.tema}?`, respuesta: null, tipo: "respuesta_corta", tema: parametros.tema, dificultadDeclarada: "no-declarada", explicacion: "Pregunta de comprobación generada; requiere revisión." }
            ];
            return { ok: true, preguntas, base: explicacion };
          }, (r) => Boolean(r?.ok && Array.isArray(r?.preguntas))),
        aw("evaluate_answer", "Evalúa una respuesta contra la esperada.", objeto({ respuesta: cadena(400), esperada: cadena(400) }, ["respuesta", "esperada"]),
          async ({ parametros }) => ({
            ok: true, tipo: "CALCULADO",
            correcta: parametros.respuesta.trim().toLocaleLowerCase() === parametros.esperada.trim().toLocaleLowerCase(),
            nota: "Comparación literal simple; no evalúa comprensión profunda."
          }), ok),
        aw("get_assessment_results", "Resultados calculados de evaluaciones.", objeto(),
          async ({ deps, userId }) => ({ ok: true, resultados: deps.academic.evaluaciones.resultados(userId) }),
          (r) => Boolean(r?.ok && Array.isArray(r?.resultados))),
        aw("get_due_flashcards", "Tarjetas con repaso vencido (SM-2).", objeto(),
          async ({ deps, userId }) => ({ ok: true, ids: deps.academic.repaso.pendientes(userId), resumen: deps.academic.repaso.resumen(userId) }),
          (r) => Boolean(r?.ok && Array.isArray(r?.ids))),
        aw("create_flashcards_from_text", "Prepara tarjetas para revisión antes de guardar.", objeto({ texto: cadena(4000), tema: cadena(120) }, ["texto"]),
          async ({ parametros }) => {
            const lineas = String(parametros.texto).split(/\n+/).map((l) => l.trim()).filter((l) => l.length > 5).slice(0, 10);
            return { ok: true, propuestas: lineas.map((l, i) => ({ frente: `Concepto ${i + 1}: ${l.slice(0, 120)}`, dorso: l.slice(0, 600), tema: parametros.tema || null })), requiereRevision: true };
          }, (r) => Boolean(r?.ok && Array.isArray(r?.propuestas))),
        aw("get_learning_summary", "Indicadores académicos reales.", objeto(),
          async ({ deps, userId }) => deps.academic.analytics.resumen(userId), ok),
        aw("plan_study_week", "Propone un plan de estudio sin guardarlo.", objeto({ horas: entero(1, 20) }),
          async ({ deps, userId, parametros }) => deps.academic.planear(userId, { horasDisponibles: parametros.horas || 2 }), ok),
        aw("compare_text_similarity", "Índice de similitud con metodología visible.", objeto({ texto: cadena(20000), fuentes: { type: "array", items: objeto({ nombre: cadena(120), contenido: cadena(20000) }), maxItems: 5 } }, ["texto"]),
          async ({ deps, parametros }) => deps.academic.integridad(parametros.texto, parametros.fuentes || []), ok),
        aw("generate_study_report", "Informe Word de aprendizaje con datos reales.", objeto(),
          async ({ deps, userId }) => {
            const resumen = deps.academic.analytics.resumen(userId);
            const doc = deps.productivity.reportes.word(userId, "aprendizaje");
            return { ...doc, ok: true, resumen };
          }, (r) => Boolean(r?.ok && r?.base64), { riesgo: "WRITE", offline: false, dependencia: "OOXML local" }),
        aw("list_habits", "Hábitos activos con rachas reales.", objeto(),
          async ({ deps, userId }) => ({ ok: true, habitos: deps.wellness.habitos.listar(userId) }),
          (r) => Boolean(r?.ok && Array.isArray(r?.habitos))),
        aw("record_habit", "Registra un hábito en una fecha.", objeto({ id: entero(1, 2_000_000_000), fecha: cadena(20), valor: numero(0, 1000) }, ["id"]),
          async ({ deps, userId, parametros }) => deps.wellness.habitos.registrar(userId, parametros.id, parametros), escrito,
          { riesgo: "WRITE", aprobacion: false, efectos: ["INSERT habit_logs"] }),
        aw("record_sleep", "Registra descanso autodeclarado.", objeto({ inicio: cadena(30), fin: cadena(30), calidad: cadena(40) }, ["inicio", "fin"]),
          async ({ deps, userId, parametros }) => deps.wellness.sueno.registrar(userId, parametros), escrito,
          { riesgo: "WRITE", aprobacion: false, efectos: ["INSERT sleep_logs"] }),
        aw("get_sleep_summary", "Promedio de sueño registrado con fórmula.", objeto(),
          async ({ deps, userId }) => deps.wellness.sueno.resumen(userId), ok),
        aw("record_activity", "Registra actividad declarada manualmente.", objeto({ tipo: cadena(80), minutos: entero(1, 1440), distancia: numero(0, 1000) }, ["tipo"]),
          async ({ deps, userId, parametros }) => deps.wellness.actividad.registrar(userId, parametros), escrito,
          { riesgo: "WRITE", aprobacion: false, efectos: ["INSERT activity_logs"] }),
        aw("get_activity_summary", "Indicadores de activity declarada.", objeto(),
          async ({ deps, userId }) => deps.wellness.actividad.resumen(userId), ok),
        aw("create_journal_entry", "Registra ánimo autodeclarado o nota breve.", objeto({ score: entero(1, 5), texto: cadena(3000) }),
          async ({ deps, userId, parametros }) => deps.wellness.diario.registrar(userId, parametros), escrito,
          { riesgo: "WRITE", aprobacion: false, efectos: ["INSERT moods"] }),
        aw("start_breathing_session", "Inicia respiración con patrón real.", objeto({ patron: { type: "string", enum: ["4-4-4", "4-4-6", "5-5"] }, ciclos: entero(1, 20) }),
          async ({ deps, userId, parametros }) => deps.wellness.respiracion.iniciar(userId, parametros), escrito,
          { riesgo: "WRITE", aprobacion: false, efectos: ["INSERT breathing_sessions"] }),
        aw("get_wellness_summary", "Indicadores descriptivos de bienestar.", objeto(),
          async ({ deps, userId }) => deps.wellness.analytics.resumen(userId), ok),
        aw("get_biometrics_status", "Estado de biometría experimental; sin datos ficticios.", objeto({ muestras: entero(0, 100000), duracionMs: entero(0, 600000) }),
          async ({ deps, parametros }) => deps.wellness.biometria.estado({ ...parametros, señal: null }), (r) => Boolean(r?.estado && r?.etiqueta)),
        aw("get_personal_goals", "Objetivos y rutinas del acompañamiento.", objeto(),
          async ({ deps, userId }) => deps.companion.resumen(userId), ok),
        aw("get_spiritual_reading", "Reflexión voluntaria sin citas inventadas.", objeto({ tema: cadena(40) }),
          async ({ deps, parametros }) => deps.companion.espiritual.lectura({ tema: parametros.tema || "paz" }), (r) => Boolean(r?.ok && r?.citaBiblica === null)),
        aw("generate_wellness_report", "Informe Word de bienestar con datos registrados.", objeto(),
          async ({ deps, userId }) => {
            const resumen = deps.wellness.analytics.resumen(userId);
            const doc = deps.productivity.reportes.word(userId, "bienestar");
            return { ...doc, ok: true, resumen };
          }, (r) => Boolean(r?.ok && r?.base64), { riesgo: "WRITE", offline: false, dependencia: "OOXML local" })
      ];
    })(),

    ...(() => {
      const con = (nombre, descripcion, parametros, ejecutar, verificar, opciones = {}) => definir({
        nombre, descripcion, categoria: "conexiones", disponible: Boolean(base.connectors),
        parametros, ejecutar, verificar, riesgo: "READ_ONLY", aprobacion: false, offline: true, ...opciones
      });
      const ok = (r) => Boolean(r?.ok || r?.estado);
      return [
        con("list_connectors", "Lista conectores con estado real sin probar servicios externos.", objeto(),
          async ({ deps }) => ({ ok: true, conectores: deps.connectors.registry.listar(), resumen: deps.connectors.registry.resumen() }),
          (r) => Boolean(r?.ok && Array.isArray(r?.conectores))),
        con("get_connector_status", "Estado real de un conector registrado.", objeto({ id: cadena(60) }, ["id"]),
          async ({ deps, parametros }) => deps.connectors.registry.obtener(parametros.id) || { ok: false, motivo: "Conector no registrado" }, ok),
        con("get_provider_capabilities", "Capacidades declaradas por proveedor, sin asumir soporte.", objeto({ proveedor: cadena(60) }, ["proveedor"]),
          async ({ deps, parametros }) => ({ ok: true, capacidades: deps.connectors.capabilities.paraProveedor(parametros.proveedor) }),
          (r) => Boolean(r?.ok && Array.isArray(r?.capacidades))),
        con("get_available_ai_models", "Proveedores de IA disponibles por configuración.", objeto(),
          async ({ deps }) => ({ ok: true, proveedores: deps.connectors.registry.listar().filter((c) => c.categoria === "ia" || c.categoria === "ia-local") }),
          (r) => Boolean(r?.ok && Array.isArray(r?.proveedores))),
        con("get_provider_diagnostics", "Diagnóstico de selección y fallos de conectores.", objeto(),
          async ({ deps }) => deps.connectors.estado(), ok),
        con("select_preferred_provider", "Calcula el proveedor recomendado sin cambiar preferencias.", objeto({ tarea: cadena(60), datos: { type: "string", enum: ["PUBLICA", "PERSONAL", "PRIVADA", "SENSIBLE", "SECRETA"] } }),
          async ({ deps, parametros }) => deps.connectors.ruta({ tarea: parametros.tarea || "TEXT_GENERATION", datos: parametros.datos || "PUBLICA" }), ok),
        con("get_provider_usage", "Solicitudes y tokens informados por proveedor.", objeto({ proveedor: cadena(60) }),
          async ({ deps, parametros }) => deps.connectors.usage.estado(parametros.proveedor || "local-rules"), ok),
        con("get_local_ai_status", "Estado de motores locales sin instalar ni descargar.", objeto(),
          async ({ deps }) => deps.connectors.local(), ok),
        con("get_local_ocr_status", "Estado del OCR local: NO_DISPONIBLE sin motor verificado.", objeto(),
          async ({ deps }) => deps.connectors.local().ocr, ok),
        con("get_local_voice_status", "Estado de voz local: NO_DISPONIBLE sin motor verificado.", objeto(),
          async ({ deps }) => deps.connectors.local().voz, ok)
      ];
    })()
  ];

  const mapa = new Map(definiciones.map((h) => [h.nombre, h]));
  mapa.defaults = base;
  return mapa;
}

export function declaracionesGemini(registro, rol = "usuario") {
  return [...registro.values()]
    .filter((h) => h.disponible && h.roles.includes(rol))
    .map((h) => ({
      name: h.nombre,
      description: String(h.descripcion || "").slice(0, 1024),
      parameters: {
        type: "object",
        properties: h.parametros?.properties || {},
        required: h.parametros?.required || []
      }
    }));
}
