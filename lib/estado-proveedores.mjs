// ==========================================================
// lib/estado-proveedores.mjs · Diagnóstico unificado y honesto
// CONFIGURADO solo significa "hay clave/ajuste". Nunca afirma
// que el proveedor respondió: eso requiere una comprobación real.
// ==========================================================
import { env } from "./env.mjs";

export const ESTADOS_PROVEEDOR = Object.freeze([
  "CONFIGURADO", "SIN CONFIGURAR", "DISPONIBLE", "ERROR_AUTENTICACION",
  "LIMITE_ALCANZADO", "SIN_CONEXION", "TEMPORALMENTE_NO_DISPONIBLE", "NO_VERIFICADO"
]);

const DEFINICIONES = Object.freeze([
  { id: "gemini", nombre: "Google Gemini", variables: [["GEMINI_API_KEY", "AI_API_KEY"]], alternativa: "núcleo local de reglas" },
  { id: "anthropic", nombre: "Anthropic", variables: [["ANTHROPIC_API_KEY"]], alternativa: "otro proveedor o núcleo local" },
  { id: "openai", nombre: "OpenAI", variables: [["OPENAI_API_KEY"]], alternativa: "otro proveedor o núcleo local" },
  { id: "github", nombre: "GitHub Models", variables: [["GITHUB_TOKEN"]], alternativa: "otro proveedor o núcleo local" },
  { id: "elevenlabs", nombre: "ElevenLabs", variables: [["ELEVENLABS_API_KEY"]], alternativa: "voz del navegador" },
  { id: "telegram", nombre: "Telegram", variables: [["TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID"]], alternativa: "control remoto desactivado" },
  { id: "gmail", nombre: "Gmail", variables: [["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_REFRESH_TOKEN"]], alternativa: "exportación .eml / enlace manual" },
  { id: "calendar", nombre: "Google Calendar", variables: [["GOOGLE_REFRESH_TOKEN"]], alternativa: "exportación .ics local" },
  { id: "open-meteo", nombre: "Open-Meteo", variables: [], publico: true, alternativa: "sin clima" },
  { id: "usgs", nombre: "USGS", variables: [], publico: true, alternativa: "sin sismos" },
  { id: "noaa", nombre: "NOAA / NWS / PTWC", variables: [], publico: true, alternativa: "sin alertas de tsunami" },
  { id: "google-news", nombre: "Google News RSS", variables: [], publico: true, alternativa: "sin titulares" },
  { id: "wikipedia", nombre: "Wikipedia", variables: [], publico: true, alternativa: "búsqueda local" },
  { id: "openstreetmap", nombre: "OpenStreetMap", variables: [], publico: true, alternativa: "mapa en esquema (ALLOW_TILES=false)" }
]);

/** Quita cualquier dato que parezca una clave antes de mostrar un detalle. */
export function sanitizarDetalle(texto) {
  return String(texto || "")
    .replace(/(api[_-]?key|token|secret|password|passphrase)\s*[:=]\s*\S+/gi, "$1: [REDACTADO]")
    .replace(/sk-[A-Za-z0-9_-]{6,}/g, "[REDACTADO]")
    .slice(0, 240);
}

/**
 * @param {object} opciones
 * @param {object} opciones.comprobaciones mapa id -> { estado, detalle, comprobado }
 */
export function diagnosticarProveedores({ comprobaciones = {} } = {}) {
  return DEFINICIONES.map((definicion) => {
    const configurado = definicion.publico || definicion.variables.some((grupo) => Boolean(env(...grupo)));
    const comprobacion = comprobaciones[definicion.id];
    let estado;
    if (comprobacion && ESTADOS_PROVEEDOR.includes(comprobacion.estado)) {
      estado = comprobacion.estado;
    } else if (!configurado) {
      estado = "SIN CONFIGURAR";
    } else {
      estado = "NO_VERIFICADO";
    }
    return {
      id: definicion.id,
      nombre: definicion.nombre,
      estado,
      verificado: Boolean(comprobacion?.comprobado),
      alternativa: definicion.alternativa,
      detalle: sanitizarDetalle(comprobacion?.detalle || (configurado
        ? "Configuración presente; funcionamiento no comprobado en esta sesión."
        : "Faltan variables de configuración en .env."))
    };
  });
}

export function resumenProveedores(lista) {
  const conteo = {};
  for (const proveedor of lista) conteo[proveedor.estado] = (conteo[proveedor.estado] || 0) + 1;
  return { total: lista.length, conteo };
}
