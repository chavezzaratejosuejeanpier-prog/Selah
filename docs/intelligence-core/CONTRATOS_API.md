# CONTRATOS API

## POST /api/chat (modificado)

Mismo contrato de siempre; añade orquestación cuando `debeOrquestar(mensaje)` es verdadero. La respuesta puede incluir:

```
{
  ok, respuesta, proveedor, local, orchestrado: true,
  plan: { id, estado, objetivo, pasos: [{id, herramienta, estado, riesgo}] },
  resultados: { step-1: { estado, herramienta, verificado, resultado, fuente } },
  documentos: [{ nombre, mime, base64 }],
  metricas: { duracionMs, herramientas, exitosas, fallidas, cancelaciones, aprobaciones },
  errores: [{ stepId, herramienta, tipo, decision, mensaje }],
  codigo
}
```

La conversación simple (saludos, preguntas, intenciones antiguas) no cambia.

## POST /api/intelligence/run

Cuerpo: `{ mensaje, modulo? }`. Devuelve el resultado completo del orquestador (sin la inserción adicional en `messages`). `422` si el plan no se completó; `403` para invitado.

## GET /api/intelligence/status

`{ ok, limites, herramientas: [{id, categoria, riesgo, aprobacion, disponible, dependencia, roles, offline, timeoutMs}], total, disponibles, capacidades, proveedor }`.

## POST /api/intelligence/approve

Cuerpo: `{ planId, stepId, firma }`. `200` si la firma coincide con el plan del usuario; `400` si no.

## POST /api/intelligence/cancel

Cuerpo: `{ planId }`. `200` si se canceló; `400` si el plan no existe o no pertenece al usuario.

## GET /api/intelligence/events

SSE con eventos operativos. Requiere cookie de sesión. Eventos: ver `EVENT_ENGINE.md`.

## GET /api/diagnostics (ampliable)

Añade `inteligencia: { limites, herramientas, disponibles, modos }`. Sigue siendo solo admin y no expone claves.

## Persistencia

No se crearon tablas nuevas. Los planes y eventos viven en memoria con límites; la bitácora `audit` guarda `intelligence_plan`, `intelligence_run`, aprobaciones y cancelaciones.
