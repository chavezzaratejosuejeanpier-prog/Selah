# MÁQUINA DE ESTADOS GLOBAL — FASE 1.5

## Módulo

`public/js/estados.js` exporta `ESTADOS`, `puedeTransicion(desde, hacia)` y `crearMaquina(inicial, alCambiar)`. Es un módulo puro: se prueba en Node y se importa en el navegador. Publica el estado en `document.body.dataset.estado` sin cambiar el aspecto de la esfera.

## Estados

`IDLE`, `LISTENING`, `PROCESSING`, `SPEAKING`, `AWAITING_APPROVAL`, `EXECUTING`, `SUCCESS`, `ERROR`, `OFFLINE`.

## Transiciones permitidas

| Desde | Hacia |
|---|---|
| IDLE | LISTENING, PROCESSING, SPEAKING, AWAITING_APPROVAL, EXECUTING, ERROR, OFFLINE |
| LISTENING | IDLE, PROCESSING, SPEAKING, ERROR, OFFLINE |
| PROCESSING | IDLE, SPEAKING, AWAITING_APPROVAL, EXECUTING, SUCCESS, ERROR, OFFLINE |
| SPEAKING | IDLE, LISTENING (barge-in), ERROR, OFFLINE |
| AWAITING_APPROVAL | IDLE, EXECUTING, SUCCESS, ERROR |
| EXECUTING | IDLE, SUCCESS, ERROR, OFFLINE |
| SUCCESS | IDLE, SPEAKING, ERROR |
| ERROR | IDLE, PROCESSING, OFFLINE |
| OFFLINE | IDLE, PROCESSING, ERROR |

Las transiciones a sí mismas están permitidas. Cualquier otra se rechaza y no muta el estado.

## Integración en `app.js`

- `iniciarApp()` crea la máquina en `IDLE`.
- Callbacks de voz: `escuchando → LISTENING`, `hablando → SPEAKING`, `reposo → IDLE` (salvo que haya una aprobación pendiente).
- `enviarMensaje()`: `PROCESSING` → `AWAITING_APPROVAL` si hay intención, o `SUCCESS` → `IDLE`; fallo → `ERROR` → `IDLE`.
- Eventos `offline` / `online` del navegador → `OFFLINE` / `IDLE`.
- Evidencia en navegador: `document.body.dataset.estado` mostró `speaking`, `idle` y estados coherentes durante el recorrido de las 54 rutas.

## Cancelación y superposición

- Barge-in: `voice.js` emite `ended` al detener, evitando la promesa colgada; la transición `SPEAKING → LISTENING` está permitida.
- El token de navegación de `app.js` evita que una vista antigua siga escribiendo o reproduciendo voz tras cambiar de pestaña.
- No se añadieron temporizadores nuevos; los existentes siguen con `unref()` en el servidor y limpieza en `alSalir()` de las vistas.

## Pruebas

- 9 estados, transiciones válidas e inválidas (`AWAITING_APPROVAL → LISTENING` rechazada), estado inmutable ante transición inválida.
- Sin errores de página en el recorrido de rutas.
