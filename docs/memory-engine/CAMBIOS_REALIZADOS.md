# CAMBIOS REALIZADOS — Memory Engine

## Archivos nuevos (29)

11 módulos en `lib/memory/` (`classifier`, `privacy`, `deduplication`, `relevance`, `retrieval`, `context`, `conflicts`, `lifecycle`, `store`, `embeddings`, `diagnostics` + este conjunto), `tests/memory-engine.test.mjs` y 17 documentos en `docs/memory-engine/`.

## Archivos modificados

| Archivo | Cambio |
|---|---|
| `lib/db.mjs` | Columnas aditivas en `memory`, tablas `memory_tombstones`/`memory_settings`, índices |
| `lib/memory.mjs` | Facade ampliado con re-exports; `formatearMemoria` acepta `contenido` |
| `server.mjs` | Instancias del Memory Engine, guardado con consentimiento/dedup/conflictos, memorias por relevancia, endpoints `/api/memory*`, comando activar/desactivar memoria, 6 herramientas nuevas |
| `lib/intelligence/context.mjs` | Usa ranking y bloque con procedencia del Memory Engine |
| `lib/intelligence/tool-registry.mjs` | 44 herramientas, 6 nuevas de memoria |
| `public/js/voice/commands.js` y `engine.js` | Comandos de memoria por voz |
| `public/js/views/memoria.js` | Panel con búsqueda, filtros, edición, archivado, eliminación y consentimiento |
| `public/js/views/administracion.js` | Diagnóstico de memoria |
| `package.json`, `README.md`, `PERMISOS.md` | Scripts y documentación |

## Problemas corregidos

1. `guardarRecuerdo` no registraba `valid_until` en `store.crear`.
2. El patrón de contraseñas no reconocía «contraseña» sin guion.
3. El panel marcaba recuerdos explícitos como `NO_CONFIRMADO`.
4. `memoriasDe()` devolvía una Promise cuando se pasaba mensaje; se añadió `buscarSync()`.
5. Las herramientas de memoria no tenían dependencias inyectadas en el registro.
6. Orden de inicialización: el registro usaba `memoryStore` antes de crearlo.

## Verificación

`npm run check` OK · `npm test` 87/87 · 54 rutas en navegador · panel de memoria operativo · rendimiento 10 000 recuerdos medido (245 ms inserción, 34 ms búsqueda).
