// ==========================================================
// lib/backup.mjs · Respaldo cifrado AES-256-GCM
// La contraseña nunca se guarda: se deriva una clave con scrypt
// y una sal aleatoria. GCM autentica el contenido, así que un
// archivo modificado o una contraseña incorrecta se rechazan.
// ==========================================================
import crypto from "node:crypto";

const FORMATO = "selah-backup";
const VERSION = 1;

export function validarPassphrase(valor) {
  const texto = String(valor || "");
  if (texto.length < 8) {
    throw new Error("La contraseña del respaldo debe tener al menos 8 caracteres.");
  }
  return texto;
}

function derivar(passphrase, sal) {
  return crypto.scryptSync(passphrase, sal, 32);
}

export function cifrarRespaldo(datos, passphrase) {
  const clave = validarPassphrase(passphrase);
  const sal = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const cifrador = crypto.createCipheriv("aes-256-gcm", derivar(clave, sal), iv);
  const cuerpo = Buffer.concat([
    cifrador.update(JSON.stringify(datos), "utf8"),
    cifrador.final()
  ]);
  return JSON.stringify({
    formato: FORMATO,
    version: VERSION,
    algoritmo: "aes-256-gcm",
    kdf: "scrypt",
    salt: sal.toString("base64"),
    iv: iv.toString("base64"),
    tag: cifrador.getAuthTag().toString("base64"),
    datos: cuerpo.toString("base64")
  }, null, 2);
}

export function descifrarRespaldo(contenido, passphrase) {
  const clave = validarPassphrase(passphrase);
  let sobre;
  try {
    sobre = JSON.parse(typeof contenido === "string" ? contenido : contenido.toString("utf8"));
  } catch {
    throw new Error("El archivo no es un respaldo SELAH válido.");
  }
  if (sobre?.formato !== FORMATO || sobre.version !== VERSION) {
    throw new Error("Formato de respaldo no reconocido o versión no soportada.");
  }
  try {
    const descifrador = crypto.createDecipheriv(
      "aes-256-gcm",
      derivar(clave, Buffer.from(sobre.salt, "base64")),
      Buffer.from(sobre.iv, "base64")
    );
    descifrador.setAuthTag(Buffer.from(sobre.tag, "base64"));
    const plano = Buffer.concat([
      descifrador.update(Buffer.from(sobre.datos, "base64")),
      descifrador.final()
    ]);
    return JSON.parse(plano.toString("utf8"));
  } catch {
    throw new Error("Contraseña incorrecta o archivo modificado.");
  }
}
