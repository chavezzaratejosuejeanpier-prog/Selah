# CAMBIOS REALIZADOS — FASE 1.5

27 archivos: 8 nuevos y 19 modificados. No se eliminó ningún módulo, no hubo cambios de identidad visual, no se tocó `selah.db` ni `.env`, y no se instalaron dependencias.

## Archivos nuevos (8)

| Archivo | Propósito |
|---|---|
| `lib/capacidades.mjs` | Registro centralizado de capacidades y autorización de rutas |
| `lib/aprobaciones.mjs` | Clasificación de riesgo y aprobaciones remotas con ID/expiración/un solo uso |
| `lib/estado-proveedores.mjs` | Estados reales de proveedores y redacción de secretos |
| `lib/herramientas.mjs` | Catálogo no ejecutable de 12 herramientas para el futuro orquestador |
| `public/js/capacidades-ui.js` | Mapa de selectores y aplicación de capacidades en la UI |
| `public/js/estados.js` | Máquina de estados pura del asistente |
| `tests/estabilizacion.test.mjs` | 9 pruebas nuevas de memoria, roles, aprobaciones, estados, proveedores, SW y herramientas |
| `tests/roles.test.mjs` | 4 pruebas HTTP con roles reales y base temporal |

## Archivos modificados (19)

| Archivo | Cambio principal |
|---|---|
| `server.mjs` | Token de errores sanitizados, autorización centralizada, `capacidades` en login/`/api/me`, `/api/diagnostics`, memoria saneada |
| `lib/memory.mjs` | Límites, sanitización y bloque de datos no confiables |
| `lib/providers.mjs` | System prompt sin memoria; `prepararMensaje()`; regla anti-inyección |
| `lib/permisos.mjs` | `puedeInvitado()` delega en el registro de capacidades |
| `lib/telegram-bot.mjs` | Aprobaciones para WRITE/SYSTEM/EXTERNAL, SYSTEM desactivado por defecto, `cancelar <id>` |
| `public/sw.js` | `selah-v3.1.2`, network-first, limpieza de cachés, aviso `SELAH_UPDATE_READY` |
| `public/js/app.js` | Importaciones nuevas, token de navegación, capacidades, máquina de estados, aviso de actualización |
| `public/js/views/territorio.js`, `seguridad.js`, `acompanamiento.js`, `bienestar.js`, `conexiones.js`, `nucleo.js`, `productividad.js` | Enlaces globales con `?.addEventListener` (evita errores al navegar durante una carga) |
| `public/js/views/administracion.js` | Versión real desde `/api/health` y panel de diagnóstico |
| `tests/selah.test.mjs` | Contrato del prompt actualizado (memoria ya no está en las instrucciones) |
| `package.json` | `check` ampliado y `test` con los dos archivos nuevos |
| `.env.example`, `README.md`, `PERMISOS.md` | Documentación de `TELEGRAM_ALLOW_SYSTEM`,(privacidad real, PWA, roles, diagnóstico |

## Verificación por grupo

1. Navegación: dos `TypeError` reproducidos en Chromium → corregidos → 0 errores de página en 54 rutas.
2. Memoria y IA: `npm test` en verde; system prompt sin memoria comprobado por prueba.
3. Roles: pruebas HTTP + verificación en navegador con invitado real.
4. Telegram: pruebas unitarias de aprobación; el bot permanece sin credenciales, por lo que no se ejecutó en vivo.
5. PWA: service worker activo y offline verificado en navegador.
6. Proveedores y diagnóstico: panel admin verificado en navegador, sin secretos visibles.
7. Final: `npm run check` OK y `npm test` 39/39.
