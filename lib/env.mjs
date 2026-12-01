// ==========================================================
// lib/env.mjs · Lector mínimo de .env (sin dependencias)
// Los secretos se cargan en memoria del servidor y NUNCA se
// envían al navegador. La única excepción es un booleano que
// indica si una clave está configurada o no.
// ==========================================================
import fs from "node:fs";
import path from "node:path";

/**
 * Lee un archivo .env y vuelca las claves en process.env.
 * - Ignora líneas vacías y comentarios (#).
 * - Respeta comillas simples o dobles.
 * - No sobrescribe variables ya definidas por el sistema.
 */
export function cargarEnv(raiz) {
  const archivo = path.join(raiz, ".env");
  // Las pruebas (tests/sin-claves.mjs) nunca leen el .env real.
  if (process.env.SELAH_SIN_ENV === "1" || !fs.existsSync(archivo)) return { archivo, cargadas: 0 };

  let texto = "";
  try {
    texto = fs.readFileSync(archivo, "utf8").replace(/^\uFEFF/, "");
  } catch {
    return { archivo, cargadas: 0 };
  }

  let cargadas = 0;
  for (const linea of texto.split(/\r?\n/)) {
    const limpia = linea.trim();
    if (!limpia || limpia.startsWith("#")) continue;

    const igual = limpia.indexOf("=");
    if (igual < 1) continue;

    const clave = limpia.slice(0, igual).trim();
    let valor = limpia.slice(igual + 1).trim();

    if (
      (valor.startsWith('"') && valor.endsWith('"')) ||
      (valor.startsWith("'") && valor.endsWith("'"))
    ) {
      valor = valor.slice(1, -1);
    }

    if (!(clave in process.env)) {
      process.env[clave] = valor;
      cargadas++;
    }
  }
  return { archivo, cargadas };
}

/** Devuelve la primera variable de entorno con valor real. */
export function env(...nombres) {
  for (const nombre of nombres) {
    const valor = process.env[nombre];
    if (typeof valor === "string" && valor.trim() !== "") return valor.trim();
  }
  return "";
}

/** Booleano tolerante: "1", "true", "si", "sí", "on". */
export function envBool(nombre, porDefecto = false) {
  const valor = env(nombre).toLowerCase();
  if (!valor) return porDefecto;
  return ["1", "true", "si", "sí", "on", "yes"].includes(valor);
}

/** Número con respaldo seguro. */
export function envNum(nombre, porDefecto) {
  const crudo = env(nombre);
  if (!crudo) return porDefecto;
  const numero = Number(crudo);
  return Number.isFinite(numero) ? numero : porDefecto;
}

/** Enmascara una clave para mostrarla en diagnóstico sin revelarla. */
export function pistaClave(valor) {
  if (!valor) return "";
  if (valor.length <= 8) return "••••";
  return `${valor.slice(0, 4)}••••${valor.slice(-4)}`;
}
