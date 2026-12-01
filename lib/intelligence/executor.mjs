// Motor de ejecución de planes: valida, autoriza, ejecuta, verifica y audita.
import crypto from "node:crypto";
import { LIMITES, ESTADOS_PASO } from "./config.mjs";
import { validarPlan, validarParametros } from "./validator.mjs";
import { nivelesDe } from "./planner.mjs";
import { clasificarFallo, decidirRecuperacion } from "./recovery.mjs";
import { verificarCon } from "./verifier.mjs";

export function firmaParametros(userId, herramienta, parametros) {
  const canonico = JSON.stringify(parametros, Object.keys(parametros || {}).sort());
  return crypto.createHash("sha256").update(`${userId}|${herramienta}|${canonico}`).digest("hex");
}

function sustituir(valor, resultados) {
  if (typeof valor === "string") {
    return valor.replace(/\{\{step-(\d+)\}\}/g, (_, n) => {
      const r = resultados.get(`step-${n}`);
      if (!r) return "[sin dato]";
      const texto = typeof r.resultado === "string" ? r.resultado : JSON.stringify(r.resultado?.resultado || r.resultado || {});
      return String(texto).slice(0, 2000);
    });
  }
  if (Array.isArray(valor)) return valor.map((v) => sustituir(v, resultados));
  if (valor && typeof valor === "object") {
    const salida = {};
    for (const [k, v] of Object.entries(valor)) salida[k] = sustituir(v, resultados);
    return salida;
  }
  return valor;
}

