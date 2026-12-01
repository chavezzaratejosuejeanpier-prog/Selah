# PENDIENTES — Memory Engine

## No ejecutado por falta de autorización

1. Gemini real, Function Calling y bucle `functionResponse`.
2. Micrófono/altavoces reales y jurado.
3. Proveedores de embeddings (Ollama, externos): no instalados, no autorizados.
4. Túnel Cloudflare, Telegram, Gmail y Calendar: sin credenciales.
5. Prueba de eliminación en respaldos cifrados existentes: la tumba protege la base activa, pero un respaldo antiguo podría reintroducir el dato al restaurarse. No se modificaron respaldos del usuario.

## Limitaciones

- La búsqueda activa es **textual**, no vectorial; FTS5 está disponible pero no se creó tabla FTS. No se presenta como semántica.
- No hay resúmenes conversacionales generativos: se mantiene el historial existente y se usa extracción textual conservadora.
- No hay visualización de grafo: la interfaz ofrece lista con categorías, estados y motivo de recuperación, sin conexiones decorativas.
- El archivado automático solo ocurre por vigencia vencida o sustitución, nunca por antigüedad.
- La relevancia usa pesos justificados por pruebas, no aprendizaje automático.

## Criterio para feria

Solo con evidencia real de Gemini y micrófono, y con la decisión del usuario sobre respaldos y proveedores externos. Hasta entonces: 87/87 pruebas automatizadas, 54 rutas sin regresiones, base real intacta y limitaciones documentadas. **No se declara memoria semántica vectorial funcional.**
