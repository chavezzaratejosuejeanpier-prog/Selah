# Pruebas

`npm run check`: OK. `npm test`: **193/193** (Fase 12.0 terminó en 133; la 12.1 añade 26; la 12.2, 34). Todas las pruebas nuevas usan
bases, carpetas y servidores temporales (puerto aleatorio en 127.0.0.1, sin `.env`, sin red externa). La base real no se tocó
(`selah.db` 2026-11-30 19:18, WAL 23:32, sin cambios durante la sesión).

## Fase 12.1 — nuevas

| Archivo | Pruebas | Cubre |
|---|---|---|
| `tests/auth.test.mjs` | 3 | Alta inicial con PIN de 6+; registro cerrado; nombre desconocido; PIN ausente/incorrecto; toma de cuenta sin PIN; alta y recuperación por admin con revocación de sesiones; no admin → 403; cambio de PIN corto; aislamiento; logout; expiración; 6 fallos → 429 incluso con PIN correcto; `SELAH_DEV=0` (404) y `=1` (exige PIN); invitado (sin escritura, exportación, admin, planes, memoria ajena ni datos del equipo) |
| `tests/migraciones.test.mjs` | 5 | Base vacía, antigua, parcial, bloqueada (fallo y reintento), reejecución, conservación por usuario, `integrity_check` |
| `tests/fase12.test.mjs` | +1 | Eliminar purga todas las columnas de texto; tombstone solo hash; ARCHIVED conserva; DELETED terminal; respaldo previo no reintroduce |
| `tests/ssrf.test.mjs` | 1 | Redirección mismo origen sí; otro origen bloqueado *antes* de llegar al destino; bucle; respuesta > 5 MB; timeout |
| `tests/system-control.test.mjs` | +1 | Junction intermedia (la prueba **falla con el código anterior**), UNC, `\\.\`, `\\?\`, absoluta, `D:rel`, NUL, CON.txt, `:flujo`, punto/espacio final, `.env.local`, NUL byte; sin sobrescritura |
| `tests/http.test.mjs` | +2 | CSV exportado neutraliza `=HYPERLINK`/`@`; `tipo` manipulado no entra en el nombre; preferencias tipadas |
| `tests/smart-productivity.test.mjs` | +1 | `protegerCelda` (= + - @ espacio tab CR LF), números intactos, comillas/comas/saltos; XLSX sin `<f>`, `inlineStr`, sin caracteres de control ni macros |
| `tests/privacidad.test.mjs` | 4 | `fetch` simulado que registra: SOLO_LOCAL → 0 envíos; sin él, lo normal sí viaja y lo sensible no; clave nunca en el cuerpo; `use_in_chat=0`/DESACTIVADA; orquestador sin Gemini en SOLO_LOCAL/SIN_IA_EXTERNA (con control positivo); políticas del router |
| `tests/xss.test.mjs` | 3 | `esc` en contexto de texto y atributo; `urlExterna` rechaza `javascript:`, `data:`, `vbscript:`, `file:`; sumideros usan el filtro |
| `tests/catalogo.test.mjs` | 5 | Contrato de las 150 herramientas y solicitudes manipuladas |

## Fase 12.1 — pruebas existentes modificadas

`http.test.mjs`, `intelligence-http.test.mjs`, `roles.test.mjs` y `medir-rendimiento.mjs`: PIN del admin de prueba de 4 a
6 dígitos. En `roles.test.mjs` el segundo usuario ya no se autorregistra al entrar: lo crea el admin con
`POST /api/admin/users` (el comportamiento anterior era justamente el defecto A1). No se quitó ninguna aserción.

## Fase 12.0 — `tests/fase12.test.mjs` (base temporal, sin red)

| Prueba | Cobertura | ¿Fallaba antes? |
|---|---|---|
| Recuerdo eliminado no vuelve con respaldo anterior al borrado; ARCHIVED se conserva | Restauración + tombstones | Sí |
| Filas DELETED del respaldo se omiten aunque no haya tombstones | Pérdida del registro de eliminaciones | Sí |
| Restaurar usuario 1 no toca al usuario 2 | Aislamiento | No |
| Bordes del modo silencio con `ahoraMs` inyectable | Horas y cambio de día | No |
| Programador: ticks solapados → 1 aviso | Duplicados | Sí |

## Fase 12.2 — nuevas (cada una comprobada fallando con el código anterior, salvo la matriz)

| Archivo | Pruebas | Cubre |
|---|---|---|
| `tests/inyeccion.test.mjs` | 11 | Los 18 casos adversarios con proveedor simulado que devuelve llamadas maliciosas **válidas**: rol y permisos, credenciales, SOLO_LOCAL, recuerdos privados, otras cuentas, shell/apps, archivos fuera de raíz, envío externo, omitir/reutilizar/alterar aprobaciones, cambio de proveedor, objetivo ampliado, imágenes, resultados falsos; revalidación tras sustituir; dependencias; paralelismo |
| `tests/cancelacion.test.mjs` | 7 | Socket cerrado por la señal (< 1,5 s); TIMEOUT por herramienta con 1 reintento solo de lectura; proceso hijo muerto por señal/timeout/maxBuffer (< 5 s); escritura interrumpida → UNKNOWN_OUTCOME con `posiblesEfectos`; la app abierta sigue abierta; tiempo global, sesión revocada, señal ya abortada; cancelar en espera de aprobación; 0 listeners tras 25 planes; matriz de 150 = documento |
| `tests/supervisor.test.mjs` | 4 | Bloqueo (duplicado, obsoleto tras SIGKILL, canal ajeno); reinicio con backoff y watchdog; apagado por IPC; puerto ocupado sin matar al otro; sin huérfanos |
| `tests/sse.test.mjs` | 6 | Ver SSE_RELIABILITY.md; teselas 403 en SOLO_LOCAL |
| `tests/peticiones.test.mjs` | 3 | Deduplicación de GET con copias independientes; 429 → un reintento de lectura, ninguno de escritura; 245 peticiones → 429 con `Retry-After` |
| `tests/http.test.mjs`, `fase12.test.mjs` | +1, +1 | Respaldos inválidos → 400/422 sin cambios; filas DELETED no bloquean la validación |
| `tests/vision-engine.test.mjs` | +1 | Stream tardío de cámara/pantalla detenido |

`tests/auth.test.mjs`: la aserción de cuenta sin PIN pasa de esperar `PIN_NO_CONFIGURADO` a exigir respuesta **idéntica**
a la de un nombre desconocido (más estricta). Ninguna aserción se quitó.

Script prolongado: `node tests/sse-prolongada.mjs <min>` (ejecutado 15,14 min). Matriz: `node tests/matriz-cancelacion.mjs`.

## Fase 12.2 — navegador (Playwright, servidor y base temporales, cuentas sintéticas)

| Comprobado | Resultado |
|---|---|
| Alta administrativa | Cuenta creada con rol `usuario` y `tiene_pin` |
| Diálogo de PIN | Campos `password`, foco inicial, etiqueta, `role="alert"`; "12" → error de longitud; distintos → "Los PIN no coinciden" y foco en la repetición; Cancelar → 0 peticiones; Enter válido → 1 `PUT` 200 y el PIN entra; campos vacíos al cerrar; PIN ausente de almacenamiento y consola. Enter no enviaba con dos campos: corregido (1e0ac53) |
| Revocación | Reset de PIN por admin → conexión SSE cortada al momento y app del usuario oculta |
| SSE y navegación rápida | 36 cambios de vista: 2 conexiones antes y después; 72 peticiones API |
| Peticiones | Login → panel: 79 peticiones (41 API, 53 estáticas en la carga del login); recarga 71 |
| 429 | Reproducido en uso real (G2): módulos de vistas con 429 durante navegación rápida con dos pestañas |
| Limpieza | Navegador cerrado; servidor temporal detenido; carpetas temporales borradas |
| **No completado** | Tarjeta de plan por el chat (el navegador dejó de responder al enviar desde el Núcleo; causa no determinada), invitado y logout por la interfaz. Cubiertos solo por pruebas HTTP |

## No ejecutado

Pruebas visuales de las 54 rutas (12.3/12.4), apertura real de DOCX/XLSX/PPTX en Office, dispositivos reales (micrófono, cámara).

## Fase 12.3 — nuevas (200/200; cada una comprobada fallando con el código anterior salvo donde se indica)

| Archivo | Qué cubre |
|---|---|
| `peticiones.test.mjs` (2) | Separación del limitador: recargas no agotan la API, la API sigue limitada, rutas manipuladas no evaden, desconocidas protegidas, Retry-After, ETag/304, límite estático propio |
| `frontend.test.mjs` (DOM simulado, 4) | Esfera: `setEstado` desde un observador no entra en bucle; movimiento reducido sin ReferenceError. PWA: precarga completa y sin `/api/` (pasa también antes; protege el futuro). Pruebas sin credenciales reales |
| `sse.test.mjs` (1) | Historial se conserva al conversar, cancelar un plan, reconectar SSE, cerrar sesión y con borrado de otra cuenta; borrado auditado con origen |
| `estabilizacion.test.mjs` (aserción nueva) | Todo id de capacidades UI existe |

`npm test` corre ahora con `node --import ./tests/sin-claves.mjs --test …`.

## Fase 12.3 — navegador (Playwright, servidor y base temporales, cuentas sintéticas)

| Caso | Resultado |
|---|---|
| Chat (bloqueo) | Antes: la vista Núcleo congelaba el renderer (~108 % CPU) al primer cambio de estado. Después: «hola» 969 ms, aprobación 69 ms, 0 long tasks, 0 errores |
| Historial | Enviar, navegar y recargar: ids conservados, 0 DELETE. La pregunta «¿Confirmas?» ya no desaparece al cambiar de vista |
| C1 tarjeta de plan | Creación (AWAITING_APPROVAL, 50 %), Autorizar, reenvío → COMPLETED 100 % y tarea creada; Cancelar → tarea no creada y tarjeta CANCELLED en todas las copias; eventos SSE en orden; 1 → 1 conexiones |
| C2 invitado | Sin datos ni botones de administración, toda escritura 403, ningún Autorizar, chat deshabilitado en las tres formas, aviso de modo invitado |
| C3 logout | SSE 1 → 0, bienvenida, sin historial en memoria ni chat en el DOM, cookie anterior 401, Atrás y ruta privada → bienvenida |
| Modales | Editar recuerdo y cerrar sesión: nombre accesible, foco dentro, Tab atrapado, Escape, foco restaurado, validación, cancelar sin peticiones, guardar = 1 PATCH, 0 diálogos nativos; 360 px y 1280 px, temas noche y amanecer |
| Feria | Visible 146 rAF/s (pantalla de 144 Hz); oculta 0; 5 ciclos ocultar/mostrar reanudan; al salir 0; 6 montajes → 1 ciclo; movimiento reducido 0 rAF/s con cuadro quieto |
| Esfera | 9 estados ≈145 cuadros/s, 0,53 ms medio por cuadro (máx. 3,6 ms), 190×190 a DPR 1; tras 10 montajes igual (sin ciclos duplicados); 0 en vistas sin esfera y con movimiento reducido; heap JS 8 MB |
| Offline | Peticiones externas bloqueadas: 0 intentos, 14 rutas con contenido, 0 errores. SW: 58 entradas, 0 de `/api/` |
| Responsive | 7 tamaños × 5 vistas sin scroll horizontal global |

Nota de método: cuando la ventana del navegador queda tapada, Chrome limita rAF a ~1–2/s; se usó `bringToFront` antes de medir.
