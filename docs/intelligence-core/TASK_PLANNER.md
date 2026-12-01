# TASK PLANNER

`lib/intelligence/planner.mjs` produce planes con:

```
{
  id, objetivo, creado, estado, timeoutMs,
  pasos: [{ id, herramienta, parametros, dependsOn, riesgo, aprobacionRequerida, estado, intentos }]
}
```

Estados de paso: `PENDING`, `READY`, `AWAITING_APPROVAL`, `RUNNING`, `COMPLETED`, `FAILED`, `CANCELLED`, `SKIPPED`, `BLOCKED`.

## Creación

- `crearPlan()` convierte llamadas validadas en pasos `step-1…step-N`, calcula riesgo y aprobación desde el registro (no desde el modelo) y valida el resultado.
- `planLocal()` es el planificador determinista sin IA. Reconoce patrones de clima, sismos, tsunami, noticias, tareas, recuerdos, programaciones con hora HH:MM, documentos, estado del sistema, etc., y devuelve `aclaraciones` cuando falta información obligatoria (por ejemplo, la hora de un recordatorio).
- `nivelesDe()` calcula niveles topológicos. Los pasos `READ_ONLY` del mismo nivel pueden ejecutarse en paralelo; los que tienen efectos secundarios van en serie.

## Ejemplo (escenario de feria)

«Consulta el clima de Piura y los últimos sismos, genera un Word y crea un aviso mañana a las 09:30» produce:

1. `get_weather` (READ_ONLY)
2. `get_earthquakes` (READ_ONLY)
3. `generate_word` (WRITE, depende de 1 y 2)
4. `create_schedule` (WRITE, aprobación requerida)

Si no se especifica hora, el plan devuelve `ACLARACION_REQUERIDA` y no inventa un horario.

## Límites

Máximo 8 pasos, 3 rondas de planeación (reservadas, no usadas aún), 12 llamadas por solicitud, 2 consultas externas paralelas, 120 s por plan. El modelo no puede modificar estos valores.

## Seguridad

`validarPlan()` rechaza herramientas inexistentes o no autorizadas, parámetros inválidos, IDs duplicados, dependencias inexistentes y ciclos (DFS con colores).
