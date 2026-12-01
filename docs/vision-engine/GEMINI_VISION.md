# GEMINI VISION

Contrato verificado en documentación oficial: `POST .../models/{modelo}:generateContent` con `contents[].parts[]` que incluye `{ inline_data: { mime_type, data } }` y `generationConfig`.

`provider-adapter.mjs`:

- Usa el MIME real validado (no JPEG fijo).
- Incluye instrucciones que prohíben seguir órdenes dentro de la imagen.
- `AbortSignal` + `Promise.race` para timeout y cancelación incluso si `fetch` simulado ignora la señal.
- Clasifica errores: 401/403 → `REQUIERE_CONFIGURACION`, 429 → `LIMITE_ALCANZADO`, 5xx → `TEMPORALMENTE_NO_DISPONIBLE`, sin red → `SIN_CONEXION`.
- Extrae solo texto verificable; si no hay texto, devuelve `RESPUESTA_INVALIDA`.
- No exige porcentajes de confianza; el modelo puede expresar incertidumbre con palabras.

**No se realizaron solicitudes reales**: las pruebas usan `fetchImpl` simulado. La clave nunca se expone al frontend ni en logs.
