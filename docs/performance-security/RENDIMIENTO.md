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
