# Validaciones reales autorizadas — 30/11/2026

Autorización: limitada (solo lectura + apertura de calculadora + archivos temporales + memoria sintética). Datos de prueba no sensibles. No se ejecutaron acciones de energía, cambios de registro, elevación, Telegram, Cloudflare ni correos.

Resultados crudos: `resultados-reales.json`.

| Prueba | Resultado | Evidencia |
|---|---|---|
| CPU | **4,62 %** (dos muestras, 400 ms, `node:os`) | `resultados.cpu.tipo = MEDICION` |
| RAM | **78,57 %** usada de 16 369 221 632 bytes | `resultados.ram` |
| Almacenamiento | **55,61 %** usada en `%LOCALAPPDATA%\Temp` | `resultados.almacenamiento` |
| GPU | NVIDIA GeForce RTX 4050 Laptop GPU, 6141 MB, temperatura **38,03 °C** | `nvidia-smi`, 1930 ms |
| Batería | **35 %**, estado 1 (CIM Win32_Battery), 1441 ms | `resultados.bateria` |
| Archivos temporales | carpeta, copia (42 bytes) y renombrado verificados | `resultados.archivos` |
| Calculadora | PID **17884**, proceso verificado, cerrado por la prueba | `resultados.calculadora` |
| Memoria sintética | 1 recuerdo guardado y recuperado, puntaje **0,85** | `resultados.memoria` |

La GPU devolvió memoria usada y utilización como `NO_DISPONIBLE` porque `nvidia-smi` entregó valores no numéricos en esos campos. No se inventaron valores.

No se incluyeron números de serie, identificadores de hardware, rutas personales fuera de `%TEMP%` ni contenido de archivos privados.

## No ejecutado

Gemini real, Function Calling, bucle `functionResponse`, micrófono, altavoces, cámara y pantalla: ver `GEMINI_PENDIENTE.md` y `PRUEBAS_FISICAS.md`.
