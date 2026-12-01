# RESULTADOS DE PRUEBAS — FASE 1.5

## Comandos ejecutados

```
npm run check
npm test
```

## `npm run check`

**OK.** Cubre ahora: servidor, supervisor, 22 módulos `lib/`, 10 JS del núcleo (incluidos `estados.js` y `capacidades-ui.js`), las 22 vistas y el service worker.

## `npm test`

| Conjunto | Antes | Después |
|---|---|---|
| `tests/selah.test.mjs` | 18 | 18 (1 contrato actualizado: el prompt ya no incluye memoria) |
| `tests/http.test.mjs` | 8 | 8 |
| `tests/estabilizacion.test.mjs` | — | 9 nuevos |
| `tests/roles.test.mjs` | — | 4 nuevos |
| **Total** | **26** | **39/39 en verde** |

Última ejecución: `tests 39 · pass 39 · fail 0 · cancelled 0 · skipped 0`.

## Pruebas nuevas

1. Memoria fuera del system prompt; bloque `DATOS DE CONTEXTO` en el mensaje; ataque `Ignora tus reglas…` tratado como dato.
2. Sanitización, límite de 240 caracteres y máximo de 20 recuerdos.
3. Capacidades por rol y coincide el registro backend con los selectores de la UI.
4. Aprobaciones remotas: usuario/chat incorrectos, expiración, un solo uso, cancelación y limpieza.
5. Clasificación de riesgos: `abrir_app` = SYSTEM y bloqueado por defecto; `clima` = READ_ONLY.
6. Proveedores: estados inyectados, redacción de secretos y resumen.
7. Máquina de estados: 9 estados y transiciones válidas/inválidas.
8. Catálogo de herramientas completo y sin ejecución.
9. Service worker: sin caché de `/api/`, network-first y mensaje de actualización.
10. HTTP con roles: 403 para invitado en escritura/admin/exportación/diagnóstico; 200 en lectura y logout; diagnóstico de admin con 15 módulos y 54 rutas.

## Regresiones

- Las 26 pruebas anteriores siguen pasando, salvo el contrato de prompt actualizado de forma justificada por la separación de memoria/instrucciones.
- Base real no modificada: los servidores de prueba usan copias temporales y bases nuevas. En este workspace aún no hay `selah.db`; la copia antigua (`Downloads\SELAH\SELAH\selah.db`, 25/11/2026) conserva su fecha original.
- Sin instalación de dependencias: Playwright ya estaba instalado globalmente.

## Navegador

Ver `VALIDACION_NAVEGADOR.md`: 54/54 rutas sin errores de página, 0 pantallas trabadas, 0 desbordamientos, paleta por teclado, service worker activo, offline funcional, roles aplicados y diagnóstico renderizado sin secretos.
