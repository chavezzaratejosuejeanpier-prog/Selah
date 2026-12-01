// ==========================================================
// lib/security.mjs · Validación, sesiones y límites de peticiones
// Todo lo que protege a SELAH vive aquí, en un solo lugar.
// ==========================================================
import crypto from "node:crypto";

// ---------- 1. NOMBRES REALES ----------
const PALABRAS_BLOQUEADAS = new Set([
  "usuario", "user", "admin", "administrador", "test", "prueba", "invitado",
  "guest", "nombre", "anonimo", "anónimo", "nadie", "ninguno", "null", "undefined",
  "selah", "asdf", "qwerty", "abc", "hola", "xxx"
]);

const SECUENCIAS_TECLADO = ["qwert", "asdf", "zxcv", "1234", "abcd", "ijkl"];

/**
 * Valida que sea un nombre de persona real:
 *  - solo letras (con tildes/ñ), espacios, apóstrofo, guion y punto
 *  - nada de números ni símbolos raros
 *  - entre 2 y 40 caracteres
 *  - al menos una vocal y sin repeticiones absurdas
 * Devuelve { ok, valor, error }.
 */
export function validarNombre(entrada) {
  if (typeof entrada !== "string") {
    return { ok: false, error: "Escribe tu nombre con letras." };
  }

  const limpio = entrada
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (limpio.length < 2) return { ok: false, error: "El nombre necesita al menos 2 letras." };
  if (limpio.length > 40) return { ok: false, error: "El nombre es demasiado largo (máximo 40)." };

  if (/\d/.test(limpio)) return { ok: false, error: "El nombre no puede llevar números." };
  if (/[^\p{L}\s'.-]/u.test(limpio)) {
    return { ok: false, error: "Usa solo letras, espacios, apóstrofo o guion." };
  }
  if (!/^\p{L}/u.test(limpio) || !/\p{L}$/u.test(limpio)) {
    return { ok: false, error: "El nombre debe empezar y terminar con una letra." };
  }
  if (!/[aeiouáéíóúü]/i.test(limpio)) {
    return { ok: false, error: "Ese nombre no parece real: escríbelo completo." };
  }
  if (/(.)\1{2,}/u.test(limpio)) {
    return { ok: false, error: "Evita letras repetidas tantas veces." };
  }

  const plano = limpio.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (PALABRAS_BLOQUEADAS.has(plano.replace(/[^a-z ]/g, ""))) {
    return { ok: false, error: "Escribe tu nombre real, no una palabra genérica." };
  }
  if (SECUENCIAS_TECLADO.some((s) => plano.includes(s))) {
    return { ok: false, error: "Eso parece una secuencia de teclado, no un nombre." };
  }

  // Capitalizar cada palabra: "ana maría" -> "Ana María"
  const valor = limpio
    .toLocaleLowerCase("es")
    .split(" ")
    .map((p) => p.charAt(0).toLocaleUpperCase("es") + p.slice(1))
    .join(" ");

  return { ok: true, valor, error: "" };
}

// ---------- 2. TEXTOS ----------
export function limpiarTexto(entrada, maximo = 4000) {
  if (typeof entrada !== "string") return "";
  return entrada
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .slice(0, maximo)
    .trim();
}

// ---------- 3. PIN OPCIONAL (scrypt) ----------
export function hashPin(pin) {
  const sal = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(pin), sal, 32).toString("hex");
  return `scrypt$${sal}$${hash}`;
}

export function verificarPin(pin, guardado) {
  if (!guardado || !guardado.startsWith("scrypt$")) return false;
  const [, sal, hash] = guardado.split("$");
  const calculado = crypto.scryptSync(String(pin), sal, 32);
  const esperado = Buffer.from(hash, "hex");
  return calculado.length === esperado.length && crypto.timingSafeEqual(calculado, esperado);
}

// ---------- 4. SESIONES ----------
export function nuevoToken() {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

export function idAleatorio() {
  return crypto.randomUUID();
}

// ---------- 5. LÍMITE DE PETICIONES ----------
export class Limitador {
  constructor({ ventanaMs = 60_000, maximo = 30, nombre = "general" } = {}) {
    this.ventanaMs = ventanaMs;
    this.maximo = maximo;
    this.nombre = nombre;
    this.mapa = new Map();
  }

  permitir(clave) {
    const ahora = Date.now();
    const registro = this.mapa.get(clave);

    if (!registro || ahora - registro.inicio > this.ventanaMs) {
      this.mapa.set(clave, { inicio: ahora, cuenta: 1 });
      return true;
    }
    registro.cuenta++;
    return registro.cuenta <= this.maximo;
  }

  /** Segundos hasta que se reinicia la ventana de esta clave (cabecera Retry-After). */
  espera(clave) {
    const r = this.mapa.get(clave);
    return r ? Math.max(1, Math.ceil((r.inicio + this.ventanaMs - Date.now()) / 1000)) : 1;
  }

  reiniciar(clave) {
    this.mapa.delete(clave);
  }

  limpiar() {
    const ahora = Date.now();
    for (const [clave, r] of this.mapa) {
      if (ahora - r.inicio > this.ventanaMs * 2) this.mapa.delete(clave);
    }
  }
}

// ---------- 6. IP ----------
export function ipDe(req) {
  const directa = req.socket?.remoteAddress || "";
  return directa.replace(/^::ffff:/, "") || "local";
}

// ---------- 7. COMPARACIÓN SEGURA DE TEXTO ----------
export function iguales(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}
