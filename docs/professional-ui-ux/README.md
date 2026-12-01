# SELAH · Fase 11.0 — UI/UX profesional y animaciones

Esta carpeta documenta la capa visual profesional aplicada sobre SELAH 3.1.
No se reconstruyó la aplicación: se añadió una capa de tokens, estados y motion
encima del sistema existente, sin tocar backend, rutas, permisos ni base de datos.

## Alcance real de esta entrega

| Bloque | Estado |
| --- | --- |
| 1. Auditoría visual inicial | Parcial (estática, sin capturas Playwright) |
| 2. Design system y tokens | Hecho |
| 3. App shell, navegación, temas | Hecho (ajustes de capa) |
| 4. Esfera, HUD y estados | Hecho (esfera) / HUD parcial |
| 5. Dashboard, chat, tarjetas de ejecución | No modificado en esta entrega |
| 6. Rediseño de módulos restantes | No modificado en esta entrega |
| 7–9. Microinteracciones, responsive, PWA | Parcial (microinteracciones, reduce-motion, caché) |
| 10. Pruebas y documentación | Parcial (check + test + esta documentación) |

Se priorizó lo indicado en el encargo: identidad visual, esfera y estados,
transiciones, hover de tarjetas, tokens y accesibilidad básica.

## Archivos modificados

- `public/style.css` — sección 17: tokens, paleta oscura/clara, shell, tarjetas,
  componentes, estados de la esfera, transición de vista, responsive y reduce-motion.
- `public/js/sphere.js` — reescritura: colores y ritmo derivados de
  `body[data-estado]`, control de `requestAnimationFrame`, calidad por pantalla,
  modo estático con movimiento reducido.
- `public/index.html` — `theme-color`, `body[data-estado="idle"]`, versión v3.1.
- `public/sw.js` — versión de caché `selah-v3.1.6-ui`.
- `lib/productivity/engine.mjs` — inyección opcional de `ahoraMs` (por defecto
  `Date.now`) hacia las sugerencias.
- `tests/smart-productivity.test.mjs` — reloj fijo a mediodía para que la prueba
  no dependa de la hora del equipo.
- `docs/professional-ui-ux/*` — documentación.

## Archivos nuevos

- `docs/professional-ui-ux/README.md`
- `docs/professional-ui-ux/AUDITORIA_VISUAL.md`
- `docs/professional-ui-ux/DESIGN_SYSTEM.md`
- `docs/professional-ui-ux/CAMBIOS.md`
- `docs/professional-ui-ux/PENDIENTES.md`
- `docs/professional-ui-ux/capturas/README.md`

## Archivos eliminados

Ninguno.

## Verificación

```
npm run check   # OK (exit 0)
npm test        # 128/128
```

La prueba `smart-productivity` "31-36" dependía de la hora del equipo: entre
22:00 y 07:00 el motor de sugerencias aplica silencio y la aserción fallaba.
Se inyectó un reloj fijo a mediodía en el motor (`ahoraMs`), sin tocar la regla
de silencio ni relajar la aserción. Detalle en `CAMBIOS.md`.

Carga real en Chromium: sin `pageerror`. La esfera se montó y recorrió los 9
estados sin errores. El tema claro se revisó visualmente y se corrigió el
bloque HUD que quedaba oscuro.

No se modificaron pruebas ni reglas de negocio. No se declaró SELAH 4.0 estable.
