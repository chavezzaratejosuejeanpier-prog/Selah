// OCR local: NO_DISPONIBLE. La extracción de texto depende del proveedor multimodal.
export function estadoOCR() {
  return {
    estado: "NO_DISPONIBLE",
    motor: null,
    detalle: "No hay motor OCR local instalado. La lectura de texto se realiza, cuando está disponible, mediante el proveedor multimodal.",
    instalado: false
  };
}

export function contratoOCRLocal({ nombre = "tesseract", disponible = false, version = null } = {}) {
  return {
    id: nombre,
    disponible: Boolean(disponible),
    version,
    estado: disponible ? "CONFIGURADO" : "NO_DISPONIBLE",
    nota: "Evaluar documentación oficial y licencia antes de instalar. No se instala automáticamente."
  };
}
