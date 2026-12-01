// Métricas reales del Vision Engine del servidor, sin imágenes ni secretos.
export function crearDiagnosticoVisionServer() {
  const datos = {
    solicitudes: 0,
    exitosas: 0,
    fallidas: 0,
    ultimaDuracionMs: null,
    ultimoEstado: null,
    ultimoError: "",
    bytesUltimaImagen: 0,
    modoUltimo: null
  };

  return {
    inicio() { datos.solicitudes++; return Date.now(); },
    fin(inicioMs, resultado) {
      datos.ultimaDuracionMs = Math.max(0, Date.now() - inicioMs);
      datos.ultimoEstado = resultado?.estado || (resultado?.ok ? "VERIFICADO" : "FALLIDO");
      datos.ultimoError = String(resultado?.motivo || "").slice(0, 160);
      datos.bytesUltimaImagen = Number(resultado?.bytes || 0);
      datos.modoUltimo = resultado?.modo || datos.modoUltimo;
      if (resultado?.ok) datos.exitosas++; else datos.fallidas++;
    },
    instantanea() { return { ...datos }; }
  };
}
