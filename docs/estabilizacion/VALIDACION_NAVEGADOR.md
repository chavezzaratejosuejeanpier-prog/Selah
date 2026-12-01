# VALIDACIÓN REAL EN NAVEGADOR — FASE 1.5

## Herramienta y alcance

- **Sí había automatización disponible**: Playwright `1.64.1` instalado globalmente y Chromium `156.0.8078.4` en el equipo. No se instalaron dependencias ni se modificó el proyecto para ello.
- Servidor de pruebas: copia de `server.mjs`, `lib/` y `public/` en carpeta temporal (`os.tmpdir()`), puerto aleatorio, `HOST=127.0.0.1`, base SQLite nueva. **No se escribió en ninguna base real.** Nota: en el workspace de esta fase aún no existe `selah.db` (se crea al iniciar); la copia antigua en `C:\Users\chave\Downloads\SELAH\SELAH\selah.db` conserva su fecha del 25/11/2026 y no fue tocada.
- Las peticiones a dominios externos se bloquearon a propósito (`context.route`) para medir degradación sin consumir cuotas ni depender de internet.
- Scripts temporales usados (fuera del proyecto): `selah-browser-check.mjs`, `selah-invitado-check.mjs`, `selah-diag-check.mjs` en `%LOCALAPPDATA%\Temp\opencode`.

## Resultado: las 54 rutas módulo:tab

| Métrica | Antes de corregir | Después |
|---|---|---|
| Rutas con contenido | 54/54 | 54/54 |
| Pantallas trabadas en "cargando" | 0 | 0 |
| Errores de página (`pageerror`) | 2 | **0** |
| Rutas con nuevos problemas | 2 (`territorio:ayuda`, `seguridad:privacidad`) | **0** |
| Respuestas HTTP ≥500 | 0 | 0 |
| Desbordamiento horizontal 1365 px | 0 | 0 |
| Desbordamiento a 390 px | no | no |
| Paleta con `/` | no comprobado | **sí abre** |
| Service worker | registrado y activo | registrado y activo (`selah-v3.1.2`) |
| Offline (navegación a otra vista) | no comprobado | **sí** (605 chars de contenido) |

### Errores reales detectados y corregidos

1. `TypeError: Cannot read properties of null (reading 'addEventListener')` en `territorio.js:329` (`#sismosRefrescar`).
2. El mismo error en `seguridad.js:331` (`#kevRefrescar`).

Causa: vistas asíncronas que terminan después de que el usuario navegó a otra pestaña. El action bar ya pertenecía a la vista nueva. Se corrigió con un **token de navegación** en `app.js` (`navegacionToken`) que impide que una vista obsoleta escriba en la barra de acciones o en el contenedor actual, y con encadenamiento opcional (`?.addEventListener`) en los 16 enlaces globales de las vistas.

### Errores de consola restantes (4, esperados en este escenario)

- `net::ERR_FAILED` ×2: APIs externas bloqueadas deliberadamente.
- `401 Unauthorized`: `/api/me` previo al login durante el arranque.
- `ERR_INTERNET_DISCONNECTED`: prueba offline deliberada.

No hay errores de JavaScript.

## Verificación de roles en navegador

Con un usuario `invitado` real (creado vía API y degradado por el administrador):

| Comprobación | Resultado |
|---|---|
| `/api/me` devuelve `capacidades` con todo en `false` | sí |
| Panel de diagnóstico (`#diagCargar`) | no existe para invitado |
| Guardar preferencias (`#sysGuardar`) | oculto |
| Crear meta (`#metaCrear`) | deshabilitado |
| Limpiar historial (`#btnLimpiarChat`) | deshabilitado |
| Errores de página | 0 |

## Verificación del diagnóstico

En *Administración → Sistema → Comprobar estado* (admin): 1032 caracteres renderizados, versión `3.1.0`, 15 módulos / 54 rutas, proveedores listados, comprobaciones previas y **ninguna clave en el texto**.

## No ejecutado (requiere autorización)

- Cámara, micrófono, pantalla y notificaciones reales (permisos del navegador).
- Chat real con Gemini y TTS real con ElevenLabs (elección del usuario sobre cuotas y envío de datos).
- Túnel Cloudflare y bot de Telegram con credenciales.
- Prueba de actualización PWA forzando un cambio de versión (procedimiento reproducible abajo).

## Procedimiento reproducible para la actualización PWA

1. Cambiar `CACHE` en `public/sw.js` a una versión nueva (p. ej. `selah-v3.1.3`).
2. Recargar `http://127.0.0.1:4173` dos veces con el servidor encendido.
3. Verificar en DevTools → Application → Service Workers que el nuevo worker esté `activated`.
4. Confirmar que aparece el aviso "Hay una actualización disponible…" y que **no** hay recarga automática.
5. Comprobar que la petición de `/js/app.js` se sirve desde la red (network-first) y, sin conexión, desde caché.
