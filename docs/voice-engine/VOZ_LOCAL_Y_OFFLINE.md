# VOZ LOCAL Y OFFLINE (propuesto, no instalado)

No se descargaron modelos ni se instalaron componentes. La configuración actual usa Web Speech y el navegador/ElevenLabs.

| Opción | Requisitos | SO | Recursos aproximados | Licencia | Privacidad | Integración prevista |
|---|---|---|---|---|---|---|
| Whisper.cpp | compilador + modelo GGML | Windows/Linux/macOS | CPU/GPU; modelos desde ~75 MB (tiny) hasta cientos de MB | MIT (código) + licencia del modelo | local | proceso hijo opcional con contrato JSON por stdin/stdout |
| Faster Whisper | Python + modelo CTranslate2 | Windows/Linux | similar; dependencia Python | GPL-3.0 (verificar) | local | servicio local opcional, nunca dependencia de producción |
| Piper | binario + modelo ONNX | Windows/Linux | bajo CPU; voces ~60-120 MB | MIT (verificar modelo) | local | mismo contrato de proveedor TTS |
| openWakeWord | Python + modelos pequeños | Windows/Linux | muy bajo | Apache-2.0 (verificar) | local | detector auxiliar, nunca autoridad de permisos |

Los datos son orientativos y **deben verificarse en la documentación oficial vigente** antes de recomendar una versión o comando de instalación. No se ejecutaron instalaciones.

## Contrato extensible

`public/js/voice/providers.js` ya declara disponibilidad y motivo; un futuro proveedor local solo debe añadir un descriptor con `id`, `disponible`, `estado`, `motivo`, `internet: "no"` y `cancelable`. La selección en `synthesis.js` decide sin tocar el motor.

## Escucha en segundo plano

Viabilidad real: pestaña abierta (sí), pestaña sin foco (limitada por el navegador), minimizada (depende del navegador), PWA (limitada), navegador cerrado (no), Windows bloqueado (no con la arquitectura actual). No se instalaron servicios de Windows ni se modificó el registro. Siempre existe un control visible para desactivar la escucha.
