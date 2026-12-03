// Orquestador del Intelligence Core. Compone módulos existentes; no ejecuta
// comandos arbitrarios ni decide sus propios permisos.
import { LIMITES } from "./config.mjs";
import { declaracionesGemini } from "./tool-registry.mjs";
import { validarLlamadas } from "./validator.mjs";
import { seleccionarHerramientas, claveGemini } from "./provider-adapter.mjs";
import { crearPlan, planLocal } from "./planner.mjs";
import { ejecutarPlan, firmaParametros } from "./executor.mjs";
import { construirContexto } from "./context.mjs";

export function debeOrquestar(mensaje = "") {
  const texto = String(mensaje).toLowerCase().trim();
  if (/^(plan|orquesta|intelligence|coordin[ae]):/.test(texto)) return true;
  const verbos = /(clima|sismo|noticias|tarea|recordatorio|program|informe|word|excel|powerpoint|presentaci[oó]n|estado del sistema|mis metas|repaso|vulnerabilidades)/.test(texto);
  const union = /\s(y|luego|despu[eé]s|adem[aá]s|tambie[ée]n|con)\s/.test(texto);
  return verbos && union;
}

function resumenDe(resultado) {
  const lineas = [];
  const documentos = [];
  for (const [id, r] of Object.entries(resultado.resultados || {})) {
    if (r.estado === "COMPLETED") {
      const datos = r.resultado || {};
      if (datos.base64) {
        documentos.push({ nombre: datos.nombre, mime: datos.mime, base64: datos.base64 });
        lineas.push(`Ya tienes el documento ${datos.nombre} listo para descargar.`);
      } else if (datos.fuente) {
        lineas.push(`Consulté ${r.herramienta}: los datos vienen de ${datos.fuente}.`);
      } else if (datos.persistido) {
        lineas.push(`Guardé el registro con id ${datos.id}.`);
      } else {
        lineas.push(`Listo: ${r.herramienta} terminó sin incidencias.`);
      }
    } else if (r.estado === "AWAITING_APPROVAL") {
      lineas.push(`${r.herramienta}: esperando tu autorización.`);
    } else if (r.estado === "FAILED") {
      // El mensaje del ejecutor ya empieza por el nombre de la herramienta (antes salía «undefined: get_weather: …»).
      lineas.push(r.toolsError && r.resultado?.error ? `${r.resultado.error}.` : `${r.herramienta}: no se pudo verificar.`);
    } else if (r.estado === "CANCELLED") {
      lineas.push(`${r.herramienta}: cancelado; no dejó efectos.`);
    } else if (r.estado === "TIMEOUT") {
      lineas.push(`${r.herramienta}: agotó el tiempo (consulta sin efectos).`);
    } else if (r.estado === "UNKNOWN_OUTCOME") {
      lineas.push(`${r.herramienta}: se interrumpió y no puedo confirmar si se aplicó${r.posiblesEfectos?.length ? ` (posible: ${r.posiblesEfectos.join(", ")})` : ""}. No lo repetiré sin tu orden.`);
    } else if (r.estado === "BLOCKED") {
      lineas.push(`${r.herramienta}: no se ejecutó porque un paso previo no se completó.`);
    }
  }
  if (resultado.efectos?.length) lineas.push(`Efectos realizados: ${resultado.efectos.join(", ")}.`);
  if (!lineas.length) lineas.push("No pude completar ninguna acción; no inventaré un resultado.");
  return { texto: lineas.join(" "), documentos };
}

const VIGENCIA_APROBACION_MS = 10 * 60_000;

