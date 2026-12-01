// Validación y preparación de capturas. No decodificapor defecto; valida metadatos.
export const FORMATOS_PERMITIDOS = Object.freeze({
  "image/jpeg": "data:image/jpeg;base64,",
  "image/png": "data:image/png;base64,",
  "image/webp": "data:image/webp;base64,"
});

export const LIMITES = Object.freeze({
  maxBytes: 4_000_000,
  maxDimension: 4096,
  minCaracteres: 100
});

export function parsearDataUrl(dataUrl) {
  const valor = String(dataUrl || "");
  const coincidencia = valor.match(/^data:([a-zA-Z0-9.+/-]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!coincidencia) return { ok: false, motivo: "Formato de imagen no válido" };
  const mime = coincidencia[1].toLowerCase();
  if (!Object.hasOwn(FORMATOS_PERMITIDOS, mime)) return { ok: false, motivo: `Formato no permitido: ${mime}` };
  const base64 = coincidencia[2];
  const bytes = Math.floor((base64.length * 3) / 4) - (base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0);
  return { ok: true, mime, base64, bytes };
}

export function validarCaptura(dataUrl, opciones = {}) {
  const limite = opciones.maxBytes || LIMITES.maxBytes;
  const parsed = parsearDataUrl(dataUrl);
  if (!parsed.ok) return { ok: false, motivo: parsed.motivo };
  if (parsed.base64.length < (opciones.minCaracteres || LIMITES.minCaracteres)) {
    return { ok: false, motivo: "La imagen está vacía o es demasiado pequeña" };
  }
  if (parsed.bytes > limite) return { ok: false, motivo: `La imagen supera el límite de ${limite} bytes`, bytes: parsed.bytes };
  return { ...parsed, ok: true };
}

/** Captura un frame desde un elemento video usando Canvas (solo en navegador). */
export function capturarDeVideo(video, { maxAncho = 900, calidad = 0.72, canvasFactory = null } = {}) {
  if (!video || !video.videoWidth) return { ok: false, motivo: "No hay imagen de video disponible" };
  const escala = Math.min(1, maxAncho / video.videoWidth);
  const ancho = Math.max(1, Math.round(video.videoWidth * escala));
  const alto = Math.max(1, Math.round(video.videoHeight * escala));
  const Crear = canvasFactory || (() => document.createElement("canvas"));
  const lienzo = Crear();
  lienzo.width = ancho;
  lienzo.height = alto;
  const contexto = lienzo.getContext("2d");
  contexto.drawImage(video, 0, 0, ancho, alto);
  const dataUrl = lienzo.toDataURL("image/jpeg", calidad);
  return { ok: true, dataUrl, ancho, alto, bytes: validarCaptura(dataUrl).bytes || null };
}
