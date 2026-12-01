# ESCENARIOS DE FERIA — Voice Engine

| Escenario | Estado | Evidencia |
|---|---|---|
| A · «Selah» | Implementado; tono, estado LISTENING y espera sin saludo | Pruebas 8-12 + UI de voz |
| B · conversación | Implementado; transcripción → chat → voz → estado | Pruebas 5-7, 12, 23 |
| C · tarea compleja | Implementado; plan + narración breve + documento (Fase 2) | Prueba 24-26 + UI de planes |
| D · interrupción | Implementado dentro de capacidades verificadas (barge-in con la API del navegador) | Pruebas 14-17, 22 |
| E · cancelación | Implementado; comando explícito sobre plan, efectos informados | Prueba 24-26 |
| F · aprobación | Backend conserva firma/expiración/un solo uso; voz solo propone | Prueba 24-26 + documentación de permisos |
| G · sin internet | Modo local del Intelligence Core y voz del navegador cuando exista | Pruebas 18-21 + navegador offline |
| H · conversación de varios turnos | Parcial: se probó por código y mocks, no con micrófono físico | Ver PENDIENTES.md |

## No ejecutado

Micrófono real, altavoces reales, Gemini real, ElevenLabs real, Telegram y Cloudflare. No se presentan como verificados.
