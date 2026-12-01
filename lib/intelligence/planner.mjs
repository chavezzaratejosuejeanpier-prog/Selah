// Planificador estructurado. Convierte propuestas validadas o un objetivo en
// pasos con dependencias, sin ejecutar nada y sin superar los límites.
import { LIMITES, ESTADOS_PASO } from "./config.mjs";
import { validarPlan } from "./validator.mjs";

function paso(indice, id, herramienta, parametros = {}, dependsOn = [], registro = new Map()) {
  const def = registro.get(id === herramienta ? herramienta : herramienta) || registro.get(herramienta) || {};
  return {
    id: `step-${indice}`,
    herramienta,
    parametros,
    dependsOn,
    riesgo: def.riesgo || "READ_ONLY",
    aprobacionRequerida: Boolean(def.aprobacion),
    estado: ESTADOS_PASO[0],
    intentos: 0
  };
}

export function crearPlan({ objetivo, llamadas = [], registro, rol = "usuario", limites = LIMITES, ahoraMs = Date.now(), idPlan = null } = {}) {
  const pasos = llamadas.slice(0, limites.maxPasos).map((llamada, i) =>
    paso(i + 1, llamada.id, llamada.id, llamada.parametros || {}, llamada.dependsOn || [], registro)
  );
  const plan = {
    id: idPlan || `plan-${globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)}`,
    objetivo: String(objetivo || "").slice(0, 500),
    creado: new Date(ahoraMs).toISOString(),
    estado: "CREATED",
    timeoutMs: limites.timeoutPlanMs,
    pasos
  };
  const validacion = validarPlan(plan, registro, { limites, rol });
  return { plan, validacion };
}

/** Plan determinista sin IA: útil como fallback y para pruebas de la feria. */
export function planLocal({ objetivo, registro, rol = "usuario", limites = LIMITES, ahoraMs = Date.now(), idPlan = null } = {}) {
  const texto = String(objetivo || "").toLowerCase();
  const llamadas = [];
  const aclaraciones = [];
  const $ = (n) => `{{step-${n}}}`;

  if (/clima|lluvia|temperatura|pronóstico|pronostico/.test(texto)) llamadas.push({ id: "get_weather", parametros: {} });
  if (/sismo|terremoto|temblor/.test(texto)) llamadas.push({ id: "get_earthquakes", parametros: { min: "4.5" } });
  if (/tsunami|maremoto/.test(texto)) llamadas.push({ id: "get_tsunami_alerts", parametros: {} });
  if (/noticias|titulares/.test(texto)) llamadas.push({ id: "get_news", parametros: { limite: 8 } });

  // Solo «tarea/pendiente para|de|: X» crea; «mis tareas…» es una consulta (12.4: antes creaba una tarea con todo el texto).
  const pedidoTarea = String(objetivo).match(/(?:tarea|pendiente)\s*(?::|para\b|de\b)\s*(.*)$/i);
  if (pedidoTarea) {
    const titulo = pedidoTarea[1].replace(/[.]$/, "").trim().slice(0, 160);
    if (titulo.length >= 3) llamadas.push({ id: "create_task", parametros: { titulo } });
    else aclaraciones.push("No entendí el título de la tarea. ¿Cuál es la tarea?");
  } else if (/\b(?:crea|crear|agrega|añade|anota|nueva)\b[^.]*\b(?:tarea|pendiente)/.test(texto)) {
    aclaraciones.push("No entendí el título de la tarea. ¿Cuál es la tarea?");
  }

  if (/recuerda que|recuérdame que/.test(texto)) {
    const valor = String(objetivo).replace(/^.*?recu[eé]rdame que\s*/i, "").replace(/^recuerda que\s*/i, "").trim().slice(0, 240);
    if (valor.length >= 3) llamadas.push({ id: "save_memory", parametros: { texto: valor } });
  }

  if (/program|recordatorio|aviso|mañana/.test(texto)) {
    const hora = String(objetivo).match(/\b([01]\d|2[0-3]):([0-5]\d)\b/);
    if (hora) {
      llamadas.push({ id: "create_schedule", parametros: {
        nombre: "Recordatorio de SELAH", hora: hora[0], accion: "texto", mensaje: "Revisa el informe preparado."
      } });
    } else {
      aclaraciones.push("¿A qué hora deseas el recordatorio? Formato HH:MM.");
    }
  }

  if (/word|docx|informe|documento/.test(texto) && llamadas.length) {
    const indices = llamadas.map((_, i) => i + 1);
    llamadas.push({
      id: "generate_word",
      parametros: { titulo: "Informe SELAH", lineas: indices.slice(0, 4).map((n) => `Resultado paso ${n}: ${$(n)}`) },
      dependsOn: indices.slice(0, 4).map((n) => `step-${n}`)
    });
  }
  if (/excel|xlsx/.test(texto)) llamadas.push({ id: "generate_excel", parametros: { titulo: "Datos SELAH", lineas: [] } });
  if (/presentación|presentacion|pptx/.test(texto)) llamadas.push({ id: "generate_powerpoint", parametros: { titulo: "SELAH", lineas: [] } });
  if (/estado del sistema|estado de selah/.test(texto) && rol === "admin") llamadas.push({ id: "get_system_status", parametros: {} });
  if (/aplicaciones disponibles/.test(texto)) llamadas.push({ id: "list_available_apps", parametros: {} });
  if (/abre la calculadora/.test(texto)) llamadas.push({ id: "open_application", parametros: { id: "calc" } });
  if (/mis tareas|listar tareas/.test(texto)) llamadas.push({ id: "list_tasks", parametros: { limite: 20 } });
  if (/mis metas/.test(texto)) llamadas.push({ id: "get_user_goals", parametros: {} });
  if (/progreso académico|progreso academico|repaso/.test(texto)) llamadas.push({ id: "get_study_progress", parametros: {} });
  if (/Seguridad|amenazas|vulnerabilidades/.test(texto)) llamadas.push({ id: "get_security_alerts", parametros: { limite: 20 } });

  const permitidas = llamadas.filter((l) => {
    const h = registro.get(l.id);
    return h?.disponible && h.roles.includes(rol);
  });
  const { plan, validacion } = crearPlan({ objetivo, llamadas: permitidas, registro, rol, limites, ahoraMs, idPlan });
  return { plan, validacion, aclaraciones, modo: "LOCAL" };
}

/** Orden topológico por niveles; los pasos de un nivel no se dependen entre sí. */
export function nivelesDe(plan) {
  const pasos = plan?.pasos || [];
  const restantes = new Set(pasos.map((p) => p.id));
  const niveles = [];
  while (restantes.size) {
    const nivel = [];
    for (const paso of pasos) {
      if (!restantes.has(paso.id)) continue;
      if ((paso.dependsOn || []).some((dep) => restantes.has(dep))) continue;
      nivel.push(paso);
    }
    if (!nivel.length) break;
    niveles.push(nivel);
    for (const paso of nivel) restantes.delete(paso.id);
  }
  return niveles;
}
