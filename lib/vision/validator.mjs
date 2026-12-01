// Validación del servidor para imágenes y modos de análisis.
export const MIME_PERMITIDOS = Object.freeze(["image/jpeg", "image/png", "image/webp"]);
export const MODOS_ANALISIS = Object.freeze([
  "general", "objetos", "documentos", "codigo", "graficos", "interfaz", "academico", "personalizado"
]);

export const LIMITES_IMAGEN = Object.freeze({
  minBase64: 100,
  maxBase64: 5_400_000,
  maxBytes: 4_000_000,
  maxPregunta: 500,
  maxAncho: 4096,
  maxAlto: 4096
});

export function validarImagen({ imagen, mime, ancho, alto } = {}) {
  const valor = String(imagen || "");
  const coincidencia = valor.match(/^data:([a-zA-Z0-9.+/-]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!coincidencia) return { ok: false, motivo: "La imagen debe venir en data URL base64" };
  const tipo = String(mime || coincidencia[1]).toLowerCase();
  if (!MIME_PERMITIDOS.includes(tipo)) return { ok: false, motivo: `Formato no permitido: ${tipo}` };
  if (coincidencia[1].toLowerCase() !== tipo) return { ok: false, motivo: "El MIME declarado no coincide con la imagen" };
  const base64 = coincidencia[2];
  if (base64.length < LIMITES_IMAGEN.minBase64) return { ok: false, motivo: "Imagen vacía o demasiado pequeña" };
  if (base64.length > LIMITES_IMAGEN.maxBase64) return { ok: false, motivo: "Imagen demasiado grande" };
  const bytes = Math.floor((base64.length * 3) / 4) - (base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0);
  if (bytes > LIMITES_IMAGEN.maxBytes) return { ok: false, motivo: "Supera el límite de bytes" };
  if (ancho !== undefined && ancho !== null && ancho !== "" && (Number(ancho) < 1 || Number(ancho) > LIMITES_IMAGEN.maxAncho)) return { ok: false, motivo: "Ancho inválido" };
  if (alto !== undefined && alto !== null && alto !== "" && (Number(alto) < 1 || Number(alto) > LIMITES_IMAGEN.maxAlto)) return { ok: false, motivo: "Alto inválido" };
  return { ok: true, mime: tipo, base64, bytes, ancho: Number(ancho) || null, alto: Number(alto) || null };
}

export function validarSolicitudVisual(body = {}) {
  const modo = String(body.modo || "general").toLowerCase();
  if (!MODOS_ANALISIS.includes(modo)) return { ok: false, motivo: "Modo de análisis no válido" };
  const pregunta = String(body.pregunta || "").slice(0, LIMITES_IMAGEN.maxPregunta);
  const imagen = validarImagen({ imagen: body.imagen, mime: body.mime, ancho: body.ancho, alto: body.alto });
  if (!imagen.ok) return imagen;
  return { ok: true, imagen, modo, pregunta, sesionId: String(body.sesionId || "").slice(0, 80) };
}
