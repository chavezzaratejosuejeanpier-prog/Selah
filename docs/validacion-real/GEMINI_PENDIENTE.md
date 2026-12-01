# Gemini real: pendiente (sin ejecución)

La autorización permite hasta 5 solicitudes dentro de cuotas **gratuitas verificadas**. No pude verificar de forma programática que las solicitudes usando la configuración existente (`AI_API_KEY` / modelo `gemini-2.5-flash`) sean gratuitas y no generen cargos: el contrato REST consultado no expone información de facturación previa sin realizar una llamada, y no se autorizó ningún gasto.

Por la instrucción «Si no puedes verificar que las solicitudes a Gemini serán gratuitas, no las ejecutes y documenta el motivo», **no se realizó ninguna solicitud real**.

Pendiente de validación:

1. Una llamada de herramienta de solo lectura con datos sintéticos.
2. Un resultado de herramienta.
3. La continuación del modelo tras recibir el resultado (`functionResponse`).
4. Una solicitud compuesta.
5. Rechazo de parámetros inválidos.
6. Respuesta final.

Todo lo implementado al respecto se probó con `fetchImpl` simulado en `tests/intelligence.test.mjs`, `tests/vision-engine.test.mjs` y `tests/system-control.test.mjs`. Esas pruebas **no** son evidencia de Gemini real.

Para habilitar la validación real haría falta que confirmes explícitamente que la clave configurada opera en un proyecto con cuota gratuita y que autorizas las 5 solicitudes.
