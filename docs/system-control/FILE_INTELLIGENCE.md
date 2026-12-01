# FILE INTELLIGENCE

`lib/system/files.mjs` trabaja solo sobre carpetas registradas por usuario (`registrarRaiz(userId, ruta)`).

Protecciones:

- `path.resolve` + comprobación de prefijo; `..` y rutas absolutas se rechazan.
- Lista de nombres sensibles (`.env`, `.ssh`, credenciales, cookies, `AppData`, claves).
- Enlaces simbólicos rechazados con `lstatSync`.
- Profundidad máxima 6 y hasta 100 resultados.
- Sin borrado permanente; `crearCarpeta`, `copiar` y `renombrar` fallan si el destino existe.
- Límite de 20 MB por archivo copiado.
- Aislamiento: cada usuario tiene su propia raíz; sin raíz, la operación falla.

Operaciones implementadas: listar, buscar por nombre/extensión, crear carpeta, copiar, renombrar. No se envía contenido a Gemini sin consentimiento específico.

Validación real: carpeta temporal, copia de 42 bytes y renombrado verificados.
