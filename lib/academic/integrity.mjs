// Integridad académica: similitud textual con metodología visible, nunca veredicto de plagio.
import { analizarPlagio } from "../plagio.mjs";

export function compararTextos(texto, fuentes = []) {
  const resultado = analizarPlagio(texto, fuentes);
  return {
    ok: resultado.ok,
    tipo: "INDICE_DE_SIMILITUD",
    metodo: resultado.metodo || "Jaccard de shingles (5 palabras) + coseno TF",
    puntaje: resultado.score ?? null,
    nivelCalculado: resultado.nivel || null,
    fuentesComparadas: (resultado.fuentes || []).map((f) => ({ nombre: f.nombre, palabras: f.palabras })),
    fragmentos: resultado.fragmentos || [],
    limitaciones: [
      "No detecta plagio demostrado, solo similitud con las fuentes proporcionadas.",
      "No consulta bases académicas privadas.",
      "No determina autoría ni intención."
    ],
    nota: "No se llama 'porcentaje de plagio' a este resultado."
  };
}
