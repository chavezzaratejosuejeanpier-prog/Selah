# Pendientes y punto de continuación

## Punto exacto de continuación (Fase 12.3, interrumpida por límite de uso)

Hecho y con commit: G2 (a623498), bloqueo del chat (cf466e9), historial (15fe89e), C1 tarjetas de plan (a12e55d),
D modales + logout unificado (este commit). **La Fase 12.3 no está completa.**

Siguiente, en orden:
1. D: verificar el modal en tema claro: el valor real es `data-tema="amanecer"`; en la prueba se usó "claro", así que no se verificó.
   Con 360 px el modal cabe (18–332 px). Falta añadir pruebas automatizadas de los modales.
2. C3 logout por la interfaz: sesión invalidada, EventSource cerrado, volver atrás sin datos. Los 3 botones ya usan `cerrarSesion`.
3. C2 invitado por la interfaz (Invitado Sintetico).
4. E feria.js (document.hidden → return sin reprogramar); después los bloques P2 y PWA; documentación de 12.3 en SEGURIDAD, PRUEBAS y CAMBIOS.
Notas: cancelar un plan en AWAITING_APPROVAL no emite `plan.cancelled` por SSE (solo borra la aprobación pendiente).
El borrado inesperado del historial no se reprodujo; ahora cada borrado se audita con `origen`.


## Punto exacto de continuación (tras Fase 12.2)

Los 8 bloques de la Fase 12.2 (A–H) tienen código, pruebas y commit (193/193). **La Fase 12 no está completa.**

**Decisión pendiente del usuario (antes o al empezar la 12.3):** el límite general (240/min por IP) cuenta también los
archivos estáticos. Una carga con login son ~79 peticiones (53 estáticas) y una recarga ~71: tres recargas en un minuto,
o navegación rápida con dos pestañas, devuelven 429 a módulos JS y la vista queda en blanco (observado en Playwright,
G2 en SEGURIDAD.md). El cambio mínimo — aplicar el límite solo a `/api/*` — se preparó pero **no se aplicó**: estrecha el
alcance de un rate limit y la instrucción era no debilitarlos. Alternativas sin tocar el límite: empaquetar módulos o
precargar vistas con el service worker (trabajo de 12.3).

Fase 12.3, en este orden:

1. Decidir G2 (arriba).
2. Pruebas de navegador no completadas en la 12.2: tarjeta de plan por la interfaz del chat (Autorizar/Cancelar),
   invitado y logout por la interfaz. Están cubiertos por pruebas HTTP; en Playwright el navegador dejó de
   responder al enviar desde el chat del Núcleo (causa no determinada; ver PRUEBAS.md).
3. Quitar los `prompt()`/`confirm()` que quedan: edición de recuerdos en `public/js/views/memoria.js` y confirmaciones
   de Administración.
4. `public/js/views/feria.js`: la animación se detiene para siempre si la pestaña se oculta (`document.hidden` → `return`
   sin reprogramar).
5. Bloques F–H de la Fase 12.0 (esfera/Canvas, accesibilidad, pruebas visuales de las 54 rutas): sin empezar.
6. SSE prolongado de 60+ min para confirmar o descartar la deriva de RSS (SSE_RELIABILITY.md).

## Fase 12.2 por bloque

| Bloque | Estado | Queda abierto |
|---|---|---|
| A Inyección | Hecho, 18 casos | El modelo sigue pudiendo *proponer* acciones; la defensa es que el backend decide (aprobación, rol, esquema, raíces). Visión: las instrucciones en imágenes solo producen texto |
| B Cancelación | Hecho, matriz de 150 | `get_cpu_status` espera 500 ms sin señal; las escrituras SQLite no se interrumpen una vez iniciadas; `open_application` deja la app abierta (por diseño) |
| C Restauración | Hecho | Valida presencia, tipo y fechas por columna declarada; no reglas de negocio entre columnas |
| D Supervisor | Hecho | El proceso real PID 25164 no se tocó; ejecuta código anterior y no tiene el bloqueo de instancia hasta que el usuario lo reinicie |
| E SSE | Hecho, 15,14 min | Deriva de RSS +1,4 MB sin conclusión |
| F Recursos | Hecho | feria.js (arriba); no se midió memoria del navegador en sesiones largas |
| G Peticiones | Hecho parcialmente | G2 (arriba). Observación no reproducida: 2 `DELETE /api/chat/history` en una sesión con el navegador visible; ambas rutas exigen confirmación en un modal |
| H Seguridad | Hecho | SOLO_LOCAL: el mapa propio (`public/js/map.js`) sigue pidiendo teselas al proxy, que ahora responde 403; no se cambió la vista para explicarlo |

## Validaciones externas (requieren al usuario; no ejecutadas)

Gemini real, Function Calling, micrófono, altavoces, cámara, captura de pantalla, voces `localService` instaladas en
Windows, apertura de DOCX/XLSX/PPTX en Office, reinicio del servidor real con `iniciar-supervisado.cmd`.

## De la Fase 12.1 (siguen abiertos)

Tope de cuentas admin; `/api/dev/login` con `SELAH_DEV_PIN` de 4 dígitos (solo `SELAH_DEV=1`); migraciones no probadas
contra una copia de la base real; `renombrar` no atómico en Windows; comilla visible en XLSX; escáner XSS heurístico;
21 herramientas WRITE sin aprobación cuando las pide el usuario (las propuestas por el modelo sí la exigen desde 12.2 A).
