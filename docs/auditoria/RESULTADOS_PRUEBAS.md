# RESULTADOS DE PRUEBAS — SELAH 3.1.0

Fecha: 28/11/2026. Directorio: `C:\Users\chave\Downloads\SELAH (1)\SELAH`.
Entorno: Node `v24.19.0`, npm `11.17.0`.

## 1. Aislamiento

`tests/http.test.mjs` copia `server.mjs`, `lib/` y `public/` a una carpeta temporal (`os.tmpdir()/selah-http-XXXX`), abre un puerto aleatorio 46000-46499, lanza el servidor con `PORT`, `HOST=127.0.0.1` y `SELAH_DEV=0`, y usa una base SQLite **temporal**. Al terminar borra la carpeta. **La base real `selah.db` no fue tocada.**

## 2. `npm run check`

Resultado: **OK** (sin salida de error).
Cobertura tras la corrección: `server.mjs`, `supervisor.mjs`, 18 módulos de `lib/`, 8 archivos JS del núcleo (`app`, `core`, `data`, `voice`, `sound`, `sphere`, `map`, `fuentes`), las **22 vistas** y `public/sw.js`.

Antes de la corrección solo se verificaban 6 vistas; se amplió la lista en `package.json`.

## 3. `npm test` — antes de las correcciones

```
✔ login: el primer usuario necesita PIN (749.1766ms)
✔ chat: una orden pide aprobación y luego se ejecuta (35.0031ms)
✔ respaldo cifrado: exportar, borrar y restaurar (317.8103ms)
✔ programación: genera un aviso en la hora local (31.8148ms)
✔ buscador universal: incluye lo guardado en el equipo (1679.7833ms)
✔ repaso espaciado: crear, revisar y programar la siguiente fecha (71.1489ms)
✔ biblioteca offline: guardar, listar y borrar sin red (45.9755ms)
✔ directorio de ayuda: plantilla, alta y edición (62.2811ms)
✔ validarNombre acepta nombres reales y rechaza genéricos (4.0055ms)
✔ PIN con scrypt se verifica y rechaza uno incorrecto (201.1869ms)
✔ Limitador respeta el máximo y puede reiniciarse (0.4011ms)
✔ normalizarClave ignora tildes, mayúsculas y espacios (120.3887ms)
✔ limpiarTexto elimina caracteres de control y limita longitud (0.4006ms)
✔ antiplagio detecta copia literal y texto original (1.8305ms)
✔ generarDocumento crea ZIPs OOXML válidos (3.1956ms)
✔ extraerRecuerdo reconoce recuerdos explícitos (0.7224ms)
✔ detectarIntento reconoce órdenes y descarta conversación (3.0726ms)
✔ ejecutarIntento usa dependencias inyectadas (0.7964ms)
✔ programaciones y prompt incluyen memoria (219.1768ms)
✔ respaldo cifrado resiste contraseña incorrecta y cambios (224.0445ms)
✔ restauración rechaza tablas no permitidas (0.3829ms)
✔ procedencia de datos y backoff del supervisor (0.5027ms)
✔ buscador universal mezcla fuentes y etiqueta procedencia (0.9716ms)
✔ invitado solo lee y la inactividad respeta minutos (0.3675ms)
✔ biblioteca offline valida entradas y detecta resúmenes antiguos (0.4104ms)
✔ repaso SM-2 aumenta intervalos y reinicia al olvidar (0.8242ms)

ℹ tests 26
ℹ suites 0
ℹ pass 26
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 8214.8929
```

## 4. `npm test` — después de las correcciones

Se reejecutó el conjunto completo tras cada grupo de cambios. Resultado final:

```
ℹ tests 26
ℹ pass 26
ℹ fail 0
```

La prueba de antiplagio se **reforzó**: además del nivel `alto`/`bajo`, ahora exige que se devuelvan fragmentos coincidentes con su fuente y que un texto original no genere fragmentos. Antes del arreglo `fragmentos` era `[]` incluso con copia literal; después devuelve 1 ventana para el texto de prueba de 12 palabras.

## 5. Verificaciones puntuales adicionales

| Comprobación | Comando / método | Resultado |
|---|---|---|
| Fragmentos del antiplagio | `node --input-type=module -e "import {analizarPlagio} ..."` | `1` fragmento (antes `0`) |
| Valores falsos eliminados de la demo | búsqueda de `98%`, `M5.3`, `8 s`, `Math.max(2` en `feria.js` | 0 coincidencias |
| Sintaxis de todos los JS modificados | `node --check` por archivo + `npm run check` | OK |
| Endpoints invocados por las vistas | contraste manual con `RUTAS` de `server.mjs` | 0 endpoints inexistentes |

## 6. Lo que estas pruebas NO demuestran

- Funcionamiento real de Gemini/ElevenLabs (sin llamadas externas en las pruebas).
- Cámara, micrófono, reconocimiento de voz, PiP, service worker en navegador.
- Interacción visual, responsive, ni apariencia ante jurado.
- Correctitud de roles en la interfaz (el servidor sí está probado unitariamente).
- El túnel Cloudflare y el bot de Telegram (sin credenciales).

Por tanto, **no se declara el proyecto "listo para la feria"**: existe evidencia de código y de pruebas automatizadas, pero faltan pruebas de integración en navegador y con proveedores reales.

## Actualización Fase 1.5

- `npm run check`: OK con 22 módulos `lib/`, 10 JS del núcleo, 22 vistas y SW.
- `npm test`: **39/39** (26 anteriores + 13 nuevos).
- Navegador: 54/54 rutas sin errores de página ni pantallas trabadas; ver `docs/estabilizacion/VALIDACION_NAVEGADOR.md`.
- Todavía no se probaron proveedores reales ni permisos de cámara/micrófono.
