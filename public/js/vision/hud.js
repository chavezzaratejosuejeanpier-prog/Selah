// HUD: estado operativo real, sin métricas inventadas.
export function estadoHUD({ sesion = null, captura = null, proveedor = null, estado = "IDLE", permisos = {} } = {}) {
  return {
    estado,
    fuente: sesion?.tipo || "sin-captura",
    sesionId: sesion?.id || null,
    resolucion: captura?.ancho && captura?.alto ? `${captura.ancho}×${captura.alto}` : null,
    bytes: Number(captura?.bytes || 0),
    proveedor: proveedor?.id || "no-seleccionado",
    disponible: Boolean(proveedor?.disponible),
    camara: permisos?.camara || "DESCONOCIDO",
    pantalla: permisos?.pantalla || "NO_CONSULTABLE",
    expira: sesion?.expira ? new Date(sesion.expira).toISOString() : null,
    nota: "La vista previa muestra exactamente el frame que se enviaría."
  };
}

export function textoPrivacidad(fuente) {
  if (fuente === "pantalla") {
    return "La captura de pantalla se analizará con un proveedor externo si está configurado. Revisa antes de enviar si contiene contraseñas o datos privados.";
  }
  if (fuente === "archivo") {
    return "La imagen seleccionada se analizará con un proveedor externo si está configurado. SELAH no la guarda sin tu consentimiento.";
  }
  return "La cámara solo está activa mientras tú la mantienes. El frame se envía al proveedor de IA cuando pulsas analizar.";
}
