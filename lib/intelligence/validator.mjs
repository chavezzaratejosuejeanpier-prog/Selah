// Validación estricta de llamadas y planes. Nunca confía en texto del modelo.
import { ESTADOS_PASO, ESTADOS_PLAN } from "./config.mjs";

const NOMBRE_VALIDO = /^[a-z][a-z0-9_]{1,63}$/;

export function validarNombreHerramienta(nombre) {
  return NOMBRE_VALIDO.test(String(nombre || ""));
}

function validarValor(valor, esquema, ruta, errores) {
  const tipo = esquema?.type || "string";
  if (tipo === "string") {
    if (typeof valor !== "string") { errores.push(`${ruta}: se esperaba texto`); return; }
    if (esquema.minLength && valor.length < esquema.minLength) errores.push(`${ruta}: demasiado corto`);
    if (esquema.maxLength && valor.length > esquema.maxLength) errores.push(`${ruta}: demasiado largo`);
  } else if (tipo === "number" || tipo === "integer") {
    if (typeof valor !== "number" || !Number.isFinite(valor)) { errores.push(`${ruta}: se esperaba número`); return; }
    if (tipo === "integer" && !Number.isInteger(valor)) errores.push(`${ruta}: se esperaba entero`);
    if (esquema.minimum !== undefined && valor < esquema.minimum) errores.push(`${ruta}: por debajo del mínimo`);
    if (esquema.maximum !== undefined && valor > esquema.maximum) errores.push(`${ruta}: por encima del máximo`);
  } else if (tipo === "boolean") {
    if (typeof valor !== "boolean") errores.push(`${ruta}: se esperaba booleano`);
  } else if (tipo === "array") {
    if (!Array.isArray(valor)) { errores.push(`${ruta}: se esperaba arreglo`); return; }
    if (esquema.maxItems && valor.length > esquema.maxItems) errores.push(`${ruta}: demasiados elementos`);
  } else if (tipo === "object") {
    if (!valor || typeof valor !== "object" || Array.isArray(valor)) errores.push(`${ruta}: se esperaba objeto`);
  }
  if (esquema.enum && !esquema.enum.includes(valor)) errores.push(`${ruta}: valor no permitido`);
  if (esquema.pattern && typeof valor === "string" && !new RegExp(esquema.pattern).test(valor)) {
    errores.push(`${ruta}: formato no válido`);
  }
}

/** Valida parámetros contra el esquema de la herramienta y descarta campos extra. */
export function validarParametros(herramienta, parametros = {}) {
  const errores = [];
  if (!parametros || typeof parametros !== "object" || Array.isArray(parametros)) {
    return { ok: false, errores: ["Los parámetros deben ser un objeto"], valores: {} };
  }
  const esquema = herramienta?.parametros?.properties || {};
  const requeridos = herramienta?.parametros?.required || [];
  for (const nombre of requeridos) {
    if (!(nombre in parametros) || parametros[nombre] === null || parametros[nombre] === "") {
      errores.push(`Falta el parámetro requerido: ${nombre}`);
    }
  }
  const valores = {};
  for (const [nombre, valor] of Object.entries(parametros)) {
    if (!Object.hasOwn(esquema, nombre)) continue;
    validarValor(valor, esquema[nombre], nombre, errores);
    valores[nombre] = valor;
  }
  return { ok: errores.length === 0, errores, valores };
}

/** Acepta solo herramientas conocidas y parámetros válidos; ignora el resto. */
export function validarLlamadas(llamadas, registro, { rol, maximo = 12 } = {}) {
  const aceptadas = [];
  const rechazadas = [];
  const recibidas = Array.isArray(llamadas) ? llamadas.slice(0, maximo + 8) : [];
  for (const llamada of recibidas) {
    const id = String(llamada?.name || llamada?.herramienta || llamada?.id || "");
    const herramienta = registro.get(id);
    if (!herramienta || !herramienta.disponible || !herramienta.roles.includes(rol)) {
      rechazadas.push({ id, motivo: "Herramienta inexistente, no disponible o no autorizada" });
      continue;
    }
    const validacion = validarParametros(herramienta, llamada.args || llamada.parametros || {});
    if (!validacion.ok) {
      rechazadas.push({ id, motivo: validacion.errores.join("; ") });
      continue;
    }
    aceptadas.push({ id, herramienta, parametros: validacion.valores, dependsOn: normalizarDependencias(llamada.dependsOn) });
  }
  if (aceptadas.length > maximo) {
    rechazadas.push({ id: "*", motivo: `Se excedió el máximo de ${maximo} llamadas` });
    aceptadas.length = maximo;
  }
  return { aceptadas, rechazadas };
}

function normalizarDependencias(valor) {
  if (!Array.isArray(valor)) return [];
  return valor.slice(0, 8).filter((x) => typeof x === "string" && /^step[-_][a-z0-9-]+$/i.test(x));
}

/** Detecta ciclos en el grafo de dependencias (DFS con colores). */
export function detectarCiclos(pasos) {
  const grafo = new Map(pasos.map((p) => [p.id, p.dependsOn || []]));
  const visitando = new Set();
  const visitados = new Set();
  const ciclos = [];
  const visitar = (id, camino) => {
    if (visitando.has(id)) { ciclos.push([...camino, id]); return; }
    if (visitados.has(id)) return;
    visitando.add(id);
    for (const dep of grafo.get(id) || []) if (grafo.has(dep)) visitar(dep, [...camino, id]);
    visitando.delete(id);
    visitados.add(id);
  };
  for (const paso of pasos) visitar(paso.id, []);
  return ciclos;
}

export function validarPlan(plan, registro, { limites, rol } = {}) {
  const errores = [];
  if (!plan || typeof plan !== "object") return { ok: false, errores: ["Plan inexistente"] };
  if (!plan.objetivo || typeof plan.objetivo !== "string") errores.push("Falta el objetivo");
  if (!Array.isArray(plan.pasos) || plan.pasos.length === 0) errores.push("El plan no tiene pasos");
  else if (plan.pasos.length > (limites?.maxPasos || 8)) errores.push("Demasiados pasos");

  const ids = new Set();
  for (const paso of plan.pasos || []) {
    if (!/^step[-_][a-z0-9-]+$/i.test(String(paso.id || ""))) errores.push(`ID de paso inválido: ${paso.id}`);
    if (ids.has(paso.id)) errores.push(`ID de paso duplicado: ${paso.id}`);
    ids.add(paso.id);
    if (!registro.has(paso.herramienta)) errores.push(`Herramienta inexistente: ${paso.herramienta}`);
    else {
      const h = registro.get(paso.herramienta);
      if (!h.disponible || !h.roles.includes(rol)) errores.push(`Herramienta no autorizada: ${paso.herramienta}`);
      const v = validarParametros(h, paso.parametros || {});
      if (!v.ok) errores.push(`${paso.id}: ${v.errores.join("; ")}`);
    }
    if (paso.estado && !ESTADOS_PASO.includes(paso.estado)) errores.push(`Estado de paso inválido: ${paso.estado}`);
    for (const dep of paso.dependsOn || []) {
      if (!ids.has(dep) && !(plan.pasos || []).some((p) => p.id === dep)) errores.push(`Dependencia inexistente: ${dep}`);
    }
  }
  for (const ciclo of detectarCiclos(plan.pasos || [])) errores.push(`Ciclo detectado: ${ciclo.join(" → ")}`);
  if (plan.estado && !ESTADOS_PLAN.includes(plan.estado)) errores.push(`Estado de plan inválido: ${plan.estado}`);
  return { ok: errores.length === 0, errores };
}
