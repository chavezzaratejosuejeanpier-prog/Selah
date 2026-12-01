# RECUPERACIÓN

`retrieval.mjs` combina:

1. `store.listar()` con SQL parametrizado y filtro `user_id`/`status`.
2. Ranking de `relevance.mjs` sobre los candidatos (máx. 200 activos, sin cargar todos en el prompt).
3. Contrato semántico opcional: solo si hay proveedor **verificado**.
4. Actualización de `last_accessed_at` solo para los resultados devueltos.
5. Límites de 1..20 resultados.

FTS5: se detecta en tiempo de ejecución con `pragma_compile_options`; en este entorno está disponible, pero no se creó una tabla FTS, por lo que el motor usado es `TEXTUAL_LIKE`. No se afirma búsqueda vectorial.

`buscarSync()` se usa en el chat y en herramientas para evitar asincronía innecesaria; `buscar()` es la versión async que puede consultar el proveedor semántico.

La recuperación nunca incluye recuerdos `DELETED` ni de otro usuario. Los `ARCHIVED` solo se incluyen si se piden explícitamente.
