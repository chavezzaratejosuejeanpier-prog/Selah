# PENDIENTES — Voice Engine

## Requieren autorización

1. **Micrófono y altavoces físicos**: no se concedieron permisos; las pruebas son mocks.
2. **Gemini real**: sin autorización para consumir cuotas ni enviar datos de prueba; sigue pendiente el bucle `functionResponse` del Intelligence Core.
3. **ElevenLabs**: sin clave configurada; el fallback al navegador está implementado pero no probado con el proveedor real.
4. **Telegram, Gmail, Calendar y Cloudflare**: sin credenciales; no se expuso el servidor.
5. **Motores locales (Whisper, Piper, openWakeWord)**: no instalados; solo existe el contrato extensible y la documentación de requisitos.

## Limitaciones

- Web Speech depende del navegador y puede usar servicios externos; no se afirma transcripción local.
- No hay identificación de hablante ni biometría de voz (está prohibido usarla como autenticación).
- Con altavoces, barge-in puede no ser confiable; se ofrece botón de interrupción y se recomienda audífonos.
- La esfera usa el nivel real del micrófono cuando existe; con `speechSynthesis` no hay muestras reales, por lo que se usa un indicador de reproducción, no un visualizador de amplitud falso.
- Escucha en segundo plano limitada por el navegador; navegador cerrado y Windows bloqueado no están soportados sin un proceso nativo (fase posterior).
- Las latencias no se muestran hasta medirlas; no hay porcentajes de precisión.

## Criterio para feria

Solo con evidencia de micrófono real, interrupción con altavoces/audífonos, y configuración verificada (`SELAH_DEV=0`, sin túnel público hasta autorización). Hasta entonces: 76/76 pruebas automatizadas y 54 rutas sin errores, pero **no se declara listo para feria**.

## Actualización Fase 6.0

Hay autorización limitada para micrófono y altavoces, pero requiere tu participación directa. Los pasos exactos están en `docs/validacion-real/PRUEBAS_FISICAS.md`; no se ejecutaron.
