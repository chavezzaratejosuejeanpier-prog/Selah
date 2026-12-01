# Pendientes y punto de continuación

## Punto exacto de continuación (tras Fase 12.4)

Los 14 bloques (A–N) de la 12.4 se ejecutaron en orden, con commits pequeños; suite **210/210**, `npm run check` OK.
Cierre técnico de la Fase 12: **no** es la validación completa para la feria y **SELAH 4.0 no se declara estable**.
Detalle: SEGURIDAD.md (A, B), SSE_RELIABILITY.md (D), RENDIMIENTO.md (E, F),
PRUEBAS.md (C, J, K, L), MIGRACIONES_Y_BACKUP.md (M), `docs/professional-ui-ux/PENDIENTES.md` (G, H, I) y `capturas/12-4/` (N).

Abiertos, en orden de prioridad para la feria:

1. **Servidor real (PID 25164) con código anterior.** Actualizar solo con autorización y siguiendo
   MIGRACIONES_Y_BACKUP.md: los datos reales están casi todos en `selah.db-wal` (4 KB el `.db`, 2,7 MB el WAL).
2. **PPTX:** desde Fase 13 lleva patrón, diseño y tema (validación estructural OK; los informes de productividad y crisis salían sin diapositivas). Falta abrir las
   muestras en Office (instrucciones en PRUEBAS.md, L) antes de afirmar compatibilidad.
3. **Validaciones físicas no ejecutadas:** Gemini real, cámara, micrófono, pantalla compartida, apertura en Office.
4. **heapUsed:** residuo de ~14 KB/min tras GC forzado (SSE_RELIABILITY.md). Cerrar con 60 min + instantáneas de heap.
5. **Historial:** las dos eliminaciones de 12.2 siguen sin reproducirse (cobertura en PRUEBAS.md, Fase 12.4 nuevas).
6. **Diseño:** contraste 3,3–4,46:1 en texto pequeño sobre paneles tintados del tema claro; revisión visual de
   jerarquía/espaciado de las 13 vistas secundarias (solo se cubrieron con barridos automáticos).
7. **Plan local:** «crear proyecto» y otras órdenes compuestas requieren proveedor IA; sin él, el núcleo local solo
   cubre las frases de `planLocal`.

**Acción del usuario (de 12.3, sigue vigente):** revisar y, si procede, rotar `OPENAI_API_KEY` del entorno de Windows.
En 12.4 se comprobó además que, durante la prueba negativa del aislamiento, salieron peticiones reales a
api.openai.com y googleapis con una clave ficticia o sin clave (nunca la real); se cerró con `exigirBarrera()`.

## Punto exacto de continuación (tras Fase 12.3)

Bloques de la 12.3 con código, pruebas y commit: G2, bloqueo del chat, historial, C1, C2, C3, D modales, E feria,
panel (indicadores), PWA, fuentes/offline (sin cambios necesarios), esfera (medida, sin cambios), CSS `.enlace`,
accesibilidad y responsive parciales. Suite 200/200. **La Fase 12 no está completa; SELAH 4.0 no se declara estable.**

**Acción del usuario recomendada:** la variable `OPENAI_API_KEY` del entorno de Windows llegó a servidores de prueba
anteriores a c5eaf4b (SEGURIDAD.md, T1). Revisar el uso de esa clave y rotarla si procede.

Fase 12.4, en este orden:

1. Refinamiento de vistas (P2 #14, no iniciado): Visión, Control, Productividad, Territorio, Crisis, Aprendizaje,
   Bienestar, Acompañamiento, Espiritual, Noticias, Conexiones, Seguridad, Administración. Solo se revisaron 5 vistas
   en responsive/accesibilidad (panel, núcleo, feria, sismos, administración) y 5 en nombres accesibles.
2. CSS secciones 17–18: solo se corrigió la colisión `.enlace`; no se revisaron sombras, backdrop-filter ni scrolls anidados.
3. Accesibilidad en el resto de vistas (nombres, foco, contraste medido). No se declara conformidad WCAG.
4. `plan.cancelled` por SSE al cancelar un plan en espera de aprobación.
5. Fase 12.2 pendiente: SSE prolongado de 60+ min (deriva de RSS).
6. Medición comparable de inicio de sesión/navegación con `tests/medir-rendimiento.mjs` tras G2 (no se repitió).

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
