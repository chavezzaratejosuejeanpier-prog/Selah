// ==========================================================
// lib/automation.mjs · P2: manos y conectores
//   · Abrir aplicaciones con LISTA BLANQUEADA (nunca comandos libres)
//   · Telegram, Gmail y Calendar (tokens leídos de .env)
//   · Documentos .docx / .xlsx / .pptx reales (OOXML mínimo, sin librerías)
// ==========================================================
import fs from "node:fs";
import { spawn } from "node:child_process";
import { env } from "./env.mjs";

// ---------- APLICACIONES PERMITIDAS ----------
const CATALOGO = [
  { id: "notepad", nombre: "Bloc de notas", ruta: "C:\\Windows\\System32\\notepad.exe" },
  { id: "calc", nombre: "Calculadora", ruta: "C:\\Windows\\System32\\calc.exe" },
  { id: "explorer", nombre: "Explorador de archivos", ruta: "C:\\Windows\\explorer.exe" },
  { id: "chrome", nombre: "Google Chrome", ruta: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" },
  { id: "edge", nombre: "Microsoft Edge", ruta: "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe" },
  { id: "vscode", nombre: "Visual Studio Code", ruta: process.env.LOCALAPPDATA ? `${process.env.LOCALAPPDATA}\\Programs\\Microsoft VS Code\\Code.exe` : "" },
  { id: "pintar", nombre: "Paint", ruta: "C:\\Windows\\System32\\mspaint.exe" }
];

export function aplicacionesDisponibles() {
  return CATALOGO.filter((a) => a.ruta && fs.existsSync(a.ruta)).map(({ id, nombre }) => ({ id, nombre }));
}

export function abrirAplicacion(id) {
  const app = CATALOGO.find((a) => a.id === id);
  if (!app) throw new Error("Aplicación no permitida.");
  if (!app.ruta || !fs.existsSync(app.ruta)) throw new Error("La aplicación no está instalada en esta computadora.");
  const hijo = spawn(app.ruta, [], { detached: true, stdio: "ignore", windowsHide: false });
  hijo.unref();
  return { ok: true, nombre: app.nombre, id: app.id, pid: hijo.pid || null };
}

// ---------- TELEGRAM ----------
const escHtml = (valor) => String(valor)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function enviarTelegram(texto, chatId = "") {
  const token = env("TELEGRAM_BOT_TOKEN");
  const chat = chatId || env("TELEGRAM_CHAT_ID");
  if (!token || !chat) throw new Error("Configura TELEGRAM_BOT_TOKEN y TELEGRAM_CHAT_ID en .env.");
  const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chat, text: escHtml(String(texto).slice(0, 3000)), parse_mode: "HTML" }),
    signal: AbortSignal.timeout(15_000)
  });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok || !datos.ok) throw new Error(datos.description || `Telegram HTTP ${r.status}`);
  return { ok: true, proveedor: "Telegram" };
}

// ---------- GOOGLE (Gmail y Calendar) ----------
async function tokenGoogle() {
  const id = env("GOOGLE_CLIENT_ID"), secreto = env("GOOGLE_CLIENT_SECRET"), refresco = env("GOOGLE_REFRESH_TOKEN");
  if (!id || !secreto || !refresco) {
    throw new Error("Configura GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET y GOOGLE_REFRESH_TOKEN en .env.");
  }
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: id, client_secret: secreto, refresh_token: refresco, grant_type: "refresh_token" }),
    signal: AbortSignal.timeout(15_000)
  });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok || !datos.access_token) throw new Error(datos.error_description || "No se pudo obtener el token de Google.");
  return datos.access_token;
}

