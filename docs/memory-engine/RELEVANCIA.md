# RELEVANCIA

Pesos configurables en `relevance.mjs`:

| Factor | Peso | Justificación |
|---|---|---|
| Coincidencia textual | 0.35 | Señal principal y verificable |
| Etiquetas | 0.15 | Refuerza temas declarados |
| Categoría | 0.10 | Conexión temática débil |
| Vigencia | 0.15 | Evita usar datos vencidos |
| Recencia | 0.10 | Desempate suave, no criterio único |
| Importancia | 0.10 | Valor declarado por el usuario/clasificador |
| Proyecto | 0.05 | Contexto de proyecto explícito |

La función devuelve `{ puntaje, motivos, vigente }`. **No es una probabilidad de verdad**: un recuerdo relevante puede estar equivocado. Los motivos se muestran en el panel como explicación operativa.

Casos de prueba: un recuerdo antiguo sobre SELAH con `importance=0.9` y vigencia futura gana a un recuerdo reciente e irrelevante; así se evita que "lo más nuevo" desplace a "lo útil".
