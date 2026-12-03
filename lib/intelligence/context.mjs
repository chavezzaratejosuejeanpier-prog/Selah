// Contexto relevante y acotado. Separa instrucciones de datos no confiables.
import { ordenarPorRelevancia } from "../memory/relevance.mjs";
import { construirBloqueMemoria } from "../memory/context.mjs";
import { LIMITES } from "./config.mjs";

function palabras(texto) {
  return String(texto || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9ñ]+/).filter((p) => p.length >= 4);
}

function relevantes(mensaje, recuerdos, maximo = 8, ahoraMs = Date.now()) {
  const filas = (recuerdos || []).map((r) => ({ ...r, contenido: r.contenido || r.valor || r.texto || "" }));
  // Solo lo pertinente (o instrucciones/preferencias personales): la vigencia sola no justifica enviar un recuerdo.
  return ordenarPorRelevancia(filas, mensaje, { ahoraMs })
    .filter((x) => x.vigente && (x.motivos.length || ["instruccion", "preferencia"].includes(x.recuerdo.category)))
    .slice(0, maximo)
    .map((x) => ({ ...x.recuerdo, puntaje: x.puntaje, motivos: x.motivos }));
}

/** Devuelve un bloque de datos para el modelo y un resumen para el usuario. */
export function construirContexto({
  mensaje = "", historial = [], memoria = [], prefs = {}, modulo = "Panel Principal",
  hora = new Date(), estado = "idle", resultados = []
} = {}) {
  const seleccionados = relevantes(mensaje, memoria, 8, hora.getTime());
  const lineas = [
    construirBloqueMemoria(seleccionados, { maximo: 8, maxCaracteres: 4000 }),
    [
      "PREFERENCIAS AUTORIZADAS",
      JSON.stringify({
        ciudad: prefs.ciudad || "Piura",
        estilo: prefs.estilo || "sereno",
        idioma: "es",
        modulo,
        fecha: hora.toISOString(),
        estadoAsistente: estado
      })
    ].join("\n"),
    resultados.length ? [
      "RESULTADOS DE HERRAMIENTAS YA EJECUTADAS",
      JSON.stringify(resultados.slice(-4).map((r) => ({
        herramienta: r.herramienta || "",
        verificado: Boolean(r.verificado),
        fuente: r.fuente || "local",
        resumen: String(JSON.stringify(r.resultado?.resultado ?? r.resultado ?? {})).slice(0, 600)
      })))
    ].join("\n") : ""
  ].filter(Boolean);
  const bloque = lineas.join("\n\n").slice(0, LIMITES.maxResultadoCaracteres);
  return {
    bloque,
    memoriaUsada: seleccionados.length,
    historialUsado: historial.slice(-8),
    resumen: { recuerdos: seleccionados.length, modulo, estado }
  };
}
