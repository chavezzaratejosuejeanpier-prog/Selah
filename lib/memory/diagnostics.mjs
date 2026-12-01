// Métricas reales de recuperación. Sin porcentajes de precisión inventados.
import { estadoSemantico } from "./embeddings.mjs";

export function crearDiagnosticoMemoria() {
  const datos = {
    recuperaciones: 0,
    ultimaConsultaMs: null,
    ultimosRecuperados: 0,
    totalActivos: 0,
    totalArchivados: 0,
    duplicadosDetectados: 0,
    eliminaciones: 0,
    actualizaciones: 0,
    fts5: "SIN_VERIFICAR",
    actualizado: null
  };

  return {
    registrar(cambios = {}) {
      for (const [clave, valor] of Object.entries(cambios)) if (Object.hasOwn(datos, clave)) datos[clave] = valor;
      datos.actualizado = new Date().toISOString();
    },
    recuperacion({ duracionMs, recuperados }) {
      datos.recuperaciones++;
      datos.ultimaConsultaMs = Math.max(0, Math.round(duracionMs));
      datos.ultimosRecuperados = recuperados;
      datos.actualizado = new Date().toISOString();
    },
    instantanea() {
      const semantico = estadoSemantico();
      return {
        ...datos,
        busqueda: datos.fts5 === "DISPONIBLE" ? "TEXTUAL_FTS5" : "TEXTUAL_LIKE",
        embeddings: semantico,
        nota: "La búsqueda textual no es búsqueda vectorial."
      };
    }
  };
}
