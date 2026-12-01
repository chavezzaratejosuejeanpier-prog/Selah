# EXECUTION ENGINE

`lib/intelligence/executor.mjs` ejecuta planes validados.

## Orden

1. Validación del plan (parámetros, roles, ciclos, límites).
2. Evento `plan.started`.
3. Niveles topológicos: lecturas paralelas (≤2) y escrituras secuenciales.
4. Para cada paso: sustitución de `{{step-N}}` por resultados anteriores, comprobación de aprobación, verificación de idempotencia, ejecución con `AbortSignal` y timeout, verificación, auditoría y evento.
5. Estado final: `COMPLETED`, `AWAITING_APPROVAL`, `FAILED` o `CANCELLED`.

## Aprobaciones

Los pasos con `aprobacionRequerida` no se ejecutan si falta `stepId:firma` en el conjunto de aprobaciones. La firma es `sha256(userId|herramienta|parámetros canónicos)`, así que cambiar un parámetro invalida la autorización. Las aprobaciones se emiten fuera del modelo y se vinculan al usuario.

## Idempotencia

Para acciones con efectos se guarda la firma en un `Map` por solicitud; una segunda ejecución con los mismos parámetros devuelve `SKIPPED` con el resultado previo. No se reintentan automáticamente operaciones no idempotentes.

## Cancelación y timeout

- `AbortSignal.any()` + un `Promise.race()` garantizan que una herramienta que ignore la señal no cuelgue el plan.
- La cancelación externa marca `CANCELLED` los pasos pendientes; un timeout de herramienta se clasifica como fallo recuperable (los pasos de solo lectura se reintentan una vez).
- La cancelación **no revierte** efectos ya producidos: se devuelve la lista `efectos` y el mensaje lo explica.

## Concurrencia

Dos consultas de solo lectura pueden correr en paralelo. Las escrituras, SYSTEM y EXTERNAL siempre en serie. No hay ejecución duplicada: el orquestador deduplica y el ejecutor aplica idempotencia.

## Métricas reales

`duracionMs`, `herramientas`, `exitosas`, `fallidas`, `cancelaciones`, `aprobaciones`. No se calculan porcentajes de "inteligencia" ni precisión.
