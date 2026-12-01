# RECUPERACIÓN DE ERRORES

`lib/intelligence/recovery.mjs` clasifica fallos en:

| Tipo | Significado | Decisión |
|---|---|---|
| `RECUPERABLE` | Timeout, 429, 5xx, sin red | 1 reintento solo si la herramienta es READ_ONLY; si no, omitir con explicación |
| `NO_RECUPERABLE` | Error de validación o lógica | Bloquear el paso y los dependientes |
| `REQUIERE_AUTORIZACION` | Falta aprobación | Paso `AWAITING_APPROVAL`, sin ejecución |
| `REQUIERE_CONFIGURACION` | Falta clave/token o herramienta no disponible | Bloquear e indicar qué configurar |
| `RESULTADO_INCIERTO` | La herramienta no confirmó efecto | Informar; nunca afirmar éxito |

## Reglas

- Los pasos dependientes de un fallo se marcan `BLOCKED` o `SKIPPED` con motivo.
- Los independientes pueden continuar si son seguros.
- No se reintentan operaciones WRITE/SYSTEM/EXTERNAL: su resultado puede ser incierto.
- Si Gemini falla, el orquestador usa `planLocal()`. Si no hay clave o se desactiva IA, el modo es `LOCAL`. Nunca se simula razonamiento generativo: se dice explícitamente "núcleo local".
- Si una herramienta devuelve `ok: false` o falla su `verificar()`, el paso es `FAILED` aunque el texto generado diga lo contrario.

## Cancelación

La cancelación detiene pasos pendientes y reporta `efectos` ya realizados. No revierte escrituras ni cierra procesos iniciados.
