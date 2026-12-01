# Pruebas

`npm run check`: OK (incluye `tests/medir-rendimiento.mjs`). `npm test`: **133/133** (128 previas + 5 nuevas).

## Nuevas — `tests/fase12.test.mjs` (base temporal, sin red)

| Prueba | Cobertura nueva | ¿Fallaba antes del cambio? |
|---|---|---|
| Recuerdo eliminado no vuelve con respaldo anterior al borrado (cifrado → descifrado → restaurado); estado ARCHIVED se conserva | Restauración + tombstones | Sí |
| Filas DELETED del respaldo se omiten aunque no haya tombstones | Pérdida del registro de eliminaciones | Sí |
| Restaurar usuario 1 no toca recuerdos del usuario 2 | Aislamiento | No (ya correcto) |
| Silencio: 21:59:59 no, 22:00 sí, 23:59 sí, 00:00 sí, 06:59:59 sí, 07:00 no | Bordes horarios y cambio de día con `ahoraMs` inyectable | No (ya correcto) |
| Programador: dos ticks solapados → 1 aviso; reejecución mismo día → 0; día siguiente → 1 | Duplicados, reinicio, cambio de día | Sí |

## Pruebas existentes modificadas (`tests/http.test.mjs`)

- *respaldo cifrado: exportar, borrar y restaurar* afirmaba que un recuerdo **borrado por el usuario** volvía tras
  restaurar, es decir, el defecto S1. Ahora afirma: lo borrado no vuelve (`recuerdosOmitidos === 1`), lo no borrado
  sí se restaura, y un ánimo creado después del respaldo desaparece (prueba que la restauración se aplicó).
  Hay más aserciones que antes, no menos.
- *buscador universal* dependía del recuerdo "azul" restaurado por la prueba anterior; ahora busca el recuerdo no borrado ("turquesa").

## No ejecutado

Pruebas autenticadas en navegador (54 rutas × roles × temas × viewport), SSE prolongado de 15–30 min,
apertura real de DOCX/XLSX/PPTX en Office y simulación de caída con el supervisor.
