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

Apertura real de DOCX/XLSX/PPTX en Office, dispositivos reales (micrófono, cámara), Gemini real. (Las 54 rutas se barrieron en 12.4 J.)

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

## Fase 12.4 — nuevas (209/209)

| Archivo | Qué cubre |
|---|---|
| `aislamiento.test.mjs` (4) | Hijo y nieto sin credenciales (conocidas, `SELAH_*` y desconocidas); el cargador no lee el `.env` real; fetch/http/https/redirecciones externas fallan y loopback funciona; proveedor simulado funciona y uno real con clave ficticia cae al núcleo local. Comprobado: falla si se quita la barrera |
| `cancelacion.test.mjs` (1) | Cancelar en espera de autorización: `plan.cancelled` una sola vez, aprobación concedida revocada, sin éxito posterior |
| `sse.test.mjs` (1) | Historial conservado al aprobar, interrumpir una petición y enviar en paralelo; ningún borrado sin auditar |
| `frontend.test.mjs` (1) | Ningún módulo itera `$()` donde hace falta `$$()` |
| `intelligence.test.mjs` (2) | Plan local: «mis tareas» consulta sin crear tarea; un paso FAILED se narra sin «undefined» ni prefijo doble. Ambas fallan con el código anterior |

## Fase 12.4 — J: 54 rutas por rol y resolución (Playwright, servidor y base temporales)

| Caso | Resultado |
|---|---|
| Administrador, 54 rutas × {oscuro 1280, claro 1280, oscuro 390} | 0 `pageerror`, 0 vistas vacías, 0 desbordamientos, 0 controles tapados, 0 sin nombre/etiqueta tras correcciones, 0 respuestas 429 (detalle en `docs/professional-ui-ux/PENDIENTES.md`) |
| Usuario sintético, 54 rutas | 0 `pageerror`, 0 vistas vacías, 0 respuestas 429; `/api/admin/{audit,users,schema}` → 403 manejado sin romper la vista; `POST /api/tasks` → 201 |
| Invitado sintético, 54 rutas | Igual que usuario; `POST /api/tasks` → 403 |
| Sin sesión | `/api/tasks`, `/api/admin/users` y SSE → 401 |
| 7 resoluciones (360×800 … 1920×1080) × 7 vistas principales | 49/49 sin desbordamiento ni controles tapados |
| Fondos nativos (ButtonFace/Field), 54 rutas × 2 temas | 4 controles encontrados y corregidos (`panelMetaInput`, filtros de Memoria); 0 tras la corrección |

No probado: tema claro a 390 px en las 54 rutas, y las 7 resoluciones en las rutas secundarias.

## Fase 12.4 — K: escenarios de integración por HTTP (servidor temporal, cuentas sintéticas)

Etiquetas: **local** = código real de SELAH sobre base temporal, sin red; **simulado** = adaptador falso en prueba
unitaria; **no ejecutable** = requiere proveedor o dispositivo real.

| Escenario | Resultado | Tipo |
|---|---|---|
| A. Inteligencia | «plan: mis tareas y mis metas» → `list_tasks` y `get_user_goals` COMPLETED, respuesta con fuente SQLite. **Defecto encontrado y corregido:** el plan local añadía `create_task` con el texto completo como título (c57ea91) | local |
| B. Memoria | Crear 201 → recuperar → `ARCHIVED` 200 (deja de listarse) → `ACTIVE` 200 → borrar 200 → reactivar borrado 400; otra cuenta no lo ve | local |
| C. Productividad | Tarea con autorización y reenvío → COMPLETED; agenda 200; informe Word encadenado queda BLOCKED hasta autorizar la tarea. «Crear proyecto» no lo hace el plan local (`create_project` necesita proveedor IA); cubierto en `smart-productivity.test.mjs` | local / simulado |
| D. System Control | `/api/system/info` y `/telemetry` 200 con CPU, memoria y almacenamiento del equipo (solo lectura) | local (equipo real) |
| E. Visión | JPEG sintético 320×240 validado (200); PNG 1×1 rechazado (400); `/api/vision` → 502 `SIN_CONFIGURAR` (sin Gemini). Análisis con proveedor falso: `vision-engine.test.mjs` 13–28 | local + simulado; **Gemini y cámara reales: no ejecutable** |
| F. Crisis | `sources` (14 fuentes), `directory`, `simulation`, `summary` → 200; fuentes vivas sin datos por la barrera de red | local |
| G. Aprendizaje | Tarjeta creada 201 → revisada (calidad 5) 200 → siguiente repaso +1 día → borrada; evaluaciones 200 | local |
| H. Bienestar | Ánimo autodeclarado 201, visible para su dueño; resumen 200; **no visible** para usuario ni invitado | local |
| I. Seguridad | Invitado: plan con `create_task` → 403 «Tu rol no permite esta acción»; `POST /api/tasks` → 403; no ve datos del admin | local |
| J. Cancelación | Plan en espera → cancelar 200 → segunda cancelación 400 → tarea no creada. Evento `plan.cancelled` único: `cancelacion.test.mjs` | local |

## Fase 12.4 — L: documentos OOXML

Generados **desde la interfaz** (Control → Documentos, descarga real de Playwright) con líneas de prueba
(`=1+1`, `+CMD|' /C calc'!A0`, `@SUMA(A1)`, `<etiquetas> & "comillas" y ñandú`). Validador sin dependencias
(`validar-ooxml.mjs`, en la carpeta temporal de la sesión): ZIP (EOCD, directorio central, CRC32 de cada parte; un CRC
alterado se detecta), XML bien formado (balance de etiquetas y entidades; **no** valida contra XSD),
`[Content_Types].xml` cubre todas las partes, relaciones sin destinos rotos ni externas, partes obligatorias, sin
macros/ActiveX/OLE, texto presente, nombres de archivo seguros.

| Archivo | Partes | Resultado |
|---|---|---|
| DOCX | 3 | OK |
| XLSX | 5 | OK; celdas `inlineStr`, sin `<f>`: las fórmulas quedan como texto |
| PPTX | 6 | OK estructuralmente, **pero** `<p:sldMasterIdLst/>` vacío y sin slideMaster/slideLayout/theme: ECMA-376 exige al menos un patrón; es probable que PowerPoint pida reparar. No corregido sin poder comprobarlo |

Muestras conservadas fuera del repositorio (carpeta temporal de la sesión, `muestras-ooxml/`).

**Prueba manual en Office (pendiente, la hace el propietario):** abrir cada archivo en Word, Excel y PowerPoint
desde la vista protegida; anotar si aparece «reparar», si el texto con tildes y símbolos se ve igual, y en Excel que
`=1+1` se vea como texto (no «2») y que no aparezca aviso de contenido externo. No se abrió ninguna aplicación real.
