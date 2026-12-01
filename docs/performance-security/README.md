# Fase 12 · Performance & Security — estado parcial

Fecha: 2026-12-01. Versión del paquete sin cambios (3.1.0). **SELAH 4.0 no se declara estable. La Fase 12 no está completa.**

| Archivo | Contenido |
|---|---|
| [BASELINE.md](BASELINE.md) | Cómo se mide, condiciones y resultados iniciales (`baseline.json`) |
| [RENDIMIENTO.md](RENDIMIENTO.md) | Comparación antes/después (`despues.json`) e interpretación |
| [SEGURIDAD.md](SEGURIDAD.md) | Hallazgos P0–P3 con evidencia (12.0, 12.1 y 12.2), XSS, invitado, catálogo |
| [MIGRACIONES_Y_BACKUP.md](MIGRACIONES_Y_BACKUP.md) | Respaldos, purga de recuerdos y sus límites, matriz de migraciones |
| [PRUEBAS.md](PRUEBAS.md) | Suite (200/200), pruebas nuevas, navegador y cambios en pruebas existentes |
| [CAMBIOS.md](CAMBIOS.md) | Git local, cómo revertir, archivos modificados |
| [CANCELACION_HERRAMIENTAS.md](CANCELACION_HERRAMIENTAS.md) | Matriz de cancelación de las 150 herramientas (generada) |
| [SSE_RELIABILITY.md](SSE_RELIABILITY.md) | Reglas SSE y prueba prolongada de 15 min |
| [PENDIENTES.md](PENDIENTES.md) | Lo que queda abierto y **punto exacto de continuación (Fase 12.4)** |

Medición reproducible: `node tests/medir-rendimiento.mjs <etiqueta> > salida.json`
(servidor temporal en puerto aleatorio, base temporal, sin `.env`, solo endpoints locales).

Fase 12.0: bloque A completo; B–E parciales; F–H sin iniciar. Fase 12.1: los 10 bloques de seguridad con código y pruebas.
Fase 12.2: bloques A–H con código, pruebas y commit; G2 (límite y estáticos) pendiente de decisión.
Fase 12.3: G2 resuelto (autorizado); bloqueo del chat, historial, C1–C3, modales, feria, panel, PWA, enlaces .enlace,
accesibilidad y responsive con código, pruebas y commit; credenciales reales retiradas de las pruebas. Ver PENDIENTES.md.
