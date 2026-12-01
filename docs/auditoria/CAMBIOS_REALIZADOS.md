# CAMBIOS REALIZADOS — FASE 1

Fecha: 28/11/2026. Todos los cambios son pequeños, verificables y reversibles. No se tocó `selah.db`, `.env`, la identidad visual ni el sistema de arranque. No se instalaron dependencias.

| # | Archivo | Causa del problema | Solución | Verificación |
|---|---|---|---|---|
| 1 | `lib/plagio.mjs` | `fragmentosCoincidentes()` construía un `Set` de palabras sueltas y buscaba ventanas de 5 palabras: nunca coincidían. | `new Set(shingles(tokensFuente))`. | Prueba reforzada; `fragmentos.length = 1` en el caso de prueba. |
| 2 | `tests/selah.test.mjs` | La prueba de antiplagio solo revisaba el nivel, no los fragmentos. | Añadidas aserciones de fragmentos y fuente. | `npm test` 26/26. |
| 3 | `package.json` | `npm run check` omitía 16 de las 22 vistas. | Lista completa de vistas en el script `check`. | `npm run check` OK. |
| 4 | `public/js/core.js` | `dona(null, …)` convertía la ausencia de dato en un 0 % pintado. | Detecta `null`/`undefined`/`NaN`, dibuja `—` sin arco. | `node --check` + pruebas. |
| 5 | `public/js/views/panel.js` | Calma 60 %, energía 62 %, `+18` nodos y "Tsunami ON" derivado de sismos: datos inventados. | `null` cuando no hay dato, nodos = mensajes + notas + pausas + lecturas, tsunami `null` (sin verificar). | `node --check`. |
| 6 | `public/js/views/feria.js` | La demo inyectaba 98 %, M5.3, `Math.max(2,criticos)` y 8 s como si fueran reales. | Sin valores de relleno: `—` cuando no hay API; tarjetas "SIN DATO" si falla; etiqueta "(simulado)" en sensores; redacción de pasos condicionada. | Búsqueda de los literales → 0 coincidencias; `node --check`. |
| 7 | `public/js/views/seguridad.js` | `postura()` mostraba defensas por defecto aunque `/api/health` fallara. | Valores por defecto cambiados a "sin verificar". | `node --check`. |
| 8 | `public/js/views/aprendizaje.js` | Etiqueta "máx. 3" fuentes pero solo había 2 campos; el JS iteraba hasta 3. | Añadidos `fuente3` y `fuente3Texto`. | `node --check`. |
| 9 | `public/js/views/territorio.js` | "Usar mi ubicación" hacía `.click()` sobre `#climaGeo`, inexistente cuando fallaba el clima. | Eliminado el rebote; `#climaUbicacion` llama directamente a `detectar()`. | `node --check`. |
| 10 | `public/js/views/nucleo.js` | Pausa "4-4-4" con exhalación de 6 s y textos contradictorios. | Exhalación 4 s, guía y datos actualizados a 4-4-4 (~48 s). | `node --check`. |
| 11 | `public/js/sphere.js` | `requestAnimationFrame` se reprogramaba aunque `destruir()` hubiera puesto `activo=false`. | El bucle se detiene al inicio si `!activo`. | `node --check`. |
| 12 | `public/js/voice.js` | Barge-in: `detener()` pausaba el audio pero no resolvía la promesa que esperaba `ended`. | `dispatchEvent(new Event("ended"))` tras `pause()`. | `node --check`. |
| 13 | `public/js/app.js` | Tres promesas sin manejar: marcar aviso, marcar todos y cierre del modal. | `try/catch` con toast y `.catch(() => {})`. | `node --check`. |
| 14 | `public/sw.js` | Faltaban 3 vistas en precache; versión fija servía JS antiguo; `put` sin `waitUntil`. | Precache de 22 vistas, versión `selah-v3.1.1`, `evento.waitUntil(...)`. | `node --check`. |

## Pruebas tras cada grupo

1. Grupo backend (antiplagio + prueba): `node --check lib/plagio.mjs` y `npm test` → 26/26.
2. Grupo veracidad de datos (core, panel, feria, seguridad): `node --check` de los 4 archivos y `npm test` → 26/26.
3. Grupo funcional (aprendizaje, territorio, nucleo, sphere, voice, app, sw, package): `npm run check` y `npm test` → 26/26.

No se introdujeron regresiones detectables por las pruebas existentes.

## Cambios NO realizados (requieren autorización)

- Filtrar por rol los botones de escritura/exportación en 13 vistas (E-05).
- Añadir capa de delimitación DATA al prompt de memoria (R-01) y repetir pruebas de IA.
- Cambiar la estrategia del service worker a network-first para JS (E-15).
- Generar iconos PNG 192/512 para iOS (E-25).
- Corregir la documentación de permisos sobre Web Speech y captura de pantalla (R-03, R-04).

## Segunda tanda (Fase 1.5)

Se ejecutaron los cambios propuestos de roles en UI, delimitación de memoria, service worker network-first y alineación documental. Además se añadieron aprobaciones remotas, estados de proveedores, máquina de estados, diagnóstico y catálogo de herramientas. Listado completo en `docs/estabilizacion/CAMBIOS_REALIZADOS.md`.
