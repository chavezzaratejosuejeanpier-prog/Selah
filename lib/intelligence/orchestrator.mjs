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
        lineas.push(`${r.herramienta}: documento ${datos.nombre} generado y verificado.`);
      } else if (datos.fuente) {
        lineas.push(`${r.herramienta}: dato verificado de ${datos.fuente}.`);
      } else if (datos.persistido) {
        lineas.push(`${r.herramienta}: registrado y verificado (id ${datos.id}).`);
      } else {
        lineas.push(`${r.herramienta}: completado.`);
      }
    } else if (r.estado === "AWAITING_APPROVAL") {
      lineas.push(`${r.herramienta}: esperando tu autorización.`);
    } else if (r.estado === "FAILED") {
      lineas.push(`${r.herramienta}: ${r.toolsError ? r.resultado?.error : "no se pudo verificar"}.`);
    } else if (r.estado === "CANCELLED") {
      lineas.push(`${r.herramienta}: cancelado antes de ejecutarse.`);
    }
  }
  if (resultado.efectos?.length) lineas.push(`Efectos realizados: ${resultado.efectos.join(", ")}.`);
  if (!lineas.length) lineas.push("No pude completar ninguna acción; no inventaré un resultado.");
  return { texto: lineas.join(" "), documentos };
}

export function crearOrquestador({ registro, bus, limites = LIMITES, deps = {}, fetchImpl = fetch } = {}) {
  const aprobaciones = new Set();
  const idempotencia = new Map();
  const planes = new Map();

  function aprobar(planId, stepId, firma, userId) {
    const plan = planes.get(planId);
    if (!plan || String(plan.userId) !== String(userId)) return false;
    aprobaciones.add(`${stepId}:${firma}`);
    return true;
  }

  function cancelar(planId, userId) {
    const entrada = planes.get(planId);
    if (!entrada || String(entrada.userId) !== String(userId)) return false;
    entrada.control.abort();
    return true;
  }

  async function procesar({
    mensaje, usuario, rol = "usuario", prefs = {}, modulo = "Panel Principal",
    historial = [], memoria = [], estado = "idle", permitirIA = true,
    apiKey = claveGemini(), senal = null
  } = {}) {
    const userId = usuario?.id;
    if (!userId) return { ok: false, error: "Sesión requerida", codigo: "SIN_SESION" };
    const contexto = construirContexto({ mensaje, historial, memoria, prefs, modulo, estado });
    const control = new AbortController();
    if (senal) {
      if (senal.aborted) control.abort();
      else senal.addEventListener("abort", () => control.abort(), { once: true });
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
    plan.userId = userId;
    planes.set(plan.id, { userId, control });
    bus?.emitir(userId, "plan.created", {
      estado: "CREATED", mensaje: `Plan ${plan.id}`, datos: { planId: plan.id, pasos: plan.pasos.length, modo }
    });

    const resultado = await ejecutarPlan({
      plan, registro, rol, userId, limites,
      deps: { ...deps, all: deps.all, get: deps.get, run: deps.run, ahora: deps.ahora },
      bus, senal: control.signal, aprobaciones, idempotencia
    });
    planes.delete(plan.id);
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
