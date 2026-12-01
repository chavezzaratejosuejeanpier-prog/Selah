// Precarga de las pruebas (node --import). Defensa en profundidad para que ninguna prueba ni servidor temporal use
// credenciales reales ni salga a la red:
//  1. Entorno por lista blanca: solo sobreviven variables de sistema, Node y SELAH_; cualquier otra (claves de
//     proveedores conocidos o no) se elimina, y entre las supervivientes se vacían las que parecen credenciales.
//  2. SELAH_SIN_ENV=1: lib/env.mjs no lee el .env real.
//  3. Red: toda conexión TCP/TLS a un destino que no sea loopback falla con SELAH_RED_BLOQUEADA (fetch, http, https
//     y redirecciones pasan por net.Socket#connect).
//  4. NODE_OPTIONS lleva esta precarga a cada proceso hijo (servidores temporales, supervisor), aunque lo lancen
//     con { ...process.env }.
// Nunca se imprimen valores de variables.
import net from "node:net";

const PERMITIDAS = new Set([
  "PATH", "PATHEXT", "SYSTEMROOT", "SYSTEMDRIVE", "WINDIR", "COMSPEC", "OS", "TEMP", "TMP", "TMPDIR", "HOME",
  "USERPROFILE", "APPDATA", "LOCALAPPDATA", "PROGRAMDATA", "PROGRAMFILES", "PROGRAMFILES(X86)", "PROGRAMW6432",
  "COMMONPROGRAMFILES", "COMMONPROGRAMFILES(X86)", "PROCESSOR_ARCHITECTURE", "NUMBER_OF_PROCESSORS", "TERM", "LANG",
  "TZ", "NO_COLOR", "FORCE_COLOR", "CI", "PORT", "HOST"
]);
const CREDENCIAL = /(KEY|TOKEN|SECRET|PASS|PWD|CREDENTIAL|AUTH)/i;
for (const nombre of Object.keys(process.env)) {
  const mayus = nombre.toUpperCase();
  const permitida = PERMITIDAS.has(mayus) || mayus.startsWith("NODE_") || mayus.startsWith("SELAH_");
  if (!permitida) delete process.env[nombre];
  else if (CREDENCIAL.test(nombre)) process.env[nombre] = "";
}
process.env.SELAH_SIN_ENV = "1";
const precarga = `--import "${import.meta.url}"`;
if (!(process.env.NODE_OPTIONS || "").includes("sin-claves.mjs")) {
  process.env.NODE_OPTIONS = `${process.env.NODE_OPTIONS || ""} ${precarga}`.trim();
}

globalThis[Symbol.for("selah.barreraRed")] = true; // las pruebas lo comprueban antes de tocar destinos externos

export const esLoopback = (host) => {
  const h = String(host ?? "localhost").replace(/^\[|\]$/g, "").toLowerCase();
  return h === "localhost" || h === "::1" || /^127\.\d+\.\d+\.\d+$/.test(h) || /^::ffff:127\.\d+\.\d+\.\d+$/.test(h);
};
const conectar = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const o = args[0];
  const opciones = Array.isArray(o) ? o[0] : o; // forma interna normalizada
  const ipc = typeof opciones === "string" || (opciones && typeof opciones === "object" && opciones.path);
  const host = opciones && typeof opciones === "object" ? opciones.host : (typeof args[1] === "string" ? args[1] : undefined);
  if (!ipc && !esLoopback(host)) {
    const error = Object.assign(new Error(`Red externa bloqueada en pruebas: ${host}`), { code: "SELAH_RED_BLOQUEADA" });
    process.nextTick(() => this.destroy(error));
    return this;
  }
  return conectar.apply(this, args);
};
