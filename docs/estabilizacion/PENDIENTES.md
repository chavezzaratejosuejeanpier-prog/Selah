# PENDIENTES — FASE 1.5

## Requieren autorización o configuración del usuario

1. **Prueba real de cámara, micrófono, pantalla y notificaciones** en el navegador de la feria. No se ejecutó: requiere conceder permisos.
2. **Chat real con Gemini y voz real con ElevenLabs**: no se consumieron cuotas ni se enviaron datos reales. Sin clave de ElevenLabs; Gemini queda configurado pero `NO_VERIFICADO` en el diagnóstico.
3. **Telegram y túnel Cloudflare**: no hay tokens ni `cloudflared.exe` configurados. No se expuso el servidor.
4. **Verificar el comportamiento de Web Speech** en el navegador objetivo (posible procesamiento externo del audio) y decidir si se documenta o se cambia el motor.
5. **Iconos PNG 192/512 para iOS** (E-25 de la auditoría): requiere generar assets nuevos.
6. **Aprobación para activar `TELEGRAM_ALLOW_SYSTEM=1`**: no recomendado durante la feria.

## Riesgos known/documentados

| ID | Riesgo | Estado |
|---|---|---|
| E-17 | `actualidad.js` no comprueba `datos.ok` y habla sin respetar `leerRespuestas` | pendiente |
| E-18 | `vision.js` no libera el `MediaStream` al terminar la compartición nativa | pendiente |
| E-19 | `guardarPref()` silencia errores y algunas vistas anuncian éxito | pendiente |
| E-20 | `conexiones.js`: `await archivo.text()` fuera del `try` | pendiente |
| E-21 | `cargarHistorial()` puede quedar en "cargando" si falla | pendiente |
| E-22 | `nivelAcademico` y `feriaNarracion` no persisten | pendiente |
| E-23 | Pulso manual guarda valores por defecto al dejar el formulario vacío | pendiente |
| E-24 | Algunas tarjetas de bienestar siguen mostrando heurísticas como medición | pendiente |
| E-26 | Varios `recargar()` sin `catch` en vistas pequeñas | pendiente |
| E-27 | `leerCookies()` sin guardia ante cookie malformada | pendiente |
| E-30 | Carrera de `cerrarTerminal()` al reabrir en menos de 260 ms | pendiente |
| E-31 | `speechSynthesis.getVoices()` sin evento `voiceschanged` | pendiente |

## Limitaciones de esta fase

- No se implementó tool calling ni un agente autónomo; solo el catálogo preparatorio.
- La defensa contra prompt injection es de profundidad (separación de mensajes, reglas, límites y autorización en código), no una garantía del modelo.
- El diagnóstico no comprueba servicios externos en red: muestra `NO_VERIFICADO` en lugar de afirmar disponibilidad.
- El service worker avisa de actualizaciones pero no recarga automáticamente; el cambio se aplica al reiniciar.
- No se ejecutó la prueba de actualización PWA forzando un cambio de versión (procedimiento en `VALIDACION_NAVEGADOR.md`).

## Criterio para declarar "listo para feria"

Solo cuando: (a) las pruebas en navegador real con permisos y proveedores estén ejecutadas por el usuario, (b) `npm run check` y `npm test` sigan en verde tras el último cambio, (c) la documentación de permisos coincida con el comportamiento observado, y (d) la configuración de seguridad (`SELAH_DEV=0`, sin Telegram, sin túnel público) esté verificada en el equipo de la demo.
