const base = `http://127.0.0.1:${process.env.DEMO_PORT || 4174}`;
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
let listo = false;
for (let i = 0; i < 60 && !listo; i++) {
  try { listo = (await fetch(base + "/api/health")).ok; } catch {}
  if (!listo) await esperar(100);
}
if (!listo) {
  console.error("Demo apagada. Ejecuta primero demo/iniciar-demo.cmd");
  process.exit(1);
}

let cookie = "";
async function pedir(metodo, ruta, cuerpo) {
  const r = await fetch(base + ruta, {
    method: metodo,
    headers: { "Content-Type": "application/json", Origin: base, ...(cookie ? { Cookie: cookie } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined
  });
  const setCookie = r.headers.getSetCookie?.() || [];
  if (setCookie.length) cookie = setCookie.map((c) => c.split(";")[0]).join("; ");
  return { status: r.status, datos: await r.json().catch(() => ({})) };
}

await pedir("POST", "/api/dev/login", { nombre: "Ana Torres" });
const resultados = [];
const registrar = (tipo, nombre, r, detalle = "") => resultados.push({
  tipo, nombre, estado: r.status,   detalle: String(detalle || r.datos.respuesta || r.datos.error || (r.datos.ok === false ? "sin datos externos" : "")).slice(0, 110)
});

registrar("LOCAL", "Saludo y personalidad", await pedir("POST", "/api/chat", { mensaje: "Hola SELAH, ¿qué puedes hacer?" }));
registrar("LOCAL", "Consulta de memoria", await pedir("POST", "/api/chat", { mensaje: "¿Qué recuerdas?" }));
registrar("LOCAL", "Gestión de tareas", await pedir("POST", "/api/chat", { mensaje: "Mis tareas" }));
const hardware = await pedir("GET", "/api/system/info");
registrar("LOCAL", "Hardware real", hardware, `${hardware.datos.nucleosLogicos} núcleos lógicos`);
registrar("LOCAL", "Lista de aplicaciones", await pedir("GET", "/api/apps"));
registrar("LOCAL", "Herramientas disponibles", await pedir("GET", "/api/intelligence/status"), "catálogo local");
const doc = await pedir("POST", "/api/documents", { tipo: "docx", titulo: "Demo local", lineas: ["Dato sintético"] });
registrar("LOCAL", "Documento Word", doc, `${doc.datos.bytes || 0} bytes`);
const intencion = await pedir("POST", "/api/chat", { mensaje: "crea una tarea: Demo de feria" });
if (intencion.datos.requiereAprobacion) {
  registrar("LOCAL", "Acción con aprobación", await pedir("POST", "/api/intents/aprobar", { id: intencion.datos.intencion.id, aprobar: true }));
} else registrar("LOCAL", "Acción con aprobación", intencion);
const rechazable = await pedir("POST", "/api/chat", { mensaje: "crea una tarea: Demo RECHAZADA" });
if (rechazable.datos.requiereAprobacion) await pedir("POST", "/api/intents/aprobar", { id: rechazable.datos.intencion.id, aprobar: false });
const tareas = await pedir("GET", "/api/tasks");
const ejecutada = (tareas.datos.tareas || []).some((x) => /Demo RECHAZADA/.test(x.title));
registrar("LOCAL", "Rechazo no ejecuta", tareas, ejecutada ? "ERROR: la tarea rechazada se creó" : "rechazada: no se creó la tarea");
registrar("LOCAL", "Modo feria y protocolo (UI)", await pedir("GET", "/api/health"), "abre #/feria/crisis y «Protocolo de presentación»");

registrar("EXTERNO (sin autorización)", "Clima / sismos", await pedir("GET", "/api/weather"), "bloqueado en demo; sin red externa");
registrar("NO DISPONIBLE", "Gmail y Calendar", await pedir("GET", "/api/connectors/capabilities?proveedor=gmail"), "sin credenciales");
registrar("PENDIENTE DE VALIDACIÓN FÍSICA", "Cámara / pantalla / micrófono", await pedir("GET", "/api/vision/status"), "requiere consentimiento en navegador");
registrar("PENDIENTE DE AUTORIZACIÓN", "Gemini real", await pedir("GET", "/api/diagnostics"), "sin clave en demo; contrato simulado en tests");

console.log(JSON.stringify({ base, cuenta: "Ana Torres (sintética)", resultados }, null, 2));
