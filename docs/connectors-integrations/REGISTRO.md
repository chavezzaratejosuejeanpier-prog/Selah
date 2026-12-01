# REGISTRO DE CONECTORES

18 conectores con identificador, nombre, categoría, proveedor, URL oficial (solo cuando ya se usa en el código), credenciales requeridas, capacidades, permisos, estado, disponibilidad offline, tipos de datos, timeout, coste conocido (`DESCONOCIDO` salvo verificación) y método de desconexión.

Estados: `NO_CONFIGURADO`, `CONFIGURADO`, `DISPONIBLE`, `PENDIENTE_VALIDACION`, `ERROR_AUTENTICACION`, `LIMITE_ALCANZADO`, `SIN_CONEXION`, `NO_DISPONIBLE`, `DESHABILITADO`.

Regla crítica: **CONFIGURADO no implica DISPONIBLE ni VERIFICADO**. Gemini figura `PENDIENTE_VALIDACION`; OpenAI/Anthropic/GitHub `NO_CONFIGURADO`; Telegram/Gmail/Calendar/MCP/IoT `DESHABILITADO`; Ollama/voz local/OCR local `NO_DISPONIBLE`; núcleo de reglas, Open-Meteo, USGS, NOAA y OpenStreetMap `DISPONIBLE` por integración previa.

No se realizan pruebas externas automáticas al cargar la interfaz.
