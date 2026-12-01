# Pendientes y riesgos

## Bloques del encargo no ejecutados en esta entrega

1. **Rediseño módulo por módulo** (dashboard, chat, tarjetas de ejecución,
   acompañamiento, espiritual, noticias, visión, control, bienestar, territorio,
   crisis, aprendizaje, productividad, conexiones, seguridad, administración).
   Solo se rediseñó la capa transversal de shell, tarjetas y estados.
2. **HUD de inteligencia ampliado** alrededor de la esfera (proveedor, plan,
   micrófono, cámara, tiempo activo). Requiere cablear datos ya existentes en
   cada vista, no crear datos nuevos.
3. **Modo compacto de la barra lateral** con tooltips y persistencia.
   Requiere cambio en `app.js` y una prueba de teclado.
4. **Command Palette** más allá del buscador actual (Ctrl K ya funciona).
   Debe reutilizar las acciones existentes; no se añadió ejecutor nuevo.
5. **Skeletons y estados de carga unificados** en todas las vistas.
6. **Auditoría WCAG 2.2 AA** con herramienta y navegador real.
   No se declara conformidad.
7. **Pruebas visuales completas** en 360/390/768/1024/1280/1440/1920,
   claro/oscuro/reduced-motion, con comparación antes/después en todas las vistas.
8. **Medición de rendimiento** (long tasks, memoria, nodos DOM, FPS, tamaño de
   CSS/JS). No se midió nada: no se afirman mejoras.
9. **Tema claro de las vistas internas** verificado en navegador: solo se
   comprobó el atrio de bienvenida.

## Riesgos conocidos

- **Foco de tarjetas**: `translateY(-2px)` puede recortarse en contenedores con
  `overflow: hidden` distintos de `.tarjeta`. Revisar en las vistas restantes.
- **Gradiente `::after` sobre tarjetas**: al ser un pseudo-elemento con baja
  opacidad, en temas personalizados muy contrastados podría teñir el texto.
  Ajustar `--cel-rgb`/`--oro-rgb` si se crea un tercer tema.
- **`backdrop-filter`** sigue presente en lateral, cabecera, dock y tarjetas.
  En equipos modestos de feria puede costar GPU; considerar desactivarlo en un
  modo "rendimiento" si se detectan caídas.
- **Fuentes de Google** son remotas: sin red se usan las alternativas del
  sistema. No se añadieron fuentes nuevas, pero tampoco se resolvió el
  autoalojamiento (requiere revisar licencias y autorización).

## Limitaciones del producto (sin cambios, se mantienen visibles)

Gemini real pendiente, function calling real pendiente, micrófono y cámara
físicos pendientes, apertura en Office pendiente, Ollama/embeddings/OCR/voz
local no disponibles, gestos desactivados, MCP/IoT/OAuth sin implementar,
cuotas externas desconocidas, conectores externos deshabilitados y riesgo
conocido de restauración de recuerdos eliminados.

No se declaró SELAH 4.0 estable: la versión visible sigue siendo 3.1.

## Estado tras la Fase 12.3

- Punto 6 (accesibilidad): parcial. Modal con nombre, focus trap, Escape y foco restaurado; 12 controles con nombre
  accesible; objetivos táctiles en tablas. Sin auditoría WCAG; no se declara conformidad.
- Punto 7 (pruebas visuales): parcial. 7 tamaños × 5 vistas (panel, núcleo, feria, sismos, administración) sin scroll
  horizontal global; capturas reales con datos sintéticos en `capturas/12-3/` (carpeta ignorada por git). No hay
  comparativa «antes» de esos tamaños: SIN_BASELINE.
- Punto 8 (rendimiento): esfera y feria medidas (PRUEBAS.md de performance-security, Fase 12.3).
- Punto 9 (tema claro): verificado en el modal de edición (amanecer, 360 y 1280 px). Resto de vistas internas no.
- Punto 1 (módulo por módulo): sigue sin hacerse. En la 12.3 solo hubo correcciones localizadas.
