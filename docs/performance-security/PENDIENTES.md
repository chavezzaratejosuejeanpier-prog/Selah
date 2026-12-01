# Pendientes y punto de continuación

## Punto exacto de continuación (tras Fase 12.1)

Los 10 bloques de la Fase 12.1 tienen código y pruebas (159/159). **La Fase 12 no está completa.** Siguiente paso
(Fase 12.2), en este orden:

1. **Prompt injection** desde noticias, documentos y resultados de herramientas: `lib/intelligence/context.mjs`
   (`construirContexto`) y `formatearMemoria`. Ya marcan los datos como "no confiables"; falta probarlo con casos adversarios.
2. **Cancelación herramienta por herramienta**: el executor propaga la señal, pero no se comprobó que cada una de las
   150 la respete (los `fetch` de `lib/providers.mjs` usan su propio `AbortSignal.timeout`, no la señal del plan).
3. **A3** (restaurar sin `created_at` → 500) y **duplicación del supervisor** (sección E de la Fase 12.0).
4. Bloques F–H de la Fase 12.0 (esfera/Canvas, accesibilidad, pruebas en navegador): siguen sin empezar, por instrucción.

## Fase 12.1 por bloque

| Bloque | Estado | Queda abierto |
|---|---|---|
| A Git local | Hecho | — |
| B Autenticación | Hecho | Tope de cuentas admin no limitado (un admin puede crear otros admin: decisión de producto). `/api/dev/login` (solo `SELAH_DEV=1`) sigue creando el admin inicial con `SELAH_DEV_PIN`, que puede tener 4 dígitos |
| C Migraciones | Hecho | No se probó contra una copia de la base real (requiere autorización y `VACUUM INTO`) |
| D Eliminación | Hecho | Limitaciones inherentes documentadas en MIGRACIONES_Y_BACKUP.md |
| E SSRF | Hecho | `lib/automation.mjs` y `lib/telegram-bot.mjs` usan `fetch` directo con redirección por defecto (destinos fijos de Google/Telegram); cuerpos *chunked* sin `Content-Length` no se cortan |
| F Archivos | Hecho | `renombrar` no es atómico frente a un destino creado entre la comprobación y el `rename` (Windows lo sobrescribe) |
| G CSV/XLSX | Hecho | En XLSX la comilla de protección se ve literalmente (las celdas ya son texto) |
| H Privacy Router | Hecho | Las herramientas de visión vía planes no comprueban SOLO_LOCAL por sí mismas (hoy inalcanzable: el plan local no las propone y en SOLO_LOCAL no se consulta a Gemini) |
| I XSS | Hecho para lo de alto riesgo | Escáner heurístico: una plantilla construida fuera de la asignación `innerHTML` (variable intermedia) se clasifica por la expresión, no por su contenido |
| J Catálogo | Hecho | 21 herramientas WRITE sin aprobación (documentos en memoria y registros propios): política aceptada, no un fallo |

## Validaciones externas (requieren al usuario; no ejecutadas)

Gemini real, Function Calling, micrófono, altavoces, cámara, captura de pantalla, apertura de DOCX/XLSX/PPTX en Office,
interfaz de Administración (formulario de alta y botón PIN) en un navegador real.

## Pendientes heredados (siguen abiertos)

Rediseño de vistas secundarias, HUD ampliado, skeletons, auditoría formal de accesibilidad, rendimiento gráfico medido,
SSE prolongado, consumo real de recursos en el navegador.
