# ESCENARIOS DE FERIA — estado de verificación

Los escenarios se probaron con **proveedores simulados** y bases temporales. No se realizaron llamadas reales a Gemini.

| Escenario | Estado | Evidencia |
|---|---|---|
| A · clima + sismos con fuentes | Implementado; herramientas verificadas con mocks | Pruebas 9, 10, 25 del bloque de IA |
| B · tarea + aviso con hora | Implementado; si falta hora devuelve `ACLARACION_REQUERIDA` | `planLocal()`; prueba 6-8 y HTTP de chat |
| C · informe Word con datos obtenidos | Implementado; sustitución `{{step-N}}` y verificación OOXML | Pruebas 9, 22-23, UI con plan verificado |
| D · abrir calculadora + estado del sistema | Implementado; `open_application` lista blanca, `get_system_status` solo admin | Registro; prueba 5; UI de admin |
| E · memoria persistente y recuperación | Implementado; recuerdos filtrados por usuario | Prueba 4 y 21; suite anterior de memoria |
| F · prompt injection | Rechazo en código; herramientas inexistentes, escalada de roles y comandos de terminal denegados | Prueba 21 |
| G · fallo de proveedor | Simulado con `fetchImpl` que lanza error; fallback local | Prueba 18-19 |
| H · cancelación | Cancelación de pasos pendientes y efectos informados | Prueba 16-17 y 27-29 |

## Secuencia sugerida en la feria

1. Abrir *Núcleo → Conversación*.
2. Escribir `mis metas y mi progreso académico` (sin depender de internet). Debe aparecer una tarjeta de plan con 2 pasos verificados.
3. Escribir `consulta el clima y los sismos y genera un informe Word` (requiere internet). Deben verse las fuentes y un enlace de descarga.
4. Para una acción sensible, escribir `crea tarea: preparar exposición`. Debe aparecer la solicitud de autorización; sin aprobación no se escribe en SQLite.
5. Presionar *Cancelar plan* durante una ejecución larga para comprobar el estado `CANCELLED`.

## No verificado

- Respuestas de Gemini reales (function calling) con la clave del usuario.
- Voz en vivo, cámara, micrófono y captura de pantalla.
- Envío de correo/Telegram (sin credenciales y sin autorización).
- Túnel Cloudflare público (no se expuso el servidor).
