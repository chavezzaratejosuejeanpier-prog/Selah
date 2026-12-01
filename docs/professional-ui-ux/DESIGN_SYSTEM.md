# Design system · capa SELAH 4.0

Implementado como sección `17` al final de `public/style.css`, encima del
sistema existente. No se renombraron variables previas para no romper las
~1.450 líneas de estilos y las vistas que dependen de ellas.

## Paleta oscura (`data-tema="noche"`)

| Token | Valor | Uso |
| --- | --- | --- |
| `--fondo` | `#060B14` | Fondo base |
| `--fondo-2` | `#0D1726` | Superficie |
| `--fondo-3` | `#152338` | Superficie elevada |
| `--cel` | `#00D9FF` | Acento primario / estados activos |
| `--azul` | `#7BA7F0` | Acento secundario (habla) |
| `--violeta` | `#8B5CF6` | Inteligencia / procesamiento |
| `--oro` | `#E7C98F` | Marca y prestigio (sin cambios) |
| `--titulo` | `#E8EEF7` | Texto principal |
| `--texto` | `#D5E2EE` | Texto de lectura |
| `--suave` | `#94A3B8` | Texto secundario |
| `--tenue` | `#738699` | Metadatos |
| `--borde` | `rgba(148,163,184,.16)` | Bordes |
| `--ok` | `#34D399` | Éxito |
| `--alerta` | `#F5B544` | Advertencia / aprobación |
| `--peligro` | `#F87171` | Error |

## Paleta clara (`data-tema="amanecer"`)

Fondo `#F4F7FA`, superficies `#FFFFFF`/`#E9EFF6`, acento `#006C80`,
azul `#2B5B96`, violeta `#6D3FD1`, texto `#22374A`, secundario `#526579`.
No es una inversión mecánica: mantiene jerarquía y superficies propias.
Se corrigieron los paneles HUD del atrio (antes oscuros sobre fondo claro).
En la 12.4 `--tenue` pasó de `#6B7C8D` a `#596B7C`, porque daba 3,99:1 sobre el fondo; ahora da 5,1:1.
Los textos sobre video (`.visor__estado`, `.camara-estado`) usan `#00D9FF` en los dos temas porque su fondo siempre es oscuro.

## Tokens nuevos

### Movimiento

- `--vel-rapida: 140ms` · microinteracciones y hover.
- `--vel-media: 200ms` · tarjetas y bordes.
- `--vel-lenta: 280ms` · elementos grandes.
- `--vel-vista: 260ms` · cambio de módulo.
- `--curva-salida: cubic-bezier(.22,.61,.36,1)`
- `--curva-entrada: cubic-bezier(.16,1,.3,1)`

Solo se animan `transform`, `opacity`, `border-color` y `box-shadow`.

### Capas

`--z-lateral: 40`, `--z-cabecera: 35`, `--z-dock: 30`,
`--z-popover: 60`, `--z-modal: 80`, `--z-toast: 90`.

### Elevación y foco

`--elev-1/2/3`, `--foco` (anillo de 3 px con el acento del tema).

## Tipografía

- Marca y títulos tecnológicos: **Chakra Petch** (ya cargada; `Cinzel` se
  mantiene para la marca en el atrio).
- Lectura: **Inter** y alternativas del sistema.
- Datos: se activa `font-variant-numeric: tabular-nums` en reloj, telemetría,
  tablas y KPIs para que las cifras no se muevan al actualizarse.

Las fuentes siguen siendo las mismas (Google Fonts con fallback); no se añadió
ninguna fuente remota nueva ni se descargaron archivos.

## Componentes

- **Tarjetas** (`.tarjeta`): hover con `translateY(-2px)` + borde + sombra,
  y capa `::after` con degradado localizado, `pointer-events: none`, sin
  cambiar dimensiones ni desplazar vecinos.
- **Botones**: transición de color y presión con `translateY(1px)`.
- **Campos**: foco con borde de acento y `box-shadow` (`--foco`).
- **Pestañas**: hover con fondo tenue y subrayado con el acento primario.
- **Menú lateral**: estado activo reforzado y foco visible por teclado.
- **Scrollbars**: 8 px, acento translúcido, sin afectar layout.

## Estados reales de la esfera

`estados.js` escribe `body[data-estado]`; la capa CSS define
`--estado` y `--estado-rgb` por estado, y `sphere.js` interpola su paleta
hacia esos valores.

| Estado | Color | Ritmo |
| --- | --- | --- |
| `idle` | neutro / oro | lento |
| `listening` | cian | medio |
| `processing` | violeta | alto |
| `speaking` | azul | medio |
| `awaiting_approval` | ámbar | lento |
| `executing` | azul eléctrico | máximo |
| `success` | verde | breve |
| `error` | rojo moderado | lento (sin parpadeo) |
| `offline` | gris neutro | mínimo |

El HUD usa el mismo dato: el LED, el anillo del núcleo y la píldora de rol
toman `--estado`; no hay indicadores simulados.

## Rendimiento de la esfera

- Un único `requestAnimationFrame`; se cancela al ocultar la pestaña o sacar el
  canvas de pantalla y se reanuda al volver.
- `devicePixelRatio` limitado a 2.
- 74 nodos en pantallas ≤ 720 px, 110 en escritorio.
- Nodos y enlaces se calculan una sola vez; la proyección reutiliza el array.
- Con `prefers-reduced-motion: reduce` se pinta un frame estático y no hay bucle.

Desde la 12.4 avanza según el tiempo transcurrido, con un máximo de 60 cuadros/s (`FPS_MAX`).
Las mediciones están en RENDIMIENTO.md de performance-security.
