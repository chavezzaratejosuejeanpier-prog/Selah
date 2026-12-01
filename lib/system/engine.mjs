// System Control Engine: compone módulos existentes, sin ejecución arbitraria.
import os from "node:os";
import { execFile } from "node:child_process";
import { informacionSistema, NO_DISPONIBLE } from "./platform.mjs";
import { medirCPU, medirRAM, medirAlmacenamiento, medirGPU, medirBateria } from "./hardware.mjs";
import { crearAdaptadorWindows } from "./windows-adapter.mjs";
import { crearProcessManager } from "./processes.mjs";
import { crearApplicationManager } from "./applications.mjs";
import { crearFileManager } from "./files.mjs";
import { listarPerfiles, obtenerPerfil, validarPerfil, aPasos } from "./profiles.mjs";

export function crearSystemEngine({
  diagnostico = null, windows = null, processes = null, apps = null, files = null,
  opciones = {}
} = {}) {
  const adaptador = windows || crearAdaptadorWindows({
    execImpl: (...args) => { diagnostico?.hijo(); return execFile(...args); }
  });
  const gestorProcesos = processes || crearProcessManager({ listar: () => adaptador.procesos() });
  const gestorApps = apps || crearApplicationManager();
  const gestorArchivos = files || crearFileManager();

  async function medir(nombre, fn) {
    const inicio = diagnostico?.inicio?.(nombre) || Date.now();
    try {
      const datos = await fn();
      diagnostico?.fin?.(inicio, true);
      return datos;
    } catch (error) {
      diagnostico?.fin?.(inicio, false, error?.message || String(error));
      return { fuente: null, tipo: "NO_DISPONIBLE", motivo: String(error?.message || error).slice(0, 160) };
    }
  }

  return {
    informacion: () => medir("informacion", () => Promise.resolve(informacionSistema())),
    cpu: (op) => medir("cpu", () => medirCPU(op)),
    memoria: (op) => medir("memoria", () => Promise.resolve(medirRAM(op))),
    almacenamiento: (op) => medir("almacenamiento", () => Promise.resolve(medirAlmacenamiento(op))),
    gpu: () => medir("gpu", () => medirGPU({ consultarGPU: () => adaptador.gpu() })),
    bateria: () => medir("bateria", () => medirBateria({ consultarBateria: () => adaptador.bateria() })),
    procesos: (opcionesProcesos = {}) => medir("procesos", () => opcionesProcesos.top
      ? gestorProcesos.top(opcionesProcesos.n, opcionesProcesos.orden)
      : gestorProcesos.listado()),
    aplicaciones: () => medir("aplicaciones", () => Promise.resolve({ ok: true, aplicaciones: gestorApps.listarApps() })),
    abrirAplicacion: (id, userId) => medir("abrir_aplicacion", () => Promise.resolve(gestorApps.abrir(id, userId))),
    registrarAplicacion: (datos, userId) => medir("registrar_aplicacion", () => Promise.resolve(gestorApps.registrar(datos, userId))),
    archivos: {
      registrarRaiz: (userId, ruta) => gestorArchivos.registrarRaiz(userId, ruta),
      listar: (userId, ruta, limite) => gestorArchivos.listar(userId, ruta, limite),
      buscar: (userId, op, limite) => gestorArchivos.buscar(userId, op, limite),
      crearCarpeta: (userId, ruta) => gestorArchivos.crearCarpeta(userId, ruta),
      copiar: (userId, a, b) => gestorArchivos.copiar(userId, a, b),
      renombrar: (userId, a, b) => gestorArchivos.renombrar(userId, a, b)
    },
    workspaces: () => ({ ok: true, workspaces: [] }),
    red: () => ({
      fuente: "node:os + servidor local", tipo: "PARCIAL",
      interfaces: Object.keys(os.networkInterfaces() || {}).length,
      conectividadLocal: "servidor HTTP activo",
      proveedores: "no verificados en esta consulta",
      nota: "No se realizan escaneos ni cambios de red."
    }),
    audio: () => ({ tipo: "NO_DISPONIBLE", motivo: "Control de volumen de Windows no implementado; SELAH solo controla su volumen interno." }),
    ventanas: () => ({ tipo: "NO_DISPONIBLE", motivo: "Sin API nativa sin dependencias adicionales." }),
    energia: () => ({ tipo: "PARCIAL", consultas: "batería disponible según adaptador", acciones: "deshabilitadas" }),
    perfiles: {
      listar: () => listarPerfiles(),
      obtener: (id) => obtenerPerfil(id),
      validar: (id, registro) => validarPerfil(id, registro),
      pasos: (id) => aPasos(id)
    },
    diagnostico: () => diagnostico?.instantanea?.() || {},
    NO_DISPONIBLE
  };
}
