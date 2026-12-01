# TURN MANAGER

`turn-manager.js` envuelve la máquina de estados de nueve estados sin reemplazarla:

| Fase del turno | Estado SELAH |
|---|---|
| ACTIVACIÓN / ESCUCHA | LISTENING |
| TRANSCRIPCIÓN / INTERPRETACIÓN / PROCESAMIENTO | PROCESSING |
| EJECUCIÓN | EXECUTING |
| ESPERA_APROBACION | AWAITING_APPROVAL |
| NARRACIÓN | SPEAKING |
| FINALIZADO | SUCCESS / ERROR / OFFLINE / IDLE |
| REPOSO | IDLE |

Mantiene `turno` (contador), `ultimaTranscripcion` (recortada) y `planActivo` por separado: una nueva activación mientras hay un plan en curso increments el turno sin perder la referencia al plan. Emite `selah:turno` al DOM para la esfera/HUD.

`engine.js` decide qué comandos de control cambian el turno: `SILENCIO` y cancelación de plan llevan a reposo/cancelado; las preguntas de estado se envían al chat; los ajustes de audio no cambian el estado del plan.
