// Router de proveedores: privacidad primero, nunca cambia a pago automáticamente.
export const MODOS = Object.freeze(["AUTOMATICO", "SOLO_LOCAL", "PROVEEDOR_PREFERIDO", "SIN_IA_EXTERNA"]);

export function crearProviderRouter({
  registry, capabilities, claves = {}, preferencias = {}, ahora = Date.now
} = {}) {
  function seleccionar({ tarea = "TEXT_GENERATION", modo = null, datos = "PUBLICA", proveedorSolicitado = null, conectividad = true } = {}) {
    const modoActivo = MODOS.includes(modo) ? modo : (preferencias.aiMode || "AUTOMATICO");
    const local = ["local-rules"];
    const externos = ["gemini", "openai", "anthropic", "github-models"];
    const razones = [];

    if (modoActivo === "SOLO_LOCAL" || modoActivo === "SIN_IA_EXTERNA") {
      razones.push("Modo sin IA externa activo");
      return { ok: true, proveedor: "local-rules", modo: modoActivo, razones, externo: false, datosEnviados: false };
    }
    if (["PRIVADA", "SENSIBLE", "SECRETA"].includes(datos)) {
      razones.push(`Datos ${datos}: no se transmiten sin autorización específica`);
      return { ok: true, proveedor: "local-rules", modo: modoActivo, razones, externo: false, datosEnviados: false };
    }
    if (!conectividad) {
      razones.push("Sin conectividad");
      return { ok: true, proveedor: "local-rules", modo: modoActivo, razones, externo: false, datosEnviados: false };
    }

    // OpenAI nunca entra como respaldo automático: solo si se pide o es el preferido.
    const respaldo = externos.filter((p) => p !== "openai");
    const candidatos = proveedorSolicitado
      ? [proveedorSolicitado].filter((p) => externos.includes(p))
      : (preferencias.preferredProvider && externos.includes(preferencias.preferredProvider)
        ? [preferencias.preferredProvider, ...respaldo.filter((p) => p !== preferencias.preferredProvider)]
        : respaldo);

    for (const id of candidatos) {
      const conector = registry.obtener(id);
      const configurado = conector?.configurado && (conector.credenciales || []).some((k) => Boolean(claves[k]));
      if (!configurado) { razones.push(`${id}: sin configurar`); continue; }
      if (!capabilities.soporta(id, tarea)) { razones.push(`${id}: capacidad ${tarea} no soportada`); continue; }
      const estado = conector.estado;
      if (["ERROR_AUTENTICACION", "LIMITE_ALCANZADO", "SIN_CONEXION", "DESHABILITADO", "NO_DISPONIBLE"].includes(estado)) {
        razones.push(`${id}: estado ${estado}`);
        continue;
      }
      return {
        ok: true, proveedor: id, modo: modoActivo, razones,
        externo: true, datosEnviados: true,
        nota: "Coste desconocido: no se cambia automáticamente a servicios de pago."
      };
    }
    razones.push("Fallback determinista");
    return { ok: true, proveedor: "local-rules", modo: modoActivo, razones, externo: false, datosEnviados: false };
  }
  return { seleccionar, modos: MODOS };
}