const b64url = (texto) => Buffer.from(texto, "utf8").toString("base64")
  .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export async function enviarGmail({ para, asunto, cuerpo }) {
  if (!para || !asunto || !cuerpo) throw new Error("Faltan para, asunto o cuerpo.");
  const destinatario = String(para).replace(/[\r\n]/g, " ").trim().slice(0, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destinatario)) {
    throw new Error("El destinatario no parece un correo válido.");
  }
  const token = await tokenGoogle();
  const mensaje = [
    `From: me`, `To: ${destinatario}`,
    `Subject: ${String(asunto).replace(/[\r\n]/g, " ").slice(0, 200)}`,
    "Content-Type: text/plain; charset=UTF-8", "", String(cuerpo).slice(0, 8000)
  ].join("\r\n");
  const r = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ raw: b64url(mensaje) }),
    signal: AbortSignal.timeout(20_000)
  });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(datos.error?.message || `Gmail HTTP ${r.status}`);
  return { ok: true, proveedor: "Gmail", id: datos.id };
}

export async function crearEvento({ titulo, inicio, fin, descripcion = "" }) {
  if (!titulo || !inicio) throw new Error("Faltan título o fecha de inicio.");
  const token = await tokenGoogle();
  const evento = {
    summary: String(titulo).slice(0, 200),
    description: String(descripcion).slice(0, 2000),
    start: { dateTime: inicio },
    end: { dateTime: fin || new Date(new Date(inicio).getTime() + 3600000).toISOString() }
  };
  const r = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(evento),
    signal: AbortSignal.timeout(20_000)
  });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(datos.error?.message || `Calendar HTTP ${r.status}`);
  return { ok: true, proveedor: "Google Calendar", id: datos.id };
}

export function estadoConectores() {
  return {
    telegram: Boolean(env("TELEGRAM_BOT_TOKEN") && env("TELEGRAM_CHAT_ID")),
    gmail: Boolean(env("GOOGLE_CLIENT_ID") && env("GOOGLE_CLIENT_SECRET") && env("GOOGLE_REFRESH_TOKEN")),
    calendario: Boolean(env("GOOGLE_REFRESH_TOKEN"))
  };
}

// ==========================================================
// DOCUMENTOS OOXML MÍNIMOS (ZIP sin compresión + CRC32)
// ==========================================================
function tablaCrc() {
  const tabla = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    tabla[n] = c >>> 0;
  }
  return tabla;
}
const CRC = tablaCrc();
function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (const b of buf) c = CRC[(c ^ b) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

export function zipStore(archivos) {
  const piezas = [], central = [];
  let desplazamiento = 0;
  for (const archivo of archivos) {
    const nombre = Buffer.from(archivo.nombre, "utf8");
    const datos = Buffer.isBuffer(archivo.datos) ? archivo.datos : Buffer.from(archivo.datos, "utf8");
    const crc = crc32(datos);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6); local.writeUInt16LE(0, 8);
    local.writeUInt16LE(0, 10); local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(datos.length, 18); local.writeUInt32LE(datos.length, 22);
    local.writeUInt16LE(nombre.length, 26); local.writeUInt16LE(0, 28);
    piezas.push(local, nombre, datos);

    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6);
    c.writeUInt16LE(0, 8); c.writeUInt16LE(0, 10); c.writeUInt16LE(0, 12); c.writeUInt16LE(0, 14);
    c.writeUInt32LE(crc, 16); c.writeUInt32LE(datos.length, 20); c.writeUInt32LE(datos.length, 24);
    c.writeUInt16LE(nombre.length, 28); c.writeUInt16LE(0, 30); c.writeUInt16LE(0, 32);
    c.writeUInt16LE(0, 34); c.writeUInt16LE(0, 36); c.writeUInt32LE(0, 38);
    c.writeUInt32LE(desplazamiento, 42);
    central.push(c, nombre);
    desplazamiento += local.length + nombre.length + datos.length;
  }
  const tamCentral = central.reduce((s, b) => s + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4); eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(archivos.length, 8); eocd.writeUInt16LE(archivos.length, 10);
  eocd.writeUInt32LE(tamCentral, 12); eocd.writeUInt32LE(desplazamiento, 16);
  eocd.writeUInt16LE(0, 20);
  return Buffer.concat([...piezas, ...central, eocd]);
}

