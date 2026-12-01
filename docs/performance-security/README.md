# Fase 12 · Performance & Security — estado parcial

Fecha: 2026-12-01. Versión del paquete sin cambios (3.1.0). **SELAH 4.0 no se declara estable. La Fase 12 no está completa.**

| Archivo | Contenido |
|---|---|
| [BASELINE.md](BASELINE.md) | Cómo se mide, condiciones y resultados iniciales (`baseline.json`) |
| [RENDIMIENTO.md](RENDIMIENTO.md) | Comparación antes/después (`despues.json`) e interpretación |
| [SEGURIDAD.md](SEGURIDAD.md) | Hallazgos P0–P3 con evidencia (12.0 y 12.1), XSS, invitado, catálogo |
| [MIGRACIONES_Y_BACKUP.md](MIGRACIONES_Y_BACKUP.md) | Respaldos, purga de recuerdos y sus límites, matriz de migraciones |
| [PRUEBAS.md](PRUEBAS.md) | Suite (159/159), pruebas nuevas y cambios en pruebas existentes |
| [CAMBIOS.md](CAMBIOS.md) | Git local, cómo revertir, archivos modificados |
| [PENDIENTES.md](PENDIENTES.md) | Lo que queda abierto y **punto exacto de continuación (Fase 12.2)** |

Medición reproducible: `node tests/medir-rendimiento.mjs <etiqueta> > salida.json`
(servidor temporal en puerto aleatorio, base temporal, sin `.env`, solo endpoints locales).

Fase 12.0: bloque A completo; B–E parciales; F–H sin iniciar. Fase 12.1: los 10 bloques de seguridad con código y pruebas.
