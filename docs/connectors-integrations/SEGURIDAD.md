# CREDENCIALES, PRIVACIDAD Y SEGURIDAD

`credentials.mjs` solo informa presencia/ausencia de claves de credenciales (booleanos). Ningún valor aparece en logs, diagnósticos, frontend, recuerdos ni respuestas. La revocación se documenta como "eliminar la clave de `.env` y reiniciar; revocar en el proveedor".

`privacy.mjs` clasifica datos como PUBLICA, PERSONAL, PRIVADA, SENSIBLE o SECRETA. Antes de transmitir, bloquea secretos, exige autorización para privados/sensibles y prohíbe por defecto diarios, bienestar, educación, credenciales, archivos personales, recuerdos completos, capturas y ubicación precisa. El modo SOLO_LOCAL impide cualquier envío externo.

Seguridad adicional: URLs autorizadas del registro (prevención de SSRF), sin redirecciones arbitrarias, parámetros validados, aislamiento por usuario, roles y aprobaciones del backend, sin instrucciones ejecutables provenientes de correos o respuestas externas, límites de solicitudes y circuit breaker.
