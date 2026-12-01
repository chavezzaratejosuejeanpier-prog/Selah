# Pruebas

`npm run check`: OK. `npm test`: **159/159** (Fase 12.0 terminó en 133; la 12.1 añade 26). Todas las pruebas nuevas usan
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

## No ejecutado

Pruebas autenticadas en navegador (incluida la nueva interfaz de alta de cuentas y PIN en Administración), SSE prolongado,
apertura real de DOCX/XLSX/PPTX en Office, simulación de caída con el supervisor.
