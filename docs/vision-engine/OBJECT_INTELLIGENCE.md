# OBJECT INTELLIGENCE

`analysis.mjs` no inventa detecciones:

- Normaliza el texto del proveedor y marca incertidumbre cuando aparece «parece», «no estoy seguro», «ilegible», etc.
- Solo acepta objetos si el proveedor devuelve un bloque JSON `{"objetos":[...]}`; valida que cada `caja` tenga 4 números entre 0 y 1. Si no, `caja: null`. **No genera recuadros ficticios.**
- Las descripciones están etiquetadas como análisis multimodal del proveedor, nunca como detección local en tiempo real.
- No se afirma marca, modelo, composición o estado interno si no son visibles.

Ejemplo esperado: «Parece una tarjeta gráfica, pero necesito ver la etiqueta para confirmar el modelo».