const esc = (t) => String(t ?? "").replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
const CT_DOCX = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`;

function generarDocx(titulo, lineas) {
  const cuerpo = [
    `<w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr><w:r><w:t>${esc(titulo)}</w:t></w:r></w:p>`,
    ...lineas.map((l) => `<w:p><w:r><w:t>${esc(l)}</w:t></w:r></w:p>`)
  ].join("");
  const documento = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${cuerpo}<w:sectPr/></w:body></w:document>`;
  return zipStore([
    { nombre: "[Content_Types].xml", datos: CT_DOCX },
    { nombre: "_rels/.rels", datos: RELS },
    { nombre: "word/document.xml", datos: documento }
  ]);
}

const CT_XLSX = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`;
const RELS_XLSX = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
const WB_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`;

function generarXlsx(titulo, lineas) {
  const celdas = [];
  [titulo, ...lineas].forEach((valor, fila) => {
    celdas.push(`<row r="${fila + 1}"><c r="A${fila + 1}" t="inlineStr"><is><t>${esc(valor)}</t></is></c></row>`);
  });
  const hoja = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${celdas.join("")}</sheetData></worksheet>`;
  const libro = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="SELAH" sheetId="1" r:id="rId1"/></sheets></workbook>`;
  return zipStore([
    { nombre: "[Content_Types].xml", datos: CT_XLSX },
    { nombre: "_rels/.rels", datos: RELS_XLSX },
    { nombre: "xl/workbook.xml", datos: libro },
    { nombre: "xl/_rels/workbook.xml.rels", datos: WB_RELS },
    { nombre: "xl/worksheets/sheet1.xml", datos: hoja }
  ]);
}

const CT_PPTX = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/></Types>`;
const RELS_PPTX = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>`;
const PRES_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/></Relationships>`;
const SLIDE_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>`;

function generarPptx(titulo, lineas) {
  const shapes = [];
  const añadir = (texto, top, size) => shapes.push(
    `<p:sp><p:nvSpPr><p:cNvPr id="${shapes.length + 2}" name="Texto"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="914400" y="${top}"/><a:ext cx="6858000" cy="914400"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="es-ES" sz="${size}"/><a:t>${esc(texto)}</a:t></a:r></a:p></p:txBody></p:sp>`
  );
  añadir(titulo, 914400, 3600);
  lineas.slice(0, 10).forEach((l, i) => añadir("• " + l, 2000000 + i * 700000, 2000));
  const diapositiva = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${shapes.join("")}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
  const presentacion = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:sldMasterIdLst/><p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst><p:sldSz cx="9144000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`;
  return zipStore([
    { nombre: "[Content_Types].xml", datos: CT_PPTX },
    { nombre: "_rels/.rels", datos: RELS_PPTX },
    { nombre: "ppt/presentation.xml", datos: presentacion },
    { nombre: "ppt/_rels/presentation.xml.rels", datos: PRES_RELS },
    { nombre: "ppt/slides/slide1.xml", datos: diapositiva },
    { nombre: "ppt/slides/_rels/slide1.xml.rels", datos: SLIDE_RELS }
  ]);
}

export function generarDocumento({ tipo, titulo, lineas = [] }) {
  const seguras = Array.isArray(lineas) ? lineas.slice(0, 200).map((l) => String(l).slice(0, 500)) : [];
  const nombreBase = String(titulo || "SELAH").replace(/[^a-zA-Z0-9áéíóúñÑ -]/g, "").trim().slice(0, 60) || "SELAH";
  if (tipo === "docx") return { nombre: `${nombreBase}.docx`, mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", datos: generarDocx(nombreBase, seguras) };
  if (tipo === "xlsx") return { nombre: `${nombreBase}.xlsx`, mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", datos: generarXlsx(nombreBase, seguras) };
  if (tipo === "pptx") return { nombre: `${nombreBase}.pptx`, mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", datos: generarPptx(nombreBase, seguras) };
  throw new Error("Tipo de documento no soportado.");
}
