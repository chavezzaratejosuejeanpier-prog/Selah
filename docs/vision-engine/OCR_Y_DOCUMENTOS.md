# OCR Y DOCUMENTOS

El modo `documentos` orienta al proveedor para identificar tipo de documento, secciones y texto legible, marcando lo ilegible como ilegible. No se completan palabras o cifras dudosas.

`ocr.mjs` declara `estado: "NO_DISPONIBLE"`: no hay Tesseract/Tesseract.js instalado. La extracción de texto depende del proveedor multimodal configurado, no de un motor OCR local independiente.

Flujo permitido: captura autorizada → análisis → texto extraído visible en la interfaz → opcionalmente convertir a nota o documento mediante herramientas existentes del Intelligence Core (con aprobación cuando corresponda).

No se instalan dependencias ni se descargan modelos. Antes de considerar Tesseract o Tesseract.js haría falta revisar documentación oficial, licencia y rendimiento.
