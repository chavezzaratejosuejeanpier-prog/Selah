// Privacy Router: clasifica antes de transmitir; bloquea secretos y sensibles.
export function clasificarDatos(tipo = "PUBLICA") {
  const permitidos = ["PUBLICA", "PERSONAL", "PRIVADA", "SENSIBLE", "SECRETA"];
  return permitidos.includes(tipo) ? tipo : "DESCONOCIDA";
}

export function evaluarEnvio({
  tipo = "PUBLICA", modo = "AUTOMATICO", autorizado = false, proveedorExterno = false,
  categoria = "general"
} = {}) {
  const clasificacion = clasificarDatos(tipo);
  if (modo === "SOLO_LOCAL" || modo === "SIN_IA_EXTERNA") {
    return { permitido: false, motivo: "Modo local activo", clasificacion };
  }
  if (clasificacion === "SECRETA") return { permitido: false, motivo: "Secreto: nunca se transmite", clasificacion };
  if (clasificacion === "SENSIBLE" && !autorizado) {
    return { permitido: false, motivo: "Dato sensible requiere autorización específica", clasificacion };
  }
  if (clasificacion === "PRIVADA" && !autorizado) {
    return { permitido: false, motivo: "Dato privado requiere autorización", clasificacion };
  }
  if (categoria === "diario" || categoria === "bienestar" || categoria === "educacion") {
    if (!autorizado) return { permitido: false, motivo: `${categoria} no se envía por defecto`, clasificacion };
  }
  if (!proveedorExterno) return { permitido: true, motivo: "Procesamiento local", clasificacion };
  return { permitido: true, motivo: "Datos mínimos autorizados", clasificacion };
}
