// Detección pasiva de Ollama. No instala, no descarga, no escanea red.
import fs from "node:fs";

export const ENDPOINT_LOCAL = "http://127.0.0.1:11434";

export function detectarOllama({
  existe = fs.existsSync, plataforma = process.platform,
  rutas = [
    ...(process.env.LOCALAPPDATA ? [`${process.env.LOCALAPPDATA}\\Programs\\Ollama\\ollama.exe`] : []),
    "C:\\Program Files\\Ollama\\ollama.exe",
    "/usr/local/bin/ollama",
    "/usr/bin/ollama"
  ]
} = {}) {
  const instalado = rutas.some((r) => { try { return existe(r); } catch { return false; } });
  return {
    estado: instalado ? "CONFIGURADO" : "NO_DISPONIBLE",
    instalado,
    endpoint: ENDPOINT_LOCAL,
    modeloDetectado: false,
    verificable: false,
    nota: "No se realizó ninguna solicitud al endpoint local. La presencia del ejecutable no prueba capacidades ni modelos."
  };
}

export function estadoLocalGeneral({ ollama = detectarOllama(), base = "DISPONIBLE" } = {}) {
  return {
    nucleioreglas: base,
    ollama,
    embeddings: { estado: "NO_DISPONIBLE", nota: "Sin proveedor de embeddings verificado." },
    voz: { estado: "NO_DISPONIBLE", nota: "Sin motores locales instalados." },
    ocr: { estado: "NO_DISPONIBLE", nota: "Sin OCR local instalado." }
  };
}
