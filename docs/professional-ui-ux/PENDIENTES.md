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

## Estado tras la Fase 12.4

Barrido automático de las 54 rutas en el servidor temporal, con cuenta de administrador sintética. Se hizo en cuatro combinaciones: oscuro y claro a 1280×720, y oscuro a 390×844.
En cada ruta se comprobó:
- `pageerror`;
- vista vacía;
- desbordamiento horizontal;
- controles tapados después de llevarlos al centro de la pantalla;
- contraste aproximado (los fondos con degradado no se evalúan);
- botones sin nombre y campos sin etiqueta;
- objetivos de menos de 24 px en móvil.

Resultado tras las correcciones:
- 0 `pageerror`, 0 respuestas 429, 0 vistas vacías, 0 desbordamientos, 0 controles tapados, 0 botones sin nombre, 0 campos sin etiqueta.
- Las únicas respuestas 502 vienen de fuentes externas bloqueadas por la barrera de red de las pruebas.

Correcciones reales:
- Control → Aplicaciones: los 6 botones se veían como botones grises nativos, sin estilo. Ahora usan `.btn` dentro de `.fila`.
- `.chip` usado como `<button>` (pomodoro, Mensajería, Ánimo, Pulso) heredaba el gris nativo. Ahora `background: transparent`.
- Campos sin etiqueta asociada: ubicación de clima cuando falla el servicio (3 campos) y fuentes de plagio (6 campos).
- Contraste:
  - `.msg__hora` (4,1:1);
  - `--tenue` en tema claro;
  - segmento activo en tema claro (3,9:1 → 5,2:1);
  - estado del visor y de la cámara en tema claro (1,76:1).

Residuales que no se corrigieron:
- En tema claro hay texto pequeño en `small` sobre paneles tintados de entre 3,3:1 y 4,46:1 (KPI de Progreso y Repaso, Escáner, segmentos).
  Bajar más `--tenue` lo igualaría a `--suave`. Queda para una revisión de diseño.
- Los botones `.enlace` miden 24 px de alto en móvil. Son enlaces dentro del texto; se mantiene la corrección de la 12.3.
- No se repitió el tema claro a 390 px. Solo cambian colores, que ya se midieron a 1280.
- No se probaron las otras 5 resoluciones en todas las rutas.

No se declara conformidad WCAG.

Teclado (12.4):
- Probado en panel, núcleo, control/apps, agenda y usuarios, con 59 pulsaciones de Tab en cada vista. Todas las paradas tienen foco visible.
- Orden de tabulación: menú lateral → cabecera → pestañas → contenido → dock.
- Antes había 23 paradas hasta llegar al contenido. Se añadió el botón «Saltar al contenido», que solo aparece con el foco: enfoca `#vista`.
- Es un botón y no un enlace `#vista` porque el enrutador usa el hash.

Refinamiento visual (Bloque H, 12.4). Cambios reales, todos pequeños; no hubo rediseño:
- Control → Aplicaciones: botones con el estilo de la casa (ver arriba).
- Estados de error de Sismos, Noticias, CISA y del resto de fuentes externas: mostraban el texto crudo de Node «fetch failed».
  Ahora `api()` lo traduce, solo en respuestas 502 con errores de red, a «La fuente externa no respondió (sin internet o servicio caído)…».
- Revisados en captura sin cambios: Visión (estado «Cámara apagada», privacidad visible) y Aprendizaje → Juegos.
- Campos con el gris nativo del navegador (rgb 59,59,59 en oscuro) desde 3.1.0: chat de Núcleo y de Panel, metas del
  día, meta breve del panel y filtros de Memoria. Ahora usan la clase existente `.entrada`. Se encontraron con un barrido
  de las 54 rutas × 2 temas que compara el fondo con `ButtonFace`/`Field`; tras la corrección, 0.
- Tema claro: las celdas del calendario de Agenda (`.dia-celda`, negro al 8 %) parecían deshabilitadas; ahora blanco al 70 %, como `.entrada`.
- Núcleo: un paso fallido se narraba como «undefined: get_weather: Sin conexión». Corregido en el backend (b851d0d).
- No se hizo una revisión visual completa de las 13 vistas. Esas vistas se cubrieron con el barrido automático, que no evalúa jerarquía ni espaciado.
  Capturas finales en `capturas/12-4/` (ver su README).
