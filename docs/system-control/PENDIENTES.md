# PENDIENTES — System Control

## No ejecutado

- Gemini real, Function Calling y bucle `functionResponse`: sin verificación de cuota gratuita; ver `docs/validacion-real/GEMINI_PENDIENTE.md`.
- Micrófono, altavoces, cámara y pantalla: requieren participación directa; pasos en `PRUEBAS_FISICAS.md`.
- Generación de informe con Gemini y tareas compuestas J: pendiente.
- SSE prolongado: no se sostuvo una conexión durante minutos.

## No disponible por diseño

- Window Manager, control de volumen del sistema, operaciones de energía, cierre de aplicaciones/procesos, ejecución de comandos arbitrarios, registro de workspaces reales.
- No se instaló ninguna dependencia ni servicio de Windows.

## Riesgos

- Restaurar un respaldo antiguo del Memory Engine podría reintroducir recuerdos eliminados.
- La telemetría depende de fuentes del sistema; si fallan, se informa `NO_DISPONIBLE`.
- `nvidia-smi` devolvió `N/A` en memoria usada y utilización; se marcaron como no disponibles.

## Criterio para feria

Ya hay telemetría real y apertura verificada, pero **no se declara listo para feria** sin la validación de Gemini y las pruebas físicas guiadas. Versión estable: `3.1.0`.
