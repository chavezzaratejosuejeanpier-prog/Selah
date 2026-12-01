# ESTADO DE PROVEEDORES Y CONECTORES — FASE 1.5

## Módulo

`lib/estado-proveedores.mjs` define `ESTADOS_PROVEEDOR`, `diagnosticarProveedores({ comprobaciones })`, `resumenProveedores()` y `sanitizarDetalle()`.

| Estado | Significado |
|---|---|
| `CONFIGURADO` | Hay clave/ajuste (o es un servicio público sin clave). **No implica que responda.** |
| `SIN CONFIGURAR` | Faltan variables en `.env`. |
| `NO_VERIFICADO` | Configurado, pero no se comprobó en esta sesión. Estado por defecto. |
| `DISPONIBLE` | Hubo una comprobación real con respuesta correcta. |
| `ERROR_AUTENTICACION` | La credencial fue rechazada. |
| `LIMITE_ALCANZADO` | Cuota/límite agotado. |
| `SIN_CONEXION` | No hay red. |
| `TEMPORALMENTE_NO_DISPONIBLE` | Error 5xx o similar del proveedor. |

## Servicios incluidos

Gemini, Anthropic, OpenAI, GitHub Models, ElevenLabs, Telegram, Gmail, Google Calendar, Open-Meteo, USGS, NOAA/NWS/PTWC, Google News RSS, Wikipedia, OpenStreetMap (14).

## Comportamiento

- El diagnóstico **no realiza ninguna petición de red** y **no consume cuotas**: solo lee variables de entorno y, si se le inyectan comprobaciones reales, usa esos resultados.
- `sanitizarDetalle()` redacta patrones `api_key=…`, `token: …`, `secret`, `password` y `sk-…`, y limita el texto a 240 caracteres.
- Alternativas declaradas: sin ElevenLabs → voz del navegador; sin proveedor de IA → núcleo local de reglas; sin Google → exportación local; sin teselas → mapa en esquema.
- `/api/diagnostics` (admin) expone el listado, resumen, comprobación previa y errores recientes sanitizados.

## Estado observado en el equipo (sin revelar valores)

Gemini configurado vía `AI_API_KEY`; el resto de proveedores de IA, voz y mensajería sin configurar. Los servicios públicos están disponibles como código, pero **no se verificaron en red durante esta fase** y por eso aparecen como `NO_VERIFICADO`.

## Pruebas

- `diagnosticarProveedores({ comprobaciones })` con resultados inyectados: `DISPONIBLE`, `ERROR_AUTENTICACION` con secreto redactado, `NO_VERIFICADO` y `SIN CONFIGURAR`.
- `resumenProveedores()` cuenta correctamente los 14 servicios.
- `sanitizarDetalle("token: abcdef123456")` → `token: [REDACTADO]`.
- Navegador: el panel de diagnóstico muestra proveedores y comprobaciones sin claves visibles.
