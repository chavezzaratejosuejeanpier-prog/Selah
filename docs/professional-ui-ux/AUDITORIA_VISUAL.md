# Auditoría visual (estado inicial)

Revisión estática de `public/` antes de aplicar la capa 17 de `style.css`.
No se ejecutó un rediseño completo de los 15 módulos.

## Lo que ya existía y se conservó

- Sistema de variables en `:root` con dos temas: `noche` (azul profundo + oro)
  y `amanecer` (lino + tinta). Persistencia en `localStorage.selah-tema`.
- Shell completo: lateral con 15 módulos agrupados, cabecera con miga, reloj,
  buscador (Ctrl K), avisos, tema y perfil; dock inferior con voz.
- 54 rutas `módulo:tab` en hash, resueltas en `app.js` con `navegacionToken`
  para descartar navegaciones obsoletas.
- Máquina de estados en `js/estados.js` que escribe `body[data-estado]`.
- Esfera Canvas 2D con 110 nodos, proyección 3D, anillos y `ResizeObserver`.
- PWA con `sw.js` network-first y solo estáticos.

## Problemas detectados

1. **La esfera no representaba los estados reales.** `sphere.js` solo tenía dos
   colores fijos (oro/celeste) y `hablando`; `body[data-estado]` se escribía pero
   nunca se leía.
2. **Métricas mezcladas.** `reloj`, telemetría y tablas usaban cifras
   proporcionales: los números “bailaban” al actualizarse.
3. **Tema claro con superficies oscuras.** `.hud-dato` usaba
   `rgba(8,22,36,.5)` fijo: en tema claro quedaba un bloque gris con texto
   dorado casi ilegible (confirmado con captura).
4. **Tarjetas sin respuesta al puntero.** Sin elevación ni capa decorativa
   consistente; el hover dependía del navegador.
5. **Sin transición entre módulos.** El contenido se reemplazaba en seco; la
   navegación rápida podía mostrar un frame vacío.
6. **Foco visible desigual.** Algunos controles usaban el outline del navegador
   y otros ninguno (menú lateral, pestañas, botones de icono).
7. **Valores arbitrarios repetidos** (radios, duraciones, sombras, z-index
   dispersos) sin tokens de movimiento ni capas.
8. **`prefers-reduced-motion`** solo anulaba duraciones; la esfera seguía
   ejecutando `requestAnimationFrame` indefinidamente.
9. **Versión visible desactualizada** (`v3.0`) frente a `package.json` (3.1.0).
10. **Caché PWA** con versión anterior a los cambios de estilos.

## Lo que NO se auditó

- Las 15 vistas una por una (solo panel, núcleo y shell por lectura de código).
- Contraste medido con herramienta (no hay auditoría WCAG completa).
- Rendimiento con trazas (no se midieron FPS ni long tasks).
- Flujos autenticados en navegador (requieren PIN y escriben en la base real).
