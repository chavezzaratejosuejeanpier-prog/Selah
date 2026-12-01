# Rendimiento — antes y después

Las correcciones de esta fase son de seguridad y confiabilidad; **no se hizo ninguna optimización de rendimiento**
porque la baseline no mostró un cuello de botella que lo justificara. Esta tabla solo comprueba que no hubo regresión.

Condiciones idénticas (BASELINE.md). Archivos: `baseline.json`, `despues.json`, `despues-2.json`.

| Métrica | Inicial | Final (corrida 1 / 2) | Unidad | Diferencia | Interpretación |
|---|---|---|---|---|---|
| Inicio del servidor | 303 (274–303 en 3 corridas) | 297 / — | ms | dentro del rango | Sin cambio |
| RSS en reposo | 65,1 | 65,2 / — | MB | +0,1 | Ruido |
| heapUsed en reposo | 12,2 | 12,2 / — | MB | 0 | Sin cambio |
| RSS tras carga | 64,9 | 64,6 / 65,1 | MB | ±0,3 | Sin crecimiento tras 200 solicitudes |
| p50 endpoints locales (rango de 14) | 1,4–1,9 | 1,4–1,9 | ms | 0 | Sin cambio |
| Carga 5×40, p50 | 6,8 | 9,4 / 6,7 | ms | variación entre corridas | La corrida 1 fue más lenta; la 2 coincide con la baseline. Los endpoints de carga no se modificaron ⇒ ruido del equipo |
| Carga 5×40, errores / 429 | 0 / 0 | 0 / 0 | n | 0 | Sin cambio |
| Procesos hijos vivos | 0 | 0 | n | 0 | Sin fugas de procesos en lo medido |
| CSS / JS | 125,3 / 578,0 | 125,3 / 578,1 | KB | +0,1 KB JS | Aviso de restauración en administracion.js |

No se publican mejoras porcentuales: no hubo optimizaciones que medir.

## Observaciones útiles para la feria

- El servidor responde en ~1,5 ms a endpoints locales y se mantiene en ~65 MB de RSS: el backend no es el cuello de botella.
  El coste real de la experiencia estará en el navegador (esfera/Canvas, CSS con transparencias), que **no se midió**.
- El limitador general (240 solicitudes/min por IP) es compartido por todas las pestañas del mismo equipo.
  No se ha medido cuántas solicitudes por minuto genera la UI con navegación rápida y telemetría; conviene medirlo
  en el Bloque H antes de la demo para descartar 429 durante la exhibición.

## Fase 12.4 — después de G2 (sin proveedores externos)

Servidor temporal con `tests/sin-claves.mjs` (sin claves, sin `.env`, red solo loopback). Archivo: `despues-3.json`.

| Métrica | 12.2 (`despues-2`) | 12.4 (`despues-3`) | Interpretación |
|---|---|---|---|
| Inicio del servidor | 266 ms | 332 ms | Dentro de la variación entre corridas (274–303 en la baseline) |
| RSS en reposo | 65,3 MB | 65,9 MB | Ruido |
| p50 endpoints locales | ~1,5 ms | ~1,5 ms | Sin cambio |
| Carga 200 solicitudes, p95 | 8,3 ms | 7,4 ms | Sin cambio; 0 errores, 0 respuestas 429 |
| Máximo del event loop | 128,8 ms | 40,8 ms | Mejor en esta corrida; no se atribuye a ningún cambio |
| JS servido | 578,1 KB | 593,9 KB | +15,8 KB (correcciones 12.3/12.4) |

**Navegador (Playwright, 1280×720): SIN_BASELINE.** No hay una medición anterior hecha en las mismas condiciones.
No se usa como referencia el valor de 969 ms porque no se sabe qué proveedor respondió entonces.

| Flujo | Resultado 12.4 |
|---|---|
| Del inicio de sesión al panel | 1876 ms; 15 solicitudes a la API, ninguna duplicada |
| 5 recargas seguidas | 0 respuestas 429, 0 long tasks |
| Navegación rápida por 9 rutas | 0 respuestas 429, 0 long tasks |
| Chat determinista (3 mensajes) | 35, 53 y 49 ms |
| Plan local "clima y sismos" | 46 ms |
| Solicitud "informe word" | 57 ms; no se comprobó el texto de la respuesta (se revisa en el Bloque L) |
| Cierre de sesión | 241 ms |

`/api/quakes` y `/api/weather` respondieron 502 porque la barrera de red bloquea las fuentes públicas; no es un fallo de la aplicación.

### Esfera y animación de Feria (Bloque F)

Medición con un monitor de 144 Hz, la pestaña al frente y 6 s por estado.
- La CPU se obtuvo de `TaskDuration` de CDP: es el tiempo del hilo principal del renderer, no la GPU.
- Los cuadros se contaron con `clearRect` sobre `#esferaNucleo`.
- La prueba SSE de 60 min corría al mismo tiempo en otro proceso, con poca carga.

| Variante | Cuadros/s | CPU renderer, IDLE / PROCESSING | Script |
|---|---|---|---|
| Código anterior (avance por cuadro) | 144 | 14,3–14,9 % / 13,8–15,4 % | 7–8 % |
| Por tiempo, frecuencia nativa | 144 | 14,7 % / 14,5 % | 7,6 % |
| Por tiempo, límite de 60 | 72 | 9,5 % / 9,8 % | 4,1–4,5 % |
| Por tiempo, límite de 30 | 36 | 6,8 % / 7,0 % | 2,2 % |
| Vista sin esfera | 0 | 0,4 % | — |

**Decisión: `FPS_MAX = 60`.**
- Con el límite de 60 la CPU del renderer baja alrededor de un tercio y el movimiento se ve fluido.
- Con el límite de 30 se ahorra un poco más, pero no se eligió. La calidad visual no se evaluó con ningún instrumento, así que se optó por la opción conservadora para no degradar la animación sin justificarlo.
- A 144 Hz el límite de 60 deja 72 cuadros/s, porque la pantalla dibuja 1 de cada 2 cuadros.

**Corrección asociada:**
- Antes, la animación avanzaba un paso fijo en cada cuadro (`t += 0.016`), así que a 144 Hz giraba 2,4 veces más rápido que a 60 Hz.
- Ahora avanza según el tiempo transcurrido, con la misma velocidad en cualquier pantalla.
- La animación de Feria (`views/feria.js`) tenía el mismo problema y recibió la misma corrección y el mismo límite.
  Con ella: 72 cuadros/s y 4,8 % de CPU en el renderer; antes no se midió.

**Verificado con la versión final:**
- 9 estados a ~73 cuadros/s.
- Tras 10 montajes sigue habiendo un solo ciclo (73 cuadros/s).
- 0 cuadros/s en vistas sin esfera.
- 0–1 cuadros/s con la pestaña oculta, y vuelve a ~73 al mostrarla.
- Con movimiento reducido no hay animación continua; en Feria queda un cuadro quieto pintado.
- 0 `pageerror`.

El Canvas del Dashboard se pinta una sola vez y no tiene ciclo de animación, así que no se modificó.
