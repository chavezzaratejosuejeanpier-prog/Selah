# DEDUPLICACIÓN Y CONFLICTOS

## Deduplicación

- Normalización Unicode (sin tildes), minúsculas, puntuación a espacios.
- Hash SHA-1 del contenido normalizado e índice por `(user_id, normalized_content)`.
- Coincidencia exacta → se rechaza el guardado duplicado y se devuelve el ID existente.
- Similitud por shingles de 3 palabras con umbral 0.82 → se reporta como `SIMILAR`, nunca se fusiona automáticamente.
- No se combinan personas o proyectos distintos por similitud superficial: el contexto de usuario y categoría se conserva.

## Conflictos

`detectarActualizacion()` exige marcadores de cambio («ya no», «ahora uso», «dejé de») y un candidato mínimamente parecido. `resolverConflicto()`:

- Sin marcador → `CREAR`.
- Con marcador pero baja confianza → `CONSULTAR` (el usuario confirma).
- Confirmado → `SUPERSEDER`: el recuerdo nuevo se crea con `supersedes_id` y el anterior pasa a `SUPERSEDED`, conservando su historial.

Los hechos que pueden coexistir no se sobrescriben: se conservan ambas entradas.
