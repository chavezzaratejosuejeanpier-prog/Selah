# Cambios aplicados

## `public/style.css` (+~330 líneas, sección 17)

- Tokens de movimiento, capas, elevación y foco.
- Reajuste de la paleta oscura al azul profundo del centro de mando
  (`#060B14` / `#0D1726` / `#152338`) con cian `#00D9FF` como acento primario.
  El oro de marca se conserva para no perder identidad.
- Paleta clara equivalente, sin inversión mecánica.
- Superficies del shell (cabecera, dock) alineadas al nuevo fondo y línea de
  acento cian en la cabecera.
- Cifras tabulares en reloj, telemetría, tablas y KPIs.
- Hover de tarjetas con capa `::after` (`pointer-events: none`) y elevación por
  `transform` (sin mover vecinos).
- Foco visible unificado en botones, iconos, pestañas, menú y campos.
- Estados reales por `body[data-estado]` (LED, anillo y píldora del núcleo).
- Transición de entrada de `#vistaContenido` (una vez por navegación, no en cada
  refresco interno).
- Scrollbars, responsive fino (1600/720/430 px) y bloque de movimiento reducido.
- Corrección del tema claro en `.hud-dato` (era un bloque oscuro ilegible).

No se usó `!important` nuevo ni se eliminaron reglas existentes.

## `public/js/sphere.js` (reescritura, misma API pública)

- Paleta por estado (`idle`, `listening`, `processing`, `speaking`,
  `awaiting_approval`, `executing`, `success`, `error`, `offline`) con
  interpolación suave de color y ritmo variable.
- Lectura de `body[data-estado]` con `MutationObserver`.
- Un solo `requestAnimationFrame`; se detiene al ocultar la pestaña o al salir
  de pantalla y se reanuda al volver.
- `devicePixelRatio` limitado a 2; 74/110 nodos según ancho.
- Proyección sin asignaciones nuevas por frame (se reutiliza el array de nodos).
- Movimiento reducido: frame estático, sin bucle.
- `destruir()` libera rAF, `ResizeObserver`, `IntersectionObserver`,
  `MutationObserver` y listeners.
- Se mantiene `pulso()`, `setNivel()`, `setHablando()` y se añade `setEstado()`.

## `public/index.html`

- `theme-color` oscuro `#060B14` y claro `#F4F7FA`.
- `<body data-estado="idle">` para que el primer frame ya tenga estado.
- Versión visible `v3.1` (coincide con `package.json` 3.1.0).

## `public/sw.js`

- Caché `selah-v3.1.6-ui` para invalidar estilos y scripts anteriores.
- Se conserva la estrategia network-first y la exclusión de `/api/`.

## Verificación ejecutada

| Prueba | Resultado |
| --- | --- |
| `npm run check` | OK, exit 0 |
| `npm test` | 128/128 |
| Carga en Chromium (Playwright 1.64.1, headless) | Sin `pageerror` |
| Esfera: montaje y recorrido de los 9 estados | Sin errores; canvas 320×320 px |
| Capturas 1440×900 oscuro/claro y 390×844 móvil | Sin desborde horizontal visible |

### Corrección de la prueba sensible al horario

`smart-productivity.test.mjs` → "31-36. sugerencias, silencio, briefing y flujos"
fallaba dentro del silencio configurado (`lib/productivity/suggestions.mjs`:
22:00–07:00): la prueba no inyectaba `ahoraMs` y el motor devolvía
`{ ok: false, motivo: "Horario de silencio" }`.

Arreglo aplicado, sin relajar la aserción ni cambiar la regla de negocio:

- `lib/productivity/engine.mjs` acepta `ahoraMs` (por defecto `Date.now`) y lo
  pasa a `crearSugerencias`. En producción no cambia nada.
- `tests/smart-productivity.test.mjs` construye el motor con un reloj fijo a
  mediodía local, fuera de la ventana de silencio.

Resultado: 8/8 en ese archivo ejecutado a las 22:31 (dentro del silencio) y
128/128 en la suite completa.

## Reversión

No hay repositorio Git en el workspace. Para revertir: eliminar la sección 17 de
`style.css` (desde `/* 17. SELAH 4.0 ...` hasta el final), restaurar
`sphere.js`, el `theme-color`, `data-estado` y el nombre de caché del SW.

## Fase 12.3 (correcciones localizadas, sin rediseño)

- `style.css` 14B: la capa «Enlace con el núcleo» se aplica por `#enlace`. Con `.enlace`, cada enlace de texto se volvía
  una capa fija del tamaño de su contenedor: el panel a 1920×1080 se veía en blanco y no se podía pulsar.
- `.tabla td > a`: alto táctil 29 px.
- Panel: bloque «Monitores» con etiqueta AUTODECLARADO, origen y antigüedad de cada valor; «Suma de los 4» en vez de NODOS.
- Modal compartido (`core.js`): nombre accesible, foco, Tab atrapado, foco restaurado; edición de recuerdos en modal.
- La identidad (oro, cian, violeta, paletas, barra lateral, transiciones) no se tocó.
