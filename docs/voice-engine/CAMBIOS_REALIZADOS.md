# CAMBIOS REALIZADOS — Voice Engine

## Archivos nuevos (29)

`public/js/voice/{wake-word,activity,commands,audio-queue,narrator,providers,diagnostics,turn-manager,recognition,synthesis,engine,echo}.js` (12),
`tests/voice-engine.test.mjs` (1) y los 16 documentos de `docs/voice-engine/`.

## Archivos modificados

| Archivo | Cambio |
|---|---|
| `public/js/voice.js` | Reescrito como fachada compatible: turnos, cola, narrador, supresor de eco, VAD bajo demanda, diagnóstico, cierre de sesión de voz |
| `public/js/app.js` | Pasa la máquina de estados a `Voz`, configura nuevas preferencias, cierra la voz al salir |
| `public/js/views/nucleo.js` | Controles reales de volumen, sensibilidad, silencio, modo de respuestas, narración de planes, barge-in, prueba de micrófono e interrupción |
| `public/js/views/administracion.js` | Panel de diagnóstico de voz |
| `public/js/intel-plan.js` | Narra eventos operativos del Intelligence Core |
| `server.mjs` | `PREFS_DEFECTO` con las nuevas preferencias de voz; endpoint `/api/voice/status` |
| `public/sw.js` | Precaches de módulos de voz y versión `v3.1.4` |
| `package.json` | `check` y `test` ampliados |
| `README.md`, `PERMISOS.md` | Privacidad y comportamiento real de voz |

## Problemas corregidos

1. Las nuevas preferencias de voz no se persistían: no estaban en `PREFS_DEFECTO` y `PUT /api/prefs` las descartaba. Ahora se guardan y se verificó `vozVolumen: 0.6` en navegador.
2. Posible activación repetida en sistemas con reloj pequeño: el cooldown ahora ignora el valor inicial 0.
3. `plan.started` no se narraba: se añadió al narrador.
4. El diagnóstico no registraba fase del turno: se amplió la instantánea.
5. Se evitó el doble tono de activación (motor + app) y se centralized en la app.
6. La interrupción respeta `bargeIn` y no cancela planes por hablar durante una explicación.

## Verificación

`npm run check` OK · `npm test` 76/76 · 54 rutas en Chromium sin errores de página · 12 controles de voz presentes · diagnóstico sin secretos.
