# MATRIZ DE PERMISOS — FASE 1.5

## Registro centralizado

`lib/capacidades.mjs` define `CAPACIDADES`, `capacidadesDe(rol)`, `puede(rol, capacidad)` y `autorizar(rol, metodo, ruta)`. `lib/permisos.mjs` conserva `puedeInvitado()` como alias de compatibilidad.

| Capacidad | admin | usuario | invitado |
|---|---|---|---|
| `chat` | sí | sí | no |
| `escribir` | sí | sí | no |
| `borrarHistorial` | sí | sí | no |
| `exportar` | sí | sí | no |
| `herramientas` | sí | sí | no |
| `conectores` | sí | sí | no |
| `administrar` | sí | no | no |

## Reglas de ruta (`autorizar`)

- `admin`: todas.
- `usuario`: todas salvo `/api/admin*` (además, cada handler sensible vuelve a comprobar con `esAdmin()`).
- `invitado`: GET salvo `/api/admin*` y `/api/reports/export`; solo `POST /api/auth/logout` como escritura.
- Las rutas públicas (`/api/health`, `/api/fuentes`, `/api/weather`, `/api/news`, `/api/search`, `/api/dev/login`) no se ven afectadas porque la comprobación solo se aplica cuando hay sesión autenticada.

## Frontend

`/api/me` y el login devuelven `capacidades`. `public/js/capacidades-ui.js` contiene un mapa de selectores por capacidad y deshabilita u oculta los controles. `app.js` lo invoca tras renderizar cada vista. Ocultar botones **no** es seguridad: el backend vuelve a verificar cada petición.

| Capacidad UI | Ejemplos de controles |
|---|---|
| `chat` | `#chatForm`, `#planEnviar` |
| `escribir` | `#metaCrear`, `#animoGuardar`, `#memoriaGuardar`, `#notaGuardar`, `#progGuardar` |
| `exportar` | `#repCsv`, `#repJson`, `#agendaIcs`, `#backupDescargar` |
| `herramientas` | `#docGenerar`, `#plagioAnalizar`, `#panelAbrirTerminal` |
| `conectores` | `#tgEnviar`, `#gmEnviar`, `#devImportar` |
| `borrarHistorial` | `#btnLimpiarChat` |
| `administrar` | `#diagCargar`, `#backupRestaurar`, `#auditRefrescar`, `#sysGuardar` |

## Evidencia

- Pruebas unitarias: `capacidadesDe`, `puede`, `autorizar` y coincidencia de nombres entre backend y selectores UI.
- Pruebas HTTP (`tests/roles.test.mjs`): invitado recibe capacidades falsas; POST `/api/tasks`, `/api/memory`, `/api/chat`; GET `/api/admin/audit`, `/api/admin/users`, `/api/diagnostics`, `/api/reports/export` → **403**; GET `/api/tasks`, `/api/notes` y POST `/api/auth/logout` → **200**; admin crea tareas y consulta `/api/diagnostics` → **201/200**.
- Navegador: invitado ve `#metaCrear` y `#btnLimpiarChat` deshabilitados, `#sysGuardar` oculto y ningún panel de diagnóstico; 0 errores de página.

## Revisión específica

| Aspecto | Resultado |
|---|---|
| Acceso directo a rutas | 403 en insuficientes |
| Modificación de datos | bloqueada para invitado |
| Exportación | bloqueada para invitado |
| Administración | bloqueada para admin-only |
| Uso del chat | bloqueado para invitado |
| Ejecución de herramientas | bloqueada para invitado |
| Gestión de conectores | bloqueada para invitado |
| Información privada | siempre filtrada por `user_id`; admin ve bitácora global por diseño |
