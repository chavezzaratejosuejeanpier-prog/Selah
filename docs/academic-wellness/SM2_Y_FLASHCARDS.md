# SM-2, FLASHCARDS Y REPETICIÓN

Se reutiliza `lib/repaso.mjs` sin reiniciar progreso existente. `calcularSiguiente()` aplica SM-2: la primera respuesta correcta programa 1 día, la segunda 6, luego `intervalo × facilidad`; si falla, vuelve al día 1. `tarjetasPendientes()` decide qué tarjetas tocan hoy.

Se añadieron CRUD de tarjetas, resumen (`total`, `pendientes`, `dominadas`) y generación de propuestas desde texto para revisión antes de guardar. No se crean duplicados innecesarios.

Las fechas son cálculos del algoritmo; **no** son resultados reales de memoria humana. No se publican probabilidades de retención.
