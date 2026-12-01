// Matriz de cancelación de las herramientas, derivada del código de cada `ejecutar`.
// Uso: node tests/matriz-cancelacion.mjs  → reescribe docs/performance-security/CANCELACION_HERRAMIENTAS.md
// shortcut: clasifica por las dependencias que nombra el código; una herramienta nueva que oculte su E/S
// tras un helper no listado aquí cae en "LOCAL_SINCRONO" — revisar la matriz al añadir herramientas.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { crearRegistro } from "../lib/intelligence/tool-registry.mjs";

const RED = /obtenerClima|obtenerSismos|obtenerTsunami|obtenerKev|obtenerNoticias|buscarInteligente|buscarUniversal|describirImagen|analizarConVision|crisis\.(clima|sismos|tsunami)/;
const PROCESO = /systemEngine\.(gpu|bateria|procesos)/;
const ESPERA = /systemEngine\.cpu/;
const APP = /abrirAplicacion/;
const DOC = /generarDocumento|documentos?\.|reportes\.generar|aDocx|aXlsx|aPptx/;

export const CLASES = ["CANCELABLE", "CANCELABLE_ANTES_DE_INICIAR", "NO_INTERRUMPIBLE", "EFECTO_YA_REALIZADO", "NO_DISPONIBLE"];

export function registroCompleto() {
  const motor = {};
  return crearRegistro({
    clavesIA: () => ({ gemini: true }),
    memoryStore: motor, memoryRetrieval: motor, visionEngine: motor, systemEngine: motor,
    productivity: motor, crisis: motor, academic: motor, wellness: motor, companion: motor, connectors: motor
  });
}

export function clasificar(h) {
  const src = h.ejecutar.toString();
  const lectura = h.riesgo === "READ_ONLY";
  if (!h.disponible || (/ok: false, estado: "NO_DISPONIBLE"/.test(src) && !/deps/.test(src))) {
    return { ejecucion: "NO_DISPONIBLE", senal: "—", estado: "NO_DISPONIBLE", verificacion: "registro", resultado: "No se ejecuta: el registro la marca no disponible" };
  }
  if (APP.test(src)) {
    return { ejecucion: "LANZA_PROCESO", senal: "no aplica", estado: "EFECTO_YA_REALIZADO", verificacion: "prueba de familia",
      resultado: "Si ya se lanzó, la app queda abierta: cancelar el plan no la cierra (UNKNOWN_OUTCOME si se cortó la espera)" };
  }
  if (RED.test(src)) {
    return { ejecucion: "RED (pedir/fetch)", senal: "sí (AsyncLocalStorage → fetch)", estado: "CANCELABLE", verificacion: "prueba de familia",
      resultado: lectura ? "La conexión se aborta; paso CANCELLED o TIMEOUT, sin efectos"
        : "La conexión se aborta, pero el envío pudo llegar al proveedor: UNKNOWN_OUTCOME" };
  }
  if (PROCESO.test(src)) {
    return { ejecucion: "PROCESO_HIJO (execFile)", senal: "sí (execFile signal + timeout + maxBuffer)", estado: "CANCELABLE", verificacion: "prueba de familia",
      resultado: "El proceso hijo propio se termina; paso CANCELLED o TIMEOUT, sin efectos" };
  }
  if (ESPERA.test(src)) {
    return { ejecucion: "ESPERA_SIN_SEÑAL (muestreo 500 ms)", senal: "no", estado: "NO_INTERRUMPIBLE", verificacion: "análisis de código",
      resultado: "Se abandona la espera; la medición termina sola sin efectos" };
  }
  const tipo = DOC.test(src) ? "CPU_SINCRONO (documento en memoria)" : /deps\.(run|all|get)\b|memoryStore|memoryRetrieval|productivity|academic|wellness|companion|crisis\.|systemEngine\.archivos/.test(src)
    ? "SQLITE/FS_SINCRONO" : "LOCAL_SINCRONO";
  return { ejecucion: tipo, senal: "no (termina en el mismo ciclo)", estado: "CANCELABLE_ANTES_DE_INICIAR", verificacion: "prueba de familia + análisis de código",
    resultado: (h.efectos || []).length
      ? "Una vez iniciada no se interrumpe: el efecto queda hecho (EFECTO_YA_REALIZADO) o no empieza"
      : "Una vez iniciada termina; sin efectos" };
}

export function matriz(registro = registroCompleto()) {
  return [...registro.values()].map((h) => ({ id: h.nombre, categoria: h.categoria, riesgo: h.riesgo, timeoutMs: h.timeoutMs, efectos: h.efectos || [], ...clasificar(h) }));
}

export function markdown(filas) {
  const conteo = (k) => Object.entries(filas.reduce((a, f) => ((a[f[k]] = (a[f[k]] || 0) + 1), a), {}))
    .map(([c, n]) => `${c}: ${n}`).join(" · ");
  return [
    "# Cancelación de herramientas (Fase 12.2)",
    "",
    "Generado con `node tests/matriz-cancelacion.mjs` a partir del código de cada herramienta. No editar a mano.",
    "",
    "Toda herramienta es además **cancelable antes de iniciar**: el executor no arranca pasos tras cancelar, agotar el",
    "límite del plan o perder la sesión. Las columnas describen qué pasa si la cancelación llega **durante** la ejecución.",
    "Cancelar no es revertir: ningún efecto se deshace automáticamente.",
    "",
    `Total: ${filas.length}. Por estado: ${conteo("estado")}.`,
    "",
    `Por ejecución: ${conteo("ejecucion")}.`,
    "",
    "| Herramienta | Categoría | Riesgo | Ejecución | Timeout | AbortSignal | Efectos | Estado | Verificación | Si se cancela durante |",
    "|---|---|---|---|---|---|---|---|---|---|",
    ...filas.map((f) => `| ${f.id} | ${f.categoria} | ${f.riesgo} | ${f.ejecucion} | ${f.timeoutMs} | ${f.senal} | ${f.efectos.join(", ") || "—"} | ${f.estado} | ${f.verificacion} | ${f.resultado} |`),
    ""
  ].join("\n");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  const destino = new URL("../docs/performance-security/CANCELACION_HERRAMIENTAS.md", import.meta.url);
  fs.writeFileSync(destino, markdown(matriz()));
  console.log(`Escrito ${fileURLToPath(destino)}`);
}
