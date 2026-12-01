// Generadores OOXML enriquecidos, sin dependencias. Reutiliza zipStore de automation.mjs.
import { zipStore } from "../automation.mjs";

// Caracteres de control inválidos en XML 1.0 se quitan (corromperían el documento).
const esc = (s) => String(s ?? "").replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function protegerCelda(valor) {
  if (typeof valor === "number") return String(valor);
  const texto = String(valor ?? "");
  // Excel/LibreOffice evalúan "=", "+", "-", "@" incluso tras espacios; tab/CR/LF iniciales también.
  return /^\s*[=+\-@]|^[\t\r\n]/.test(texto) ? `'${texto}` : texto;
}

function contenidoDocx(espec) {
  const titulo = esc(espec.titulo || "Documento SELAH");
  const meta = [
    `<w:p><w:pPr><w:pStyle w:val="Subtitle"/></w:pPr><w:r><w:t>${esc(espec.fecha || "")}</w:t></w:r></w:p>`,
    espec.autor ? `<w:p><w:r><w:t>${esc(`Autor: ${espec.autor}`)}</w:t></w:r></w:p>` : "",
    `<w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr><w:r><w:t>${titulo}</w:t></w:r></w:p>`
  ];
  const partes = (espec.secciones || []).map((s) => {
    const parrafos = (s.parrafos || []).map((p) => `<w:p><w:r><w:t>${esc(p)}</w:t></w:r></w:p>`).join("");
    const lista = (s.lista || []).map((l) => `<w:p><w:pPr><w:pStyle w:val="ListParagraph"/></w:pPr><w:r><w:t>• ${esc(l)}</w:t></w:r></w:p>`).join("");
    let tabla = "";
    if (s.tabla?.cabeceras?.length) {
      const filas = [s.tabla.cabeceras, ...(s.tabla.filas || [])].map((f) =>
        `<w:tr>${f.map((c) => `<w:tc><w:p><w:r><w:t>${esc(protegerCelda(c))}</w:t></w:r></w:p></w:tc>`).join("")}</w:tr>`).join("");
      tabla = `<w:tbl><w:tblPr><w:tblBorders><w:top w:val="single"/><w:bottom w:val="single"/><w:left w:val="single"/><w:right w:val="single"/></w:tblBorders></w:tblPr>${filas}</w:tbl>`;
    }
    return `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>${esc(s.titulo || "Sección")}</w:t></w:r></w:p>${parrafos}${lista}${tabla}`;
  });
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${meta.join("")}${partes.join("")}<w:sectPr/></w:body></w:document>`;
}

function stylesDocx() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:rPr><w:i/><w:color w:val="5FD3C4"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:rPr><w:b/><w:sz w:val="28"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:pPr><w:ind w:left="360"/></w:pPr></w:style>
  </w:styles>`;
}

