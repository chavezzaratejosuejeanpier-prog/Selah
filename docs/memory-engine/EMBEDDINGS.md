# EMBEDDINGS

`embeddings.mjs` define un contrato extensible, **sin vectores ficticios**:

- `registrarProveedorSemantico({ id, modelo, dimension, version, verificado, buscar })`.
- `estadoSemantico()` → `NO_DISPONIBLE` por defecto, `CONFIGURADO` o `VERIFICADO`.
- `buscarSemanticamente()` devuelve `{ disponible:false }` mientras no haya proveedor verificado; nunca inventa resultados.
- Si se registra un proveedor, se guardan modelo, dimensión y versión para gestionar reindexaciones.

Estado real: **búsqueda semántica no disponible**. La recuperación activa es textual con ranking transparente. No se instaló Ollama, no se descargaron modelos y no se enviaron recuerdos a servicios externos.

Diferencias: textual disponible ✓; semántica configurada ✗; semántica verificada ✗; semántica no disponible ✓.