export function crearOrquestador({ registro, bus, limites = LIMITES, deps = {}, fetchImpl = fetch, ahoraMs = () => Date.now() } = {}) {
  // clave "stepId:firma" → vencimiento. La firma incluye usuario, herramienta y parámetros.
  const aprobaciones = new Map();
  const idempotencia = new Map();
  // firma → vencimiento. Sin esto la memoria crecía con cada escritura y repetir la misma tarea días
  // después se omitía («SKIPPED») aunque el usuario la autorizara (12.4, prueba SSE prolongada).
  const vencenIdempotencia = new Map();
  const planes = new Map();
  // Planes que terminaron esperando autorización: solo se aprueba lo que el servidor pidió.
  const solicitadas = new Map();

  function purgar() {
    const t = ahoraMs();
    for (const [k, vence] of aprobaciones) if (vence <= t) aprobaciones.delete(k);
    for (const [k, s] of solicitadas) if (s.vence <= t) solicitadas.delete(k);
    for (const [k, vence] of vencenIdempotencia) if (vence <= t) { vencenIdempotencia.delete(k); idempotencia.delete(k); }
  }

  function aprobar(planId, stepId, firma, userId) {
    purgar();
    const s = solicitadas.get(planId);
    const clave = `${stepId}:${firma}`;
    if (!s || String(s.userId) !== String(userId) || !s.claves.has(clave)) return false;
    s.claves.delete(clave);
    s.aprobadas.add(clave);
    aprobaciones.set(clave, ahoraMs() + VIGENCIA_APROBACION_MS);
    return true;
  }

  function cancelar(planId, userId) {
    purgar(); // una espera caducada ya no se cancela ni emite evento
    const entrada = planes.get(planId);
    const espera = solicitadas.get(planId);
    let ok = false;
    if (entrada && String(entrada.userId) === String(userId)) { entrada.control.abort(); ok = true; }
    // Cancelar un plan en espera de autorización anula lo pendiente y lo ya autorizado (no reutilizable), y emite el
    // evento terminal una sola vez (la entrada se borra). Si aún se ejecutaba, el ejecutor emite plan.cancelled.
    if (espera && String(espera.userId) === String(userId)) {
      solicitadas.delete(planId);
      for (const clave of espera.aprobadas) aprobaciones.delete(clave);
      if (!entrada) bus?.emitir(userId, "plan.cancelled", { estado: "CANCELLED", mensaje: "Plan cancelado", datos: { planId, efectos: [], enEspera: true } });
      ok = true;
    }
    return ok;
  }

  async function procesar({
    mensaje, usuario, rol = "usuario", prefs = {}, modulo = "Panel Principal",
    historial = [], memoria = [], estado = "idle", permitirIA = true,
    apiKey = claveGemini(), senal = null, vigente = null
  } = {}) {
    const userId = usuario?.id;
    if (!userId) return { ok: false, error: "Sesión requerida", codigo: "SIN_SESION" };
    const contexto = construirContexto({ mensaje, historial, memoria, prefs, modulo, estado });
    const control = new AbortController();
    const abortarPorSenal = () => control.abort();
    if (senal) {
      if (senal.aborted) control.abort();
      else senal.addEventListener("abort", abortarPorSenal, { once: true });
    }
    const declaraciones = declaracionesGemini(registro, rol);
    let propuestas = [];
    let modo = "LOCAL";
    let proveedor = "nucleo-local";
    let estadoIA = "NO_CONSULTADO";
    let errorIA = "";

    // SOLO_LOCAL / SIN_IA_EXTERNA: el contexto (memoria, historial) no sale hacia Gemini.
    if (permitirIA && !["SOLO_LOCAL", "SIN_IA_EXTERNA"].includes(prefs.aiMode) && apiKey && declaraciones.length) {
      const propuestaIA = await seleccionarHerramientas({
        mensaje, declaraciones, contexto: contexto.bloque, historial: contexto.historialUsado,
        fetchImpl, apiKey, senal: control.signal
      });
      estadoIA = propuestaIA.estado;
      if (propuestaIA.ok) {
        proveedor = "gemini";
        const validadas = validarLlamadas(
          propuestaIA.llamadas.map((l) => ({ name: l.name, args: l.args })),
          registro, { rol, maximo: limites.maxLlamadas }
        );
        propuestas = validadas.aceptadas;
        if (validadas.rechazadas.length) estadoIA = "LLAMADAS_RECHAZADAS";
      } else {
        errorIA = propuestaIA.error;
      }
    }

    if (!propuestas.length) {
      const local = planLocal({ objetivo: mensaje, registro, rol, limites });
      propuestas = local.plan.pasos.map((p) => ({ id: p.herramienta, parametros: p.parametros, dependsOn: p.dependsOn }));
      modo = estadoIA === "NO_CONSULTADO" ? "LOCAL" : "FALLBACK_LOCAL";
      if (local.aclaraciones?.length) {
        return { ok: false, codigo: "ACLARACION_REQUERIDA", error: local.aclaraciones.join(" "), modo, proveedor, estadoIA };
      }
    }

    const vistas = new Set();
    const unicas = propuestas.filter((p) => {
      const clave = `${p.id}:${firmaParametros(userId, p.id, p.parametros)}`;
      if (vistas.has(clave)) return false;
      vistas.add(clave);
      return true;
    });

    const { plan, validacion } = crearPlan({
      objetivo: mensaje, llamadas: unicas, registro, rol, limites
    });
    if (!validacion.ok) {
      return { ok: false, error: validacion.errores.join("; "), codigo: "PLAN_INVALIDO", plan, modo, proveedor };
    }
    // Lo que propone el modelo puede venir de datos inyectados: toda escritura pide autorización.
    if (proveedor === "gemini") {
      for (const p of plan.pasos) if (p.riesgo !== "READ_ONLY") p.aprobacionRequerida = true;
    }
    purgar();
    plan.userId = userId;
    planes.set(plan.id, { userId, control });
    bus?.emitir(userId, "plan.created", {
      estado: "CREATED", mensaje: `Plan ${plan.id}`, datos: { planId: plan.id, pasos: plan.pasos.length, modo }
    });

    const resultado = await ejecutarPlan({
      plan, registro, rol, userId, limites,
      deps: { ...deps, all: deps.all, get: deps.get, run: deps.run, ahora: deps.ahora },
      bus, senal: control.signal, aprobaciones, idempotencia, vigente
    });
    planes.delete(plan.id);
    // Misma vigencia que una aprobación: cubre el reenvío tras autorizar y el doble envío.
    for (const k of idempotencia.keys()) if (!vencenIdempotencia.has(k)) vencenIdempotencia.set(k, ahoraMs() + VIGENCIA_APROBACION_MS);
    if (senal) senal.removeEventListener("abort", abortarPorSenal);
    const pedidas = Object.entries(resultado.resultados || {})
      .filter(([, r]) => r.estado === "AWAITING_APPROVAL").map(([id, r]) => `${id}:${r.firma}`);
    if (pedidas.length) solicitadas.set(plan.id, { userId, claves: new Set(pedidas), aprobadas: new Set(), vence: ahoraMs() + VIGENCIA_APROBACION_MS });
    const resumen = resumenDe(resultado);
    if (deps.auditar) {
      try {
        deps.auditar(userId, "intelligence_plan", { planId: plan.id, estado: resultado.estado, herramientas: Object.keys(resultado.resultados || {}), proveedor });
      } catch {}
    }
    return {
      ok: resultado.estado === "COMPLETED",
      plan, estado: resultado.estado, resultados: resultado.resultados,
      errores: resultado.errores, efectos: resultado.efectos,
      metricas: resultado.metricas, respuesta: resumen.texto, documentos: resumen.documentos,
      modo, proveedor, estadoIA, errorIA, contexto: contexto.resumen
    };
  }

  return { procesar, aprobar, cancelar, planes, aprobaciones };
}
