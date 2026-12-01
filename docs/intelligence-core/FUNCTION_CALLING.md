# FUNCTION CALLING CON GEMINI

## Contrato consultado

Se revisó la documentación oficial de Gemini (Generate Content API / Function calling): las declaraciones se envían en `tools: [{ functionDeclarations: [{ name, description, parameters: { type: "object", properties, required } }] }]`, el modelo responde con `candidates[0].content.parts[].functionCall`, y `generationConfig.toolConfig.functionCallingConfig.mode` permite `AUTO`/`VALIDATED`. El adaptador usa `AUTO`, que es el modo por defecto y el más conservador.

## Implementación

`lib/intelligence/provider-adapter.mjs`:

- `construirSolicitud()` arma `contents` con el bloque de datos no confiables, el historial (máx. 8 turnos) y el mensaje, garantizando que el primer contenido sea `user`.
- `declaracionesGemini()` solo incluye herramientas disponibles y autorizadas para el rol.
- `seleccionarHerramientas()` llama a `POST https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent` con `x-goog-api-key` y `AbortSignal.timeout`.
- `extraerLlamadas()` lee `functionCall` y texto; **no ejecuta nada**.
- Errores HTTP se clasifican: 401/403 → `REQUIERE_CONFIGURACION`, 429 → `RECUPERABLE`, 5xx → `RECUPERABLE`, sin red → `RECUPERABLE`. Nunca se devuelve la clave en mensajes.

## Validación posterior

Toda propuesta pasa por `validarLlamadas()`: nombre existente, disponible, rol autorizado, parámetros completos y dentro de rango, máximo 12 llamadas. Las rechazadas se cuentan y no se ejecutan. El orquestador deduplica por `userId + herramienta + parámetros`.

## Lo que NO se hizo

- No se realizaron llamadas reales a Gemini en esta fase: no había autorización para consumir cuotas ni enviar datos de prueba. Las pruebas usan `fetchImpl` simulado.
- No se implementó el bucle `functionResponse` multi-turno: el plan se ejecuta y se responde en un solo ciclo. Está pendiente para una fase posterior.
- No se usa `VALIDATED` ni `allowed_function_names`: la autoridad es el validador local, no el modo del proveedor.
- No se reenvían `thought_signature` ni fenómenos internos del modelo.
