# INCIDENTES Y SIMULACIONES

**Incidentes:** tabla `crisis_incidents` para registros manuales con título, tipo, ubicación, fecha, descripción, fuente, responsable y estado (`REGISTRADO`, `EN_REVISION`, `EN_SEGUIMIENTO`, `CERRADO`). El estado es **interno de SELAH**, nunca el estado oficial de una emergencia: cerrar una tarea no declara resuelto un incidente real.

**Simulaciones:** tres escenarios predefinidos (lluvias en Piura, sismo, fuente caída). Cada evento lleva la etiqueta permanente `SIMULACIÓN — EJERCICIO DEMOSTRATIVO`. Inicio manual, pausa, reanudación, detención/cancelación y resultados registrados en `crisis_simulations`. No se envían comunicaciones externas, no se activan sirenas ni se mezclan datos ficticios con boletines reales.

La vista de Sala de Crisis muestra la etiqueta de simulación en su encabezado.
