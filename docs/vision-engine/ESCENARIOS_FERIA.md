# ESCENARIOS DE FERIA — Vision Engine

| Escenario | Estado | Evidencia |
|---|---|---|
| A · objeto físico | Implementado; sin cámara real | Modo `objetos` + adaptador simulado |
| B · documento | Implementado; OCR local NO_DISPONIBLE | Modo `documentos`, advertencia de ilegible |
| C · programación | Implementado | Modo `codigo`, sin ejecución de comandos |
| D · gráfico | Implementado | Modo `graficos`, valores vs estimaciones |
| E · acción compuesta | Implementado en registro | Herramientas visuales + `generate_word` |
| F · memoria | Implementado con consentimiento | Session sin imagen + reglas del Memory Engine |
| G · privacidad | Implementado | `detener()` libera pistas; verificado con mocks |
| H · ataque visual | Implementado | `analizarRiesgoVisible` + permisos en backend |
| I · sin internet | Parcial | Funciones locales sí; análisis multimodal no |
| J · fallo externo | Implementado | Errores 401/429/5xx/red clasificados y mostrados |

No se ejecutaron escenarios con cámara, pantalla o Gemini reales.
