# VALIDACIÓN REAL DE GEMINI — BLOQUEADA

Gemini aparece configurado por `AI_API_KEY`, pero no se realizó ninguna solicitud real. Motivo: no pude verificar que el proyecto/modelo asociados operen dentro de cuota gratuita sin efectuar una llamada, y la autorización prohíbe asumir gratuidad o consumir cuotas de pago.

## Procedimiento para que el usuario verifique

1. En Google AI Studio, confirma el proyecto asociado a la clave.
2. Revisa **Billing**: el proyecto debe estar en gratuidad o tener cuota gratuita disponible para el modelo `gemini-2.5-flash`.
3. Consulta las cuotas del modelo y las condiciones de uso vigentes.
4. Confirma explícitamente que autorizas hasta 5 solicitudes de prueba con datos sintéticos.

**No compartas la clave**: solo debe permanecer en `.env` en el servidor.

## Prueba mínima pendiente (6 pasos)

1. Respuesta de texto simple con dato sintético.
2. Declaración de una herramienta de solo lectura y verificación de `functionCall`.
3. Ejecución local de esa herramienta.
4. Envío de `functionResponse` con el mismo `id` y continuación del modelo.
5. Solicitud compuesta con dos herramientas.
6. Rechazo de parámetros inválidos.
7. Respuesta final y medición real de latencia/tokens informados.

Sin esa autorización, las pruebas existentes con `fetchImpl` simulado **no** son evidencia de Gemini real. Function Calling y el bucle `functionResponse` permanecen `IMPLEMENTADO_SIN_VALIDAR`.
