// Diagnóstico local del Vision Engine: contadores reales, sin secretos ni imágenes.
export function crearDiagnosticoVision() {
  const datos = {
    sesionesCreadas: 0,
    capturasValidas: 0,
    capturasRechazadas: 0,
    analisis: 0,
    ultimaDuracionMs: null,
    ultimoError: "",
    modificacionesLocales: 0
  };

  return {
    registrar(cambios = {}) {
      for (const [clave, valor] of Object.entries(cambios)) if (Object.hasOwn(datos, clave)) datos[clave] = valor;
    },
    captura(ok) { datos[ok ? "capturasValidas" : "capturasRechazadas"]++; },
    analisisTerminado(ms) { datos.analisis++; datos.ultimaDuracionMs = Math.max(0, Math.round(ms)); },
    error(mensaje) { datos.ultimoError = String(mensaje || "").slice(0, 160); },
    instantanea() { return { ...datos }; }
  };
}
