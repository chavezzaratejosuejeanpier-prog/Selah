# Fase 12.0 · Performance & Security — estado parcial

Fecha: 2026-12-01. Versión del paquete sin cambios (3.1.0). **SELAH 4.0 no se declara estable.**

| Archivo | Contenido |
|---|---|
| [BASELINE.md](BASELINE.md) | Cómo se mide, condiciones y resultados iniciales (`baseline.json`) |
| [RENDIMIENTO.md](RENDIMIENTO.md) | Comparación antes/después (`despues.json`) e interpretación |
| [SEGURIDAD.md](SEGURIDAD.md) | Hallazgos P0–P3 con evidencia, verificado vs. no verificado |
| [MIGRACIONES_Y_BACKUP.md](MIGRACIONES_Y_BACKUP.md) | Respaldos, restauración y recuerdos eliminados |
| [PRUEBAS.md](PRUEBAS.md) | Suite (133/133), pruebas nuevas y cambios en pruebas existentes |
| [CAMBIOS.md](CAMBIOS.md) | Archivos modificados y copia de recuperación |
| [PENDIENTES.md](PENDIENTES.md) | Bloques no completados y **punto exacto de continuación** |

Medición reproducible: `node tests/medir-rendimiento.mjs <etiqueta> > salida.json`
(servidor temporal en puerto aleatorio, base temporal, sin `.env`, solo endpoints locales).

Bloques completados: **A** (estado inicial, respaldo, baseline). Parcialmente: **B, C, D, E**.
No iniciados: **F, G, H** y parte de **I**. Ver PENDIENTES.md.
