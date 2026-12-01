# ROADMAP SELAH 4.0 (propuesta, no implementada)

Estado de la fase 1: auditoría + 14 correcciones pequeñas verificadas. **SELAH NO se declara listo para la feria**: faltan pruebas de navegador, de proveedores reales y de roles en UI.

## Puerta de salida antes de la feria (P0/P1)

1. **Prueba en navegador real (Chrome/Edge)** de los 15 módulos y las 54 rutas `modulo:tab`, con la base real intacta y capturas de evidencia. Responsable: usuario + asistente. Criterio: 0 errores de consola, 0 pantallas en "cargando" permanente.
2. **Verificar permisos** de micrófono, cámara, pantalla y notificaciones; decidir qué dice la documentación sobre Web Speech (R-03). Criterio: documento y comportamiento coinciden.
3. **Confirmar `SELAH_DEV=0`, Telegram sin tokens y `HOST=127.0.0.1`** durante la demo. Criterio: `/api/dev/login` devuelve 404 y `/api/health` muestra proveedor local o Gemini según corresponda.
4. **Prueba de backup/restore en copia** (ya cubierta por `npm test`) y comprobación de que la base real no se modificó durante la auditoría.
5. **Guion de 90 s con datos reales**: si una API no responde, la demo debe decir "sin dato", nunca improvisar cifras (ya corregido en `feria.js`).

## Correcciones propuestas que requieren autorización

| Prioridad | Propuesta | Alcance | Por qué pedir autorización |
|---|---|---|---|
| P1 | Ocultar/deshabilitar botones de escritura y exportación para `invitado` en 13 vistas; mostrar cartel "solo lectura". | 13 archivos de `views/` | Cambia la experiencia de 13 pantallas; el servidor ya es seguro. |
| P1 | delimitar la memoria como DATA en el prompt y añadir instrucción explícita anti-inyección. | `lib/memory.mjs`, `lib/providers.mjs`, nueva prueba | Afecta el comportamiento de la IA y requiere prueba con proveedor real. |
| P1 | Alinear `PERMISOS.md` con la realidad: historial y recuerdos viajan a la IA; Web Speech; captura de pantalla. | 1 documento | Cambia la redacción de un documento de cumplimiento. |
| P2 | Service worker network-first para JS/CSS o versión derivada del contenido, para evitar código viejo. | `public/sw.js` | Cambia la estrategia de caché. |
| P2 | Cargar `getVoices()` con el evento `voiceschanged` y respetar `leerRespuestas` en pausa, visión y noticias. | `voice.js` + 3 vistas | Cambia comportamiento de voz en varias vistas. |
| P2 | Limpiar `MediaStream` al terminar la compartición de pantalla y liberar el PiP al salir. | `vision.js`, `app.js` | Afecta ciclo de vida de recursos del navegador. |
| P3 | Iconos PNG 192/512 para iOS, `try/catch` en `leerCookies()`, quitar duplicado `ICONOS.ojo`, corregir carrera de la terminal. | 4 archivos | Bajo impacto, se puede hacer en cualquier momento. |

## Evolución 4.0 (después de la feria, no en esta fase)

1. **Agente con herramientas reales, con aprobación.** Hoy `detectarIntento()` es un conjunto de 7 regex y el modelo **no selecciona herramientas**: no hay function calling ni ejecución compuesta. Proponer un registro de herramientas con esquemas, ejecución paso a paso y aprobación por cada acción sensible, conservando el motor actual como fallback. Requiere diseño y pruebas nuevas.
2. **Aislamiento de contexto**: separar system prompt, datos del usuario y resultados de fuentes externas con delimitadores y validación, para reducir inyección de instrucciones.
3. **IA local opcional** para cuando no hay clave, sin sustituir el núcleo de reglas actual (degradación elegante).
4. **Programaciones persistentes y auditadas** con historial de ejecución y reintentos; hoy solo escriben en `notifications` y usan `last_run` diario.
5. **Sincronización opcional y cifrada** entre dispositivos, respetando que hoy cada dispositivo tiene su propia base.
6. **Cobertura de pruebas**: añadir pruebas unitarias para `scheduler`, `restore` completo, `automation` (OOXML ya cubierto), `vision` con mocks y un test de navegación con DOM simulado. Objetivo: >80 % de las ramas críticas.
7. **Telemetría de demo**: panel de "qué es real / estimado / simulado" ya existe (`fuentes.js`, `transparencia.js`); ampliarlo a la salida de IA para que cada respuesta indique proveedor y modelo (ya lo devuelve `/api/chat`).

## Limitaciones actuales de IA (documentadas, no corregidas)

- Sin tool calling: el modelo responde texto; las acciones las dispara un regex previo.
- Sin acciones compuestas: una intención por mensaje.
- Sin distinguish formal entre instrucciones y datos externos: la memoria se inyecta como texto en el system prompt.
- Recuperación ante fallos: sí (try proveedor siguiente → núcleo local), pero sin reintentos ni circuit breaker.
- Contexto: últimos 10 mensajes + hasta 20 recuerdos; no hay resumen de conversaciones largas.
- Telegram ejecuta sin aprobación; el chat local sí la pide.

## Criterio para declarar "listo para feria"

Solo cuando exista: (a) evidencia de la prueba en navegador del punto 1, (b) `npm run check` y `npm test` en verde tras el último cambio, (c) documentación de permisos coherente con el comportamiento, y (d) configuración de seguridad verificada en el equipo de la demo.

## Actualización Fase 1.5

Ya ejecutado: recorrido real de las 54 rutas en Chromium con 0 errores de página, roles aplicados en frontend/backend, memoria separada del system prompt, aprobaciones remotas con expiración y un solo uso, estados unificados de proveedores, máquina de estados, PWA network-first y diagnóstico admin. Catálogo de 12 herramientas preparado **sin** tool calling activo.

Sigue pendiente para la feria: permisos reales de cámara/micrófono, prueba con Gemini y ElevenLabs, decisión sobre Web Speech y verificación final de configuración (`SELAH_DEV=0`, sin Telegram, sin túnel público). Detalle en `docs/estabilizacion/PENDIENTES.md`.

Las limitaciones de IA listadas arriba siguen vigentes salvo: separación de memoria/datos (ya implementada) y aprobación remota (ya implementada).

## Actualización Fase 2.0

Se implementó el Intelligence Core con 38 herramientas ejecutables, planificación, ejecución con verificaciones, aprobaciones, eventos SSE y diagnóstico de proveedores. Gemini Function Calling quedó implementado pero **probado solo con `fetch` simulado**. La versión sigue siendo 3.1.0; ver `docs/intelligence-core/`.
