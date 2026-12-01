// Precarga de las pruebas (node --import): ninguna prueba ni servidor temporal puede usar credenciales reales.
// Las variables de credenciales quedan en "" (env() las trata como ausentes) y, como ya existen, cargarEnv no las
// rellena desde .env. Se leen solo los NOMBRES de .env, nunca los valores. Los servidores hijos heredan este entorno.
import fs from "node:fs";

const CREDENCIAL = /(KEY|TOKEN|SECRET|PASS|PWD|CREDENTIAL)/i;
let nombresEnv = [];
try {
  nombresEnv = fs.readFileSync(new URL("../.env", import.meta.url), "utf8").split(/\r?\n/)
    .map((l) => l.trim()).filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => l.slice(0, l.indexOf("=")).trim());
} catch { /* sin .env */ }
for (const nombre of new Set([...Object.keys(process.env), ...nombresEnv])) {
  if (CREDENCIAL.test(nombre)) process.env[nombre] = "";
}
