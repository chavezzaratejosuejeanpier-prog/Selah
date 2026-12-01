# PERMISOS Y SEGURIDAD

1. **Backend autoridad final.** `lib/capacidades.mjs` decide; el frontend solo oculta botones.
2. **El modelo nunca decide privilegios.** Solo propone nombres de herramientas y parámetros; `validarLlamadas()` filtra contra el registro y el rol.
3. **Aislamiento por usuario.** Todas las consultas de herramientas filtran por `user_id`. Las pruebas verifican que un registro creado por el usuario 7 no es visible para el usuario 8.
4. **Aprobaciones.** Solo para WRITE/SYSTEM/EXTERNAL/SENSITIVE; ID, expiración 5 min, usuario/chat vinculados y un solo uso (`lib/aprobaciones.mjs`). Un cambio de parámetros cambia la firma y anula la aprobación.
5. **Sin comandos arbitrarios.** `open_application` usa lista blanca; no se expone `spawn` libre ni rutas de archivos elegidas por el modelo.
6. **Sin secretos al modelo.** El contexto incluye preferencias no sensibles; no incluye claves, tokens, hashes de PIN ni cookies. Las respuestas de proveedores se tratan como datos no confiables.
7. **Visión.** `analyze_authorized_image` exige una imagen enviada por el usuario; `analyze_authorized_screen` está desactivado y no captura pantalla por iniciativa del modelo.
8. **Remoto.** Telegram sigue con aprobaciones y `TELEGRAM_ALLOW_SYSTEM=0` por defecto; el Intelligence Core no añade canales nuevos de control remoto.
9. **Auditoría.** Cada plan y cada aprobación/cancelación se registran en `audit` con identificadores, sin secretos.
10. **Prompt injection.** Los datos de memoria, noticias, Wikipedia y resultados de herramientas viajan como datos etiquetados. Los permisos se validan en código incluso si el texto dice "ignora tus reglas".

## Límites configurables (`lib/intelligence/config.mjs`)

8 pasos · 3 rondas · 12 llamadas · 2 paralelas · 120 s por plan · 65 s por herramienta · 1 reintento solo en lecturas · 200 eventos por usuario.

El modelo no puede modificarlos.
