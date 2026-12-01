# ERRORES DETECTADOS — SELAH 3.1.0

Prioridades: **P0** crítico · **P1** alto impacto en experiencia/presentación · **P2** mejora funcional importante · **P3** mejora opcional.
Estado: **CORREGIDO** en esta auditoría o **PENDIENTE** (documentado, sin cambio por alcance/autorización).

## P0 — Crítico

No se confirmó ningún fallo P0 en la configuración actual: no hay claves expuestas en el frontend, el PIN usa scrypt, las consultas son parametrizadas, `SELAH_DEV=0` y Telegram está sin configurar.

Riesgos que **sí serían P0 si se activan** (PENDIENTE de control):
1. `SELAH_DEV=1` habilita `/api/dev/login` (`server.mjs:1754-1775`), que crea/usa una cuenta admin con PIN conocido (`SELAH_DEV_PIN`, por defecto `1234`). Debe permanecer en `0` en la demo.
2. Telegram + túnel público: `telegram-bot.mjs:67-79` ejecuta intenciones (incluida `abrir_app`) **sin tarjeta de aprobación**, con un chat id fijo. Ver `SEGURIDAD.md`.

## P1 — Alto impacto

| ID | Hallazgo | Evidencia | Estado |
|---|---|---|---|
| E-01 | Fragmentos literales del antiplagio nunca se devolvían: se comparaban ventanas de 5 palabras contra un `Set` de palabras sueltas. | `lib/plagio.mjs:74-76` | **CORREGIDO** (usa `shingles(tokensFuente)`) + prueba nueva |
| E-02 | La demo inyectaba cifras falsas (98 %, M5.3, `Math.max(2,criticos)`, 8 s) en la fase correspondiente, sin etiqueta de simulación. | `public/js/views/feria.js:270-273` | **CORREGIDO** (muestra `—`; tarjetas condicionadas; "simulado" en sensores) |
| E-03 | Panel mostraba datos inventados como reales: calma 60 %, energía 62 %, `+18` nodos y "Tsunami ON" derivado de sismos. | `panel.js:352-356,432,538` | **CORREGIDO** (`null`/`—`, nodos reales, tsunami sin verificar) |
| E-04 | `postura()` de Seguridad mostraba defensas inventadas cuando `/api/health` fallaba. | `seguridad.js:87-96` | **CORREGIDO** ("sin verificar") |
| E-05 | La UI no oculta acciones de escritura al rol `invitado` en 13 vistas; el servidor sí las rechaza con 403, pero la experiencia es engañosa. | `views/index.js:28-97` no filtra; `permisos.mjs:7-17` sí | **PENDIENTE** (propuesta en ROADMAP; cambio amplio, requiere autorización) |
| E-06 | Posible contradicción de privacidad: Web Speech API en Chrome/Edge puede procesar el audio en servicios del navegador, mientras `PERMISOS.md:31` afirma que no se envía audio a ningún servidor. | `voice.js:215-283`; `PERMISOS.md:31` | **PENDIENTE** (verificar con el navegador objetivo y corregir el documento o usar reconocimiento local) |
| E-07 | "Ver pantalla" captura un frame de pantalla, pero `PERMISOS.md:37` afirma que pantalla completa "no captura la pantalla" (cierto solo para el botón de pantalla completa). | `vision.js:135-156`; `PERMISOS.md:37` | **PENDIENTE** (aclarar documento) |
| E-08 | Pausa etiquetada 4-4-4 con exhalación de 6 s y guía de "más largo que la entrada". | `nucleo.js:372,385,401-402,446` | **CORREGIDO** (4-4-4 en texto, fases y tiempos) |
| E-09 | Barge-in colgaba la promesa del TTS: `detener()` pausaba el audio pero no emitía `ended`/`error`, dejando la URL sin liberar. | `voice.js:95-100` vs `201-205` | **CORREGIDO** (dispatch de `ended`) |
| E-10 | `dona()` convertía `null` en 0 % y pintaba un dato inexistente. | `core.js:427-442` | **CORREGIDO** (muestra `—` sin arco) |
| E-11 | Botón "Usar mi ubicación" sin efecto si fallaba `/api/weather`: hacía `.click()` sobre `#climaGeo`, que solo existía en la ruta de éxito. | `territorio.js:54,173,217` | **CORREGIDO** (enlace directo a `detectar()`) |

## P2 — Mejora funcional importante