export async function ejecutarPlan({
  plan, registro, rol = "usuario", userId, limites = LIMITES,
  deps = {}, bus = null, senal = null, aprobaciones = new Set(), idempotencia = new Map()
} = {}) {
  const inicio = Date.now();
  const validacion = validarPlan(plan, registro, { limites, rol });
  if (!validacion.ok) {
    return { estado: "FAILED", plan, resultados: {}, errores: validacion.errores, metricas: { duracionMs: 0 } };
  }
  plan.estado = "RUNNING";
  bus?.emitir(userId, "plan.started", { estado: "RUNNING", mensaje: plan.objetivo, datos: { planId: plan.id, pasos: plan.pasos.length } });

  const resultados = new Map();
  const errores = [];
  const efectos = [];
  let cancelado = false;
  const metricas = { duracionMs: 0, herramientas: 0, exitosas: 0, fallidas: 0, cancelaciones: 0, aprobaciones: 0 };
  let pendienteAprobacion = false;

  const combinarSenal = (extra, timeoutMs) => {
    const control = new AbortController();
    const temporizador = setTimeout(() => control.abort(), Math.min(
      timeoutMs || limites.timeoutHerramientaMs,
      limites.timeoutHerramientaMs,
      limites.timeoutPlanMs
    ));
    const senales = [control.signal];
    if (senal) senales.push(senal);
    const combinada = typeof AbortSignal?.any === "function" ? AbortSignal.any(senales) : control.signal;
    return { senal: combinada, limpiar: () => clearTimeout(temporizador) };
  };

  async function ejecutarPaso(paso) {
    const herramienta = registro.get(paso.herramienta);
    const bloqueo = (paso.dependsOn || []).find((d) => !["COMPLETED", "SKIPPED"].includes(resultados.get(d)?.estado));
    if (bloqueo) {
      paso.estado = "BLOCKED";
      resultados.set(paso.id, { estado: "BLOCKED", herramienta: herramienta.nombre, resultado: { ok: false, error: `Depende de ${bloqueo}, que no se completó` } });
      return resultados.get(paso.id);
    }
    const parametros = sustituir(paso.parametros || {}, resultados);
    // Los {{step-n}} traen datos externos: se revalidan contra el esquema antes de ejecutar.
    const revalidacion = validarParametros(herramienta, parametros);
    if (!revalidacion.ok) {
      paso.estado = "FAILED";
      const mensaje = `${herramienta.nombre}: parámetros inválidos tras sustituir resultados (${revalidacion.errores.join("; ")})`;
      errores.push({ stepId: paso.id, herramienta: herramienta.nombre, tipo: "NO_RECUPERABLE", decision: "BLOQUEAR", mensaje });
      resultados.set(paso.id, { estado: "FAILED", toolsError: true, resultado: { ok: false, error: mensaje } });
      return resultados.get(paso.id);
    }
    const firma = firmaParametros(userId, herramienta.nombre, parametros);
    const depsEfectivos = { ...(registro.defaults || {}), ...deps };
    const contexto = { userId, rol, parametros, deps: depsEfectivos, firma, planId: plan.id };

    const claveAprobacion = `${paso.id}:${firma}`;
    if (paso.aprobacionRequerida && !aprobaciones.has(claveAprobacion)) {
      paso.estado = ESTADOS_PASO[2];
      pendienteAprobacion = true;
      metricas.aprobaciones++;
      bus?.emitir(userId, "approval.required", {
        estado: paso.estado, mensaje: `Se requiere autorización para ${herramienta.nombre}`,
        datos: { planId: plan.id, stepId: paso.id, herramienta: herramienta.nombre, firma }
      });
      resultados.set(paso.id, { estado: "AWAITING_APPROVAL", herramienta: herramienta.nombre, firma });
      return resultados.get(paso.id);
    }
    // Una aprobación autoriza una sola ejecución.
    if (paso.aprobacionRequerida) aprobaciones.delete(claveAprobacion);

    if (herramienta.riesgo !== "READ_ONLY") {
      if (idempotencia.has(firma)) {
        paso.estado = "SKIPPED";
        resultados.set(paso.id, { estado: "SKIPPED", motivo: "Ya ejecutado con los mismos parámetros", resultado: idempotencia.get(firma) });
        bus?.emitir(userId, "step.completed", { estado: "SKIPPED", mensaje: `Paso ${paso.id} omitido (idempotente)`, datos: { planId: plan.id, stepId: paso.id } });
        return resultados.get(paso.id);
      }
    }

    paso.estado = "RUNNING";
    bus?.emitir(userId, "step.started", { estado: "RUNNING", mensaje: `Ejecutando ${herramienta.nombre}`, datos: { planId: plan.id, stepId: paso.id } });
    const { senal: senalPaso, limpiar } = combinarSenal(senal, herramienta.timeoutMs);
    metricas.herramientas++;
    try {
      if (!herramienta.disponible) throw new Error("Herramienta no disponible");
      const salida = await Promise.race([
        herramienta.ejecutar({ ...contexto, senal: senalPaso }),
        new Promise((_, rechazar) => {
          if (senalPaso.aborted) return rechazar(Object.assign(new Error("Operación cancelada"), { name: "AbortError" }));
          senalPaso.addEventListener("abort", () => rechazar(Object.assign(new Error("Operación cancelada o agotó el tiempo"), { name: "AbortError" })), { once: true });
        })
      ]);
      const verificado = verificarCon(salida, contexto, herramienta.verificar);
      const resultado = {
        estado: verificado ? "COMPLETED" : "FAILED",
        herramienta: herramienta.nombre,
        verificado,
        resultado: salida,
        fuente: salida?.fuente || "local"
      };
      paso.estado = resultado.estado;
      resultados.set(paso.id, resultado);
      if (verificado) {
        metricas.exitosas++;
        if (herramienta.riesgo !== "READ_ONLY") idempotencia.set(firma, salida);
        if (herramienta.efectos?.length) efectos.push(...herramienta.efectos);
        bus?.emitir(userId, "step.completed", { estado: "COMPLETED", mensaje: `${herramienta.nombre}: verificado`, datos: { planId: plan.id, stepId: paso.id, fuente: resultado.fuente } });
      } else {
        metricas.fallidas++;
        bus?.emitir(userId, "step.failed", { estado: "FAILED", mensaje: `${herramienta.nombre}: resultado no verificado`, datos: { planId: plan.id, stepId: paso.id } });
      }
      return resultado;
    } catch (error) {
      if (senal?.aborted) {
        cancelado = true;
        paso.estado = "CANCELLED";
        metricas.cancelaciones++;
        const r = { estado: "CANCELLED", resultado: { ok: false, error: "Cancelada por el usuario" } };
        resultados.set(paso.id, r);
        bus?.emitir(userId, "step.cancelled", { estado: "CANCELLED", mensaje: `Paso ${paso.id} cancelado`, datos: { planId: plan.id, stepId: paso.id } });
        return r;
      }
      const fallo = clasificarFallo(error, { disponible: herramienta.disponible });
      const decision = decidirRecuperacion({ fallo, paso, reintentos: paso.intentos || 0, limites });
      paso.intentos = (paso.intentos || 0) + 1;
      metricas.fallidas++;
      const mensaje = `${herramienta.nombre}: ${fallo.detalle}`;
      errores.push({ stepId: paso.id, herramienta: herramienta.nombre, tipo: fallo.tipo, decision: decision.accion, mensaje });
      bus?.emitir(userId, "step.failed", { estado: "FAILED", mensaje, datos: { planId: plan.id, stepId: paso.id, tipo: fallo.tipo } });
      if (decision.accion === "REINTENTAR" && paso.intentos <= (limites.reintentosSoloLectura || 1)) {
        return ejecutarPaso(paso);
      }
      paso.estado = fallo.tipo === "REQUIERE_AUTORIZACION" ? "AWAITING_APPROVAL" : "FAILED";
      resultados.set(paso.id, { estado: paso.estado, toolsError: true, resultado: { ok: false, error: mensaje } });
      return resultados.get(paso.id);
    } finally {
      limpiar();
    }
  }

  const niveles = nivelesDe(plan);
  for (const nivel of niveles) {
    if (senal?.aborted) break;
    const lectura = nivel.filter((p) => registro.get(p.herramienta)?.riesgo === "READ_ONLY");
    const escritura = nivel.filter((p) => registro.get(p.herramienta)?.riesgo !== "READ_ONLY");
    const paralelos = lectura.slice(0, limites.maxParalelas);
    await Promise.all(paralelos.map(ejecutarPaso));
    for (const paso of lectura.slice(limites.maxParalelas)) await ejecutarPaso(paso);
    for (const paso of escritura) {
      if (senal?.aborted) break;
      const r = await ejecutarPaso(paso);
      if (r?.estado === "AWAITING_APPROVAL") pendienteAprobacion = true;
    }
  }

  if (senal?.aborted || cancelado) {
    for (const paso of plan.pasos) {
      if (!["COMPLETED", "FAILED", "SKIPPED"].includes(paso.estado)) {
        paso.estado = "CANCELLED";
        metricas.cancelaciones++;
      }
    }
    plan.estado = "CANCELLED";
    bus?.emitir(userId, "plan.cancelled", { estado: "CANCELLED", mensaje: "Plan cancelado", datos: { planId: plan.id, efectos } });
  } else if (pendienteAprobacion) {
    plan.estado = "AWAITING_APPROVAL";
  } else if (errores.length) {
    plan.estado = "FAILED";
    bus?.emitir(userId, "plan.failed", { estado: "FAILED", mensaje: "El plan terminó con errores", datos: { planId: plan.id, errores: errores.slice(0, 5) } });
  } else {
    plan.estado = "COMPLETED";
    bus?.emitir(userId, "plan.completed", {
      estado: "COMPLETED", progreso: 100, mensaje: "Plan completado",
      datos: { planId: plan.id, verificadas: metricas.exitosas, efectos }
    });
  }

  metricas.duracionMs = Date.now() - inicio;
  for (const paso of plan.pasos) {
    if (paso.estado === "PENDING" || paso.estado === "READY") paso.estado = "BLOCKED";
  }
  return {
    estado: plan.estado, plan, resultados: Object.fromEntries(resultados), errores, efectos,
    metricas, requiereAprobacion: pendienteAprobacion
  };
}
