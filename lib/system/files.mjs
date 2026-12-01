// File Intelligence: carpetas autorizadas, sin borrado y con protección de rutas.
import fs from "node:fs";
import path from "node:path";

const SENSIBLES = new Set([
  ".env", ".ssh", ".git", "id_rsa", "id_ed25519", "credentials", "cookies",
  "login data", "web data", "appdata", "ntuser.dat", "secrets", "key.pem"
]);

// Nombres de dispositivo de Windows (con o sin extensión): CON, NUL, COM1, LPT1…
const RESERVADOS = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(..*)?$/i;
const mismaRuta = (a, b) => process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b;
const dentroDe = (ruta, raiz) => mismaRuta(ruta, raiz) || (process.platform === "win32" ? ruta.toLowerCase() : ruta).startsWith((process.platform === "win32" ? raiz.toLowerCase() : raiz) + path.sep);

export function crearFileManager({ fsImpl = fs, ahora = () => new Date().toISOString(), maxResults = 100, maxDepth = 6 } = {}) {
  const raices = new Map();

  function registrarRaiz(userId, ruta) {
    if (!userId) return { ok: false, motivo: "Usuario requerido" };
    const abs = path.resolve(String(ruta || ""));
    try {
      if (!fsImpl.statSync(abs).isDirectory()) return { ok: false, motivo: "La ruta no es una carpeta" };
    } catch {
      return { ok: false, motivo: "La carpeta no existe o no es accesible" };
    }
    raices.set(String(userId), abs);
    return { ok: true, ruta: abs };
  }

  function raizDe(userId) { return raices.get(String(userId)) || null; }

  function resolver(userId, relativa) {
    const root = raizDe(userId);
    if (!root) return { ok: false, motivo: "No hay carpeta autorizada para este usuario" };
    const valor = String(relativa || "");
    if (valor.includes("\0")) return { ok: false, motivo: "Ruta inválida" };
    const abs = path.resolve(root, valor);
    if (!dentroDe(abs, root)) return { ok: false, motivo: "Fuera de la carpeta autorizada" };
    const partes = abs.slice(root.length).split(path.sep).filter(Boolean);
    if (partes.length > maxDepth) return { ok: false, motivo: "Profundidad excedida" };
    if (partes.some((p) => SENSIBLES.has(p.toLowerCase()) || p.toLowerCase().startsWith(".env"))) return { ok: false, motivo: "Ruta sensible no permitida" };
    // ":" = flujos alternos NTFS o unidad relativa; punto/espacio final y nombres de dispositivo los reinterpreta Windows.
    if (partes.some((p) => p.includes(":") || /[. ]$/.test(p) || RESERVADOS.test(p))) return { ok: false, motivo: "Nombre de archivo no permitido" };
    try {
      if (fsImpl.lstatSync(abs).isSymbolicLink()) return { ok: false, motivo: "Enlaces simbólicos no permitidos" };
    } catch {}
    // Enlaces o junctions en carpetas intermedias: la ruta real del ancestro existente más profundo debe seguir dentro de la raíz real.
    try {
      let existente = abs;
      while (!fsImpl.existsSync(existente) && existente !== root) existente = path.dirname(existente);
      if (!dentroDe(fsImpl.realpathSync.native(existente), fsImpl.realpathSync.native(root))) return { ok: false, motivo: "Fuera de la carpeta autorizada (enlace)" };
    } catch {
      return { ok: false, motivo: "Ruta no verificable" };
    }
    return { ok: true, ruta: abs, raiz: root };
  }

  function listar(userId, relativa = "", limite = 50) {
    const resuelto = resolver(userId, relativa);
    if (!resuelto.ok) return resuelto;
    try {
      const entradas = fsImpl.readdirSync(resuelto.ruta, { withFileTypes: true });
      return {
        ok: true, fuente: "archivos autorizados", ruta: resuelto.ruta,
        entradas: entradas.slice(0, Math.max(1, Math.min(maxResults, Number(limite) || 50))).map((e) => ({
          nombre: e.name.slice(0, 160), tipo: e.isDirectory() ? "carpeta" : "archivo"
        }))
      };
    } catch (error) {
      return { ok: false, motivo: String(error?.message || error).slice(0, 160) };
    }
  }

  function buscar(userId, { nombre = "", extension = "" } = {}, limite = 50) {
    const resuelto = resolver(userId, "");
    if (!resuelto.ok) return resuelto;
    const resultados = [];
    const buscado = String(nombre || "").toLowerCase().slice(0, 120);
    const ext = String(extension || "").toLowerCase().replace(/^\./, "").slice(0, 10);
    function recorrer(actual, profundidad) {
      if (resultados.length >= Math.min(maxResults, Number(limite) || 50) || profundidad > maxDepth) return;
      let entradas = [];
      try { entradas = fsImpl.readdirSync(actual, { withFileTypes: true }); } catch { return; }
      for (const e of entradas) {
        if (resultados.length >= Math.min(maxResults, Number(limite) || 50)) break;
        if (SENSIBLES.has(e.name.toLowerCase())) continue;
        const abs = path.join(actual, e.name);
        if (e.isSymbolicLink()) continue;
        if (e.isDirectory()) recorrer(abs, profundidad + 1);
        else if ((!buscado || e.name.toLowerCase().includes(buscado)) && (!ext || path.extname(e.name).toLowerCase() === `.${ext}`)) {
          try {
            const st = fsImpl.statSync(abs);
            resultados.push({ nombre: e.name.slice(0, 160), ruta: abs, bytes: st.size, modificado: st.mtime.toISOString() });
          } catch {}
        }
      }
    }
    recorrer(resuelto.ruta, 0);
    return { ok: true, fuente: "archivos autorizados", resultados };
  }

  function crearCarpeta(userId, relativa) {
    const resuelto = resolver(userId, relativa);
    if (!resuelto.ok) return resuelto;
    try {
      if (fsImpl.existsSync(resuelto.ruta)) return { ok: false, motivo: "Ya existe; no se sobrescribirá" };
      fsImpl.mkdirSync(resuelto.ruta, { recursive: false });
      return { ok: true, ruta: resuelto.ruta, verificado: fsImpl.existsSync(resuelto.ruta) };
    } catch (error) {
      return { ok: false, motivo: String(error?.message || error).slice(0, 160) };
    }
  }

  function copiar(userId, origen, destino) {
    const a = resolver(userId, origen);
    const b = resolver(userId, destino);
    if (!a.ok) return a;
    if (!b.ok) return b;
    try {
      if (!fsImpl.existsSync(a.ruta)) return { ok: false, motivo: "Archivo de origen no encontrado" };
      if (fsImpl.existsSync(b.ruta)) return { ok: false, motivo: "El destino ya existe; no se sobrescribirá" };
      const tam = fsImpl.statSync(a.ruta).size;
      if (tam > 20_000_000) return { ok: false, motivo: "Archivo demasiado grande" };
      fsImpl.copyFileSync(a.ruta, b.ruta, fs.constants.COPYFILE_EXCL);
      return { ok: true, origen: a.ruta, destino: b.ruta, bytes: tam, verificado: fsImpl.existsSync(b.ruta) };
    } catch (error) {
      return { ok: false, motivo: String(error?.message || error).slice(0, 160) };
    }
  }

  function renombrar(userId, origen, destino) {
    const a = resolver(userId, origen);
    const b = resolver(userId, destino);
    if (!a.ok) return a;
    if (!b.ok) return b;
    try {
      if (!fsImpl.existsSync(a.ruta)) return { ok: false, motivo: "Archivo no encontrado" };
      if (fsImpl.existsSync(b.ruta)) return { ok: false, motivo: "El destino ya existe; no se sobrescribirá" };
      fsImpl.renameSync(a.ruta, b.ruta);
      return { ok: true, origen: a.ruta, destino: b.ruta, verificado: fsImpl.existsSync(b.ruta) };
    } catch (error) {
      return { ok: false, motivo: String(error?.message || error).slice(0, 160) };
    }
  }

  return { registrarRaiz, raizDe, resolver, listar, buscar, crearCarpeta, copiar, renombrar, ahora };
}
