// Permisos de cámara/pantalla. Solo consulta cuando el navegador lo permite.
export async function consultarPermisos(permissions = globalThis.navigator?.permissions || null) {
  const salida = { camara: "DESCONOCIDO", pantalla: "NO_CONSULTABLE" };
  if (!permissions?.query) return salida;
  for (const [clave, nombre] of [["camara", "camera"], ["pantalla", "display-capture"]]) {
    try {
      const estado = await permissions.query({ name: nombre });
      salida[clave] = estado.state || "DESCONOCIDO";
    } catch {
      salida[clave] = "NO_CONSULTABLE";
    }
  }
  return salida;
}

export function capacidadesMedia(mediaDevices = globalThis.navigator?.mediaDevices || null) {
  return {
    camara: Boolean(mediaDevices?.getUserMedia),
    pantalla: Boolean(mediaDevices?.getDisplayMedia),
    dispositivos: Boolean(mediaDevices?.enumerateDevices)
  };
}
