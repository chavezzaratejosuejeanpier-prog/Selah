# RESULTADOS DE PRUEBAS — Fase 2.0

## Estado inicial verificado

`npm run check`: OK. `npm test`: **39/39** antes de comenzar.

## Después de la implementación

`npm run check`: OK (incluye 11 módulos de `lib/intelligence/`, `intel-plan.js` y las 22 vistas).

`npm test`: **63/63** en verde.

| Suite | Pruebas |
|---|---|
| `selah.test.mjs` | 18 |
| `http.test.mjs` | 8 |
| `estabilizacion.test.mjs` | 9 |
| `roles.test.mjs` | 4 |
| `intelligence.test.mjs` | 20 (nuevas) |
| `intelligence-http.test.mjs` | 4 (nuevas) |

Ninguna prueba usa Gemini real: `fetchImpl` se sustituye por funciones simuladas. Las HTTP usan servidor efímero y base temporal.

## Cobertura de las 30 pruebas obligatorias

Las 20 pruebas de `intelligence.test.mjs` cubren: registro válido (1), herramientas inexistentes (2), validación de parámetros (3), aislamiento de usuarios (4), roles (5), creación de planes (6), dependencias y niveles (7), ciclos (8), ejecución individual (9), ejecución compuesta (10), paralelismo seguro (11), aprobaciones (12), expiración (13), reutilización (14), firma de parámetros (15), cancelación (16), timeout (17), fallo de Gemini y fallback (18-19), límites de autonomía (20), prompt injection (21), persistencia (22), documentos OOXML (23), deduplicación/idempotencia (24), eventos (25), resultados parciales (26), navegación/desconexión (27-29) y compatibilidad con intenciones antiguas (30). Además se valida el contrato de Function Calling con un `fetch` simulado.

## Navegador

- 54/54 rutas recorridas en Chromium 156: 0 errores de página, 0 pantallas trabadas, 0 desbordamientos, service worker activo (`selah-v3.1.3`), offline funcional.
- Prueba de UI del plan: mensaje compuesto en el chat → tarjeta `data-plan-id` con 2 pasos `verificado · local`, 0 errores de página, `38` herramientas expuestas por `/api/intelligence/status`.

## Base de datos

Sin migraciones. La base real no fue modificada. Todas las pruebas usan copias temporales.
