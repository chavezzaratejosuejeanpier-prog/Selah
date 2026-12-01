// Connectors Engine: fachada central para el centro de conexiones.
import { crearConnectorRegistry, ESTADOS } from "./registry.mjs";
import { crearCapabilities } from "./capabilities.mjs";
import { crearProviderRouter, MODOS } from "./provider-router.mjs";
import { seleccionarHerramientas } from "./tool-selector.mjs";
import { crearCredentialManager } from "./credentials.mjs";
import { evaluarEnvio } from "./privacy.mjs";
import { crearUsage } from "./usage.mjs";
import { crearRetryPolicy } from "./retry.mjs";
import { detectarOllama, estadoLocalGeneral } from "./local-ai.mjs";

export function crearConnectorsEngine({
  claves = {}, preferencias = {}, herramientas = new Map(), diagnostico = null, ahora = Date.now
} = {}) {
  const registry = crearConnectorRegistry({ claves, ahora });
  const capabilities = crearCapabilities();
  const router = crearProviderRouter({ registry, capabilities, claves, preferencias, ahora });
  const credentials = crearCredentialManager({ claves, ahora });
  const usage = crearUsage({ ahora });
  const retry = crearRetryPolicy({ ahora });

  function seleccionar({ objetivo, rol = "usuario", modulo = "", maximo = 12 } = {}) {
    const inicio = Date.now();
    const r = seleccionarHerramientas({ objetivo, herramientas, rol, modulo, maximo, ahoraMs: ahora });
    diagnostico?.seleccion(r.candidatas, r.enviadas.length);
    diagnostico?.duracion(Date.now() - inicio);
    return r;
  }

  function ruta({ tarea = "TEXT_GENERATION", modo = null, datos = "PUBLICA", proveedorSolicitado = null, conectividad = true } = {}) {
    const inicio = Date.now();
    const privacidad = evaluarEnvio({ tipo: datos, modo: modo || preferencias.aiMode, proveedorExterno: true });
    if (!privacidad.permitido) {
      diagnostico?.ruta(false);
      return { ok: true, proveedor: "local-rules", externo: false, razones: [privacidad.motivo] };
    }
    const seleccion = router.seleccionar({ tarea, modo, datos, proveedorSolicitado, conectividad });
    diagnostico?.ruta(seleccion.externo);
    diagnostico?.duracion(Date.now() - inicio);
    return seleccion;
  }

  function estado() {
    diagnostico?.consulta?.();
    return {
      ok: true,
      conectores: registry.listar(),
      resumen: registry.resumen(),
      capacidades: capabilities.capacidades,
      modos: MODOS,
      estados: ESTADOS,
      local: estadoLocalGeneral({ ollama: detectarOllama() }),
      uso: usage.todos(),
      diagnostico: diagnostico?.instantanea?.() || {},
      nota: "No se realizan comprobaciones externas automáticas."
    };
  }

  return {
    registry, capabilities, router, credentials, usage, retry,
    seleccionar, ruta, estado, privacy: evaluarEnvio, local: () => estadoLocalGeneral({ ollama: detectarOllama() })
  };
}
