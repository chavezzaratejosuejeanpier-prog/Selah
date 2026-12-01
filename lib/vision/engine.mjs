// Motor de visión: valida, contextualiza, llama al proveedor y verifica.
import { validarSolicitudVisual } from "./validator.mjs";
import { construirInstruccionesVision } from "./context.mjs";
import { analizarImagen } from "./provider-adapter.mjs";
import { analizarRiesgoVisible, metaDatosSeguros } from "./privacy.mjs";
import { normalizarAnalisis } from "./analysis.mjs";
import { estadoOCR } from "./ocr.mjs";

export function crearVisionEngine({ diagnostico = null, fetchImpl = fetch, apiKey = null, modelo = null, auditar = () => {} } = {}) {
  async function procesar({ body = {}, userId = null, sesion = null, senal = null, rol = "usuario" } = {}) {
    const inicio = diagnostico?.inicio?.() || Date.now();
    const validacion = validarSolicitudVisual(body);
    if (!validacion.ok) {
      const resultado = { ok: false, estado: "VALIDACION_FALLIDA", motivo: validacion.motivo, modo: body?.modo || null };
      diagnostico?.fin?.(inicio, resultado);
      return resultado;
    }
    const instrucciones = construirInstruccionesVision({
      modo: validacion.modo, pregunta: validacion.pregunta, sesion
    });
    const respuesta = await analizarImagen({
      imagen: validacion.imagen,
      pregunta: validacion.pregunta,
      modo: validacion.modo,
      instrucciones,
      fetchImpl, apiKey: apiKey === null ? undefined : apiKey, modelo: modelo || undefined, senal
    });
    if (!respuesta.ok) {
      const resultado = {
        ok: false, estado: respuesta.estado, motivo: respuesta.motivo,
        modo: validacion.modo, bytes: validacion.imagen.bytes
      };
      diagnostico?.fin?.(inicio, resultado);
      return resultado;
    }
    const riesgo = analizarRiesgoVisible(respuesta.texto);
    const analisis = normalizarAnalisis({
      texto: respuesta.texto, proveedor: "gemini", modelo: respuesta.modelo, riesgo
    });
    const resultado = {
      ok: analisis.ok,
      estado: analisis.ok ? "VERIFICADO" : "RESPUESTA_INVALIDA",
      texto: analisis.texto || "",
      modo: validacion.modo,
      modelo: respuesta.modelo,
      proveedor: "gemini",
      incertidumbre: analisis.incertidumbre,
      objetos: analisis.objetos,
      advertencias: analisis.advertencias,
      riesgo: riesgo.riesgo,
      meta: metaDatosSeguros({
        ancho: validacion.imagen.ancho, alto: validacion.imagen.alto,
        bytes: validacion.imagen.bytes, mime: validacion.imagen.mime
      })
    };
    diagnostico?.fin?.(inicio, { ...resultado, bytes: validacion.imagen.bytes });
    if (userId) auditar(userId, "vision_analisis", `${resultado.estado}:${resultado.modo}`);
    return resultado;
  }

  function estado() {
    return { ocr: estadoOCR(), proveedor: "gemini", diagnostico: diagnostico?.instantanea?.() || {} };
  }

  return { procesar, estado };
}
