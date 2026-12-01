// ==========================================================
// lib/herramientas.mjs · Catálogo preparatorio para el futuro
// Intelligence Core. SOLO descriptores: no ejecuta nada.
// El orquestador no existe todavía; no se habilita tool calling.
// ==========================================================

export const RIESGOS = Object.freeze(["READ_ONLY", "WRITE", "SYSTEM", "EXTERNAL", "SENSITIVE"]);

const herramienta = (datos) => Object.freeze({
  aprobacion: false,
  cancelable: false,
  timeoutMs: 15_000,
  dependencia: "local",
  ...datos
});

export const HERRAMIENTAS = Object.freeze([
  herramienta({
    nombre: "clima", descripcion: "Pronóstico actual y de 7 días para unas coordenadas.",
    parametros: [{ nombre: "lat", tipo: "number", requerido: true }, { nombre: "lon", tipo: "number", requerido: true }],
    validacion: { lat: [-90, 90], lon: [-180, 180] },
    respuesta: "objeto con actual, porHora, porDia y fuente",
    permisos: [], riesgo: "READ_ONLY", dependencia: "Open-Meteo"
  }),
  herramienta({
    nombre: "sismos", descripcion: "Sismos recientes del feed público de USGS.",
    parametros: [{ nombre: "min", tipo: "string", requerido: false, permitido: ["2.5", "4.5", "todos"] }],
    validacion: { maximo: "100 eventos" },
    respuesta: "lista de sismos con magnitud, lugar, profundidad y enlace",
    permisos: [], riesgo: "READ_ONLY", dependencia: "USGS"
  }),
  herramienta({
    nombre: "noticias", descripcion: "Titulares recientes de Google News RSS.",
    parametros: [{ nombre: "tema", tipo: "string", requerido: false }, { nombre: "limite", tipo: "integer", requerido: false }],
    validacion: { tema: 120, limite: [1, 20] },
    respuesta: "lista de {titulo, enlace, fecha, fuente}",
    permisos: [], riesgo: "READ_ONLY", dependencia: "Google News RSS"
  }),
  herramienta({
    nombre: "busqueda", descripcion: "Resumen corto desde Wikipedia o titulares recientes.",
    parametros: [{ nombre: "q", tipo: "string", requerido: true }],
    validacion: { q: [2, 120] },
    respuesta: "{ok, tipo, titulo, texto, fuente, enlace}",
    permisos: [], riesgo: "READ_ONLY", dependencia: "Wikipedia / Google News"
  }),
  herramienta({
    nombre: "memoria", descripcion: "Guardar o listar recuerdos del usuario actual.",
    parametros: [{ nombre: "accion", tipo: "string", requerido: true, permitido: ["guardar", "listar", "borrar"] }, { nombre: "texto", tipo: "string", requerido: false }],
    validacion: { texto: [3, 240], maximoRecuerdos: 20 },
    respuesta: "lista de recuerdos o confirmación",
    permisos: ["escribir"], riesgo: "WRITE", aprobacion: true, dependencia: "SQLite local"
  }),
  herramienta({
    nombre: "notas", descripcion: "Crear o buscar notas personales.",
    parametros: [{ nombre: "accion", tipo: "string", requerido: true, permitido: ["crear", "buscar"] }, { nombre: "titulo", tipo: "string" }, { nombre: "cuerpo", tipo: "string" }],
    validacion: { titulo: [1, 120], cuerpo: [1, 8000] },
    respuesta: "id creado o lista de notas",
    permisos: ["escribir"], riesgo: "WRITE", aprobacion: true, dependencia: "SQLite local"
  }),
  herramienta({
    nombre: "tareas", descripcion: "Crear, listar o marcar metas.",
    parametros: [{ nombre: "accion", tipo: "string", requerido: true, permitido: ["crear", "listar", "marcar"] }, { nombre: "titulo", tipo: "string" }],
    validacion: { titulo: [1, 160] },
    respuesta: "id creado o lista de tareas",
    permisos: ["escribir"], riesgo: "WRITE", aprobacion: true, dependencia: "SQLite local"
  }),
  herramienta({
    nombre: "agenda", descripcion: "Crear avisos programados en hora local.",
    parametros: [{ nombre: "nombre", tipo: "string", requerido: true }, { nombre: "hora", tipo: "string", requerido: true, formato: "HH:MM" }, { nombre: "accion", tipo: "string", permitido: ["resumen", "pausa", "texto"] }],
    validacion: { nombre: [1, 80], hora: "HH:MM" },
    respuesta: "id de la programación",
    permisos: ["escribir"], riesgo: "WRITE", aprobacion: true, dependencia: "SQLite local + scheduler"
  }),
  herramienta({
    nombre: "documentos", descripcion: "Generar .docx, .xlsx o .pptx válidos sin librerías.",
    parametros: [{ nombre: "tipo", tipo: "string", requerido: true, permitido: ["docx", "xlsx", "pptx"] }, { nombre: "titulo", tipo: "string" }, { nombre: "lineas", tipo: "array" }],
    validacion: { titulo: [1, 60], lineas: 200, cadaLinea: 500 },
    respuesta: "{nombre, mime, base64, bytes}",
    permisos: ["herramientas"], riesgo: "WRITE", aprobacion: true, dependencia: "OOXML local", timeoutMs: 10_000
  }),
  herramienta({
    nombre: "aplicaciones", descripcion: "Abrir una aplicación de la lista blanca de Windows.",
    parametros: [{ nombre: "id", tipo: "string", requerido: true, permitido: ["notepad", "calc", "explorer", "chrome", "edge", "vscode", "pintar"] }],
    validacion: { id: "lista blanca" },
    respuesta: "{ok, nombre}",
    permisos: ["herramientas"], riesgo: "SYSTEM", aprobacion: true, dependencia: "Windows", timeoutMs: 5_000
  }),
  herramienta({
    nombre: "vision", descripcion: "Describir un frame de cámara o pantalla.",
    parametros: [{ nombre: "imagen", tipo: "string", requerido: true, formato: "data:image/jpeg;base64" }, { nombre: "pregunta", tipo: "string" }],
    validacion: { imagen: [100, 4_000_000], pregunta: 500 },
    respuesta: "{ok, texto, proveedor, modelo}",
    permisos: ["herramientas"], riesgo: "EXTERNAL", aprobacion: true, dependencia: "Gemini", timeoutMs: 60_000, cancelable: true
  }),
  herramienta({
    nombre: "estado", descripcion: "Telemetría real del servidor y diagnóstico de proveedores.",
    parametros: [],
    validacion: {},
    respuesta: "{servidor, baseDatos, proveedores, comprobacionPrevia}",
    permisos: ["administrar"], riesgo: "READ_ONLY", dependencia: "local", timeoutMs: 5_000
  })
]);

export function validarHerramientas(lista = HERRAMIENTAS) {
  const errores = [];
  const nombres = new Set();
  for (const h of lista) {
    if (!h.nombre || nombres.has(h.nombre)) errores.push(`Nombre duplicado o vacío: ${h.nombre}`);
    nombres.add(h.nombre);
    for (const campo of ["descripcion", "respuesta", "permisos", "riesgo"]) {
      if (!h[campo]) errores.push(`${h.nombre}: falta ${campo}`);
    }
    if (!RIESGOS.includes(h.riesgo)) errores.push(`${h.nombre}: riesgo no válido`);
    if (!Array.isArray(h.parametros)) errores.push(`${h.nombre}: parámetros no válidos`);
    if (!Number.isFinite(h.timeoutMs) || h.timeoutMs <= 0) errores.push(`${h.nombre}: timeout inválido`);
  }
  return { ok: errores.length === 0, errores };
}