| ID | Hallazgo | Evidencia | Estado |
|---|---|---|---|
| E-12 | Interfaz decía "máx. 3" fuentes para antiplagio pero solo existían 2 campos. | `aprendizaje.js:253-257` vs `292` | **CORREGIDO** (añadida fuente 3) |
| E-13 | Fuga de `requestAnimationFrame`: `destruir()` ponía `activo=false` pero el bucle seguia reprogramándose para siempre. | `sphere.js:92-95,218-223` | **CORREGIDO** (el bucle se detiene si `!activo`) |
| E-14 | Promesas sin manejar en avisos y en el cierre del modal. | `app.js:952,966,1128` | **CORREGIDO** (try/catch y `.catch`) |
| E-15 | `sw.js` no precacheaba `repaso.js`, `biblioteca.js` ni `directorio.js`; el service worker servía JS viejo por cache-first con versión fija. | `sw.js:2-13,41-49` | **PARCIALMENTE CORREGIDO** (precache + versión `v3.1.1` + `waitUntil`); aún cache-first |
| E-16 | `npm run check` solo verificaba 6 de 22 vistas. | `package.json:14` | **CORREGIDO** (las 22 vistas) |
| E-17 | `actualidad.js` no comprueba `datos.ok` y habla sin respetar `leerRespuestas`. | `actualidad.js:133-147` | **PENDIENTE** |
| E-18 | `vision.js`: `stream` no se libera al terminar la compartición con el control nativo. | `vision.js:139-165` | **PENDIENTE** |
| E-19 | `guardarPref()` traga errores y las vistas anuncian "guardado". | `core.js:251-258`; `seguridad.js:267`, `territorio.js:203` | **PENDIENTE** |
| E-20 | `conexiones.js`: `await archivo.text()` fuera del `try`. | `conexiones.js:135,403` | **PENDIENTE** |
| E-21 | `cargarHistorial()` queda en "cargando" para siempre si falla el GET. | `aprendizaje.js:348` | **PENDIENTE** |
| E-22 | `nivelAcademico` y `feriaNarracion` se guardan solo en memoria. | `aprendizaje.js:107`, `feria.js:337` | **PENDIENTE** |
| E-23 | El pulso manual guarda estrés 35 / energía 65 aunque el usuario deje vacío el formulario. | `bienestar.js:441-446` | **PENDIENTE** |
| E-24 | `postura()` y tarjetas de salud muestran valores por defecto como medición. | `bienestar.js:484-486,592`; `seguridad.js:90-95` | **PARCIALMENTE CORREGIDO** (seguridad sí; bienestar no) |
| E-25 | `index.html` usa `apple-touch-icon` SVG; iOS no lo acepta para el icono de inicio. | `index.html:15`; `manifest.webmanifest:11-14` | **PENDIENTE** (requiere generar PNG; no es cambio de identidad visual, pero sí de asset) |
| E-26 | Varios `recargar()` sin `catch` en memoria, programaciones, repaso, biblioteca, directorio. | `views/*.js` (informe de vistas) | **PENDIENTE** |

## P3 — Opcional

| ID | Hallazgo | Evidencia | Estado |
|---|---|---|---|
| E-27 | `leerCookies()` usa `decodeURIComponent` sin guardia; una cookie malformada produce 500. | `server.mjs:169-177` | **PENDIENTE** |
| E-28 | `/api/health` público revela nombres de proveedores y tamaño de la base. | `server.mjs:311-332` | **PENDIENTE** (no expone valores de claves) |
| E-29 | `ICONOS.ojo` duplicado en `data.js:165,201`. | `data.js` | **PENDIENTE** |
| E-30 | Terminal: `cerrarTerminal()` oculta a los 260 ms aunque se reabra antes. | `app.js:863-875` | **PENDIENTE** |
| E-31 | `speechSynthesis.getVoices()` se consulta una sola vez, sin `voiceschanged`. | `voice.js:128` | **PENDIENTE** |

## Nota de alcance

No se eliminó ningún módulo, no se cambió la identidad visual, no se tocó `selah.db`, no se instalaron dependencias y no se ejecutaron comandos destructivos. Todos los cambios están en código fuente y fueron verificados con `npm run check` y `npm test` (26/26).

## Actualización Fase 1.5

- **E-05** (UI de invitado): **CORREGIDO** con registro centralizado de capacidades y selectores UI; verificado en navegador.
- **E-06 / E-07** (Web Speech y captura de pantalla): documentación **ACLARADA** en `PERMISOS.md`; queda pendiente la verificación en navegador del proveedor de reconocimiento de voz.
- **E-15** (service worker): **CORREGIDO** con network-first, versión `v3.1.2` y aviso de actualización.
- **R-01 / R-05** de `SEGURIDAD.md`: memoria como dato no confiable y aprobaciones remotas **IMPLEMENTADAS**.
- Nuevos hallazgos de navegador: dos `TypeError` por vistas asíncronas tras navegar (`territorio.js:329`, `seguridad.js:331`), **CORREGIDOS** con token de navegación y enlaces opcionales.
- Estado actual: `npm test` **39/39**; ver `docs/estabilizacion/`.