export function generarWordPro(espec = {}) {
  const nombre = String(espec.titulo || "Informe").replace(/[^a-zA-Z0-9áéíóúñÑ -]/g, "").trim().slice(0, 60) || "Informe";
  const datos = zipStore([
    { nombre: "[Content_Types].xml", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>` },
    { nombre: "_rels/.rels", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>` },
    { nombre: "word/_rels/document.xml.rels", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { nombre: "word/styles.xml", datos: stylesDocx() },
    { nombre: "word/document.xml", datos: contenidoDocx(espec) }
  ]);
  return { nombre: `${nombre}.docx`, mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", datos };
}

export function generarExcelPro(espec = {}) {
  const hojas = Array.isArray(espec.hojas) && espec.hojas.length ? espec.hojas.slice(0, 8) : [{ nombre: "Datos", filas: [] }];
  const archivos = [
    { nombre: "[Content_Types].xml", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>` },
    { nombre: "_rels/.rels", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { nombre: "xl/workbook.xml", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${hojas.map((h, i) => `<sheet name="${esc(String(h.nombre || `Hoja${i + 1}`).slice(0, 28))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>` },
    { nombre: "xl/styles.xml", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/></font><font><b/><sz val="11"/></font></fonts><fills count="1"><fill><patternFill patternType="none"/></fill></fills><borders count="1"><border/></borders><cellXfs count="2"><xf fontId="0"/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>` }
  ];
  archivos.push({ nombre: "xl/_rels/workbook.xml.rels", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${hojas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` });
  hojas.forEach((hoja, i) => {
    const filas = (hoja.filas || []).slice(0, 500).map((fila, ri) => `<row r="${ri + 1}">${fila.map((celda, ci) => {
      const letra = String.fromCharCode(65 + Math.min(25, ci));
      const valor = typeof celda === "number" && Number.isFinite(celda)
        ? `<c r="${letra}${ri + 1}"><v>${celda}</v></c>`
        : `<c r="${letra}${ri + 1}" t="inlineStr" s="${ri === 0 ? 1 : 0}"><is><t>${esc(protegerCelda(celda))}</t></is></c>`;
      return valor;
    }).join("")}</row>`).join("");
    const cols = hoja.anchos ? `<cols>${hoja.anchos.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${Number(w) || 12}" customWidth="1"/>`).join("")}</cols>` : "";
    archivos.push({ nombre: `xl/worksheets/sheet${i + 1}.xml`, datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${cols}<sheetData>${filas}</sheetData></worksheet>` });
  });
  const nombre = String(espec.titulo || "Datos").replace(/[^a-zA-Z0-9áéíóúñÑ -]/g, "").trim().slice(0, 60) || "Datos";
  return { nombre: `${nombre}.xlsx`, mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", datos: zipStore(archivos) };
}

export function generarPowerPointPro(espec = {}) {
  const diapos = (espec.diapositivas || []).slice(0, 20);
  const archivos = [
    { nombre: "[Content_Types].xml", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>${diapos.map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join("")}</Types>` },
    { nombre: "_rels/.rels", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>` },
    { nombre: "ppt/presentation.xml", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:sldIdLst>${diapos.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 1}"/>`).join("")}</p:sldIdLst><p:sldSz cx="9144000" cy="6858000"/></p:presentation>` },
    { nombre: "ppt/_rels/presentation.xml.rels", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${diapos.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`).join("")}</Relationships>` }
  ];
  diapos.forEach((d, i) => {
    const lineas = [`<p:sp><p:nvSpPr><p:cNvPr id="2" name="Titulo"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="914400" y="685800"/><a:ext cx="7315200" cy="1143000"/></a:xfrm></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="es-ES" sz="3200" b="1"/><a:t>${esc(d.titulo || "")}</a:t></a:r></a:p></p:txBody></p:sp>`];
    (d.lineas || []).slice(0, 8).forEach((l, j) => lineas.push(`<p:sp><p:nvSpPr><p:cNvPr id="${3 + j}" name="Texto"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="914400" y="${2057400 + j * 640080}"/><a:ext cx="7315200" cy="640080"/></a:xfrm></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="es-ES" sz="2000"/><a:t>• ${esc(l)}</a:t></a:r></a:p></p:txBody></p:sp>`));
    archivos.push({ nombre: `ppt/slides/slide${i + 1}.xml`, datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree>${lineas.join("")}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>` });
    archivos.push({ nombre: `ppt/slides/_rels/slide${i + 1}.xml.rels`, datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>` });
  });
  const nombre = String(espec.titulo || "Presentación").replace(/[^a-zA-Z0-9áéíóúñÑ -]/g, "").trim().slice(0, 60) || "Presentacion";
  return { nombre: `${nombre}.pptx`, mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", datos: zipStore(archivos) };
}

export function aCSV(hoja = {}) {
  const filas = hoja.filas || [];
  const esc = (v) => `"${protegerCelda(v).replace(/"/g, '""')}"`;
  return "\uFEFF" + filas.map((f) => f.map(esc).join(",")).join("\r\n");
}
