# INTERFAZ, DIAGNÓSTICO Y ENDPOINTS

El centro de conexiones muestra: conectores registrados, configurados y verificados, modo IA y nota de que configurado no significa verificado. No hay botones "Conectar" falsos ni estados verdes por una URL válida.

Endpoints nuevos (solo lectura; diagnóstico admin):
`/api/connectors/registry`, `/capabilities`, `/router`, `/selection`, `/privacy`, `/usage`, `/local`, `/diagnostics`.

El diagnóstico de Administración → Sistema muestra proveedores, servicios, capacidades, última comprobación, latencia real, errores sanitizados, cuota conocida, modelos locales, OCR/voz/embeddings y selección contextual. **No consulta servicios externos al renderizar**.

Comandos de voz informativos se reenvían al chat; no conectan servicios ni narran credenciales.
