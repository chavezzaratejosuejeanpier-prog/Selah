# TELEMETRÍA Y RENDIMIENTO

- Frecuencia en el panel: bajo demanda; no hay muestreo continuo automático.
- `sampleMs` de CPU: 400 ms por defecto (300 ms en el endpoint HTTP), medido con dos muestras.
- Una sola consulta centralizada sirve a cada petición; no se crea un proceso por cliente.
- Historial: no se persiste; el diagnóstico guarda contadores y última duración.
- Las suscripciones SSE se limpian al cerrar sesión; el panel no crea temporizadores duplicados al navegar.
- `windows-adapter` usa `timeout: 8000` y `maxBuffer: 256 KB`.
- No se envía telemetría a Gemini.

Mediciones reales (ver `docs/validacion-real/`): GPU 1930 ms, batería 1441 ms, CPU 400 ms de intervalo. No se publican porcentajes de precisión ni latencias no medidas.
