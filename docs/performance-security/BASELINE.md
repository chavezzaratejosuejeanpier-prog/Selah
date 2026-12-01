# Baseline

## Estado inicial (antes de esta sesión)

- `npm run check`: OK. `npm test`: **128/128**.
- Una sesión anterior (30-11, 23:49) ya había copiado 10 archivos a `.backup-fase12/` y modificado
  **solo `server.mjs`** sin documentarlo: cookie `Secure` tras HTTPS, CSP sin Google Fonts + `object-src`/`frame-src 'none'`,
  bloqueo de `..`/`\0` en estáticos, `decodeURIComponent` tolerante en cookies y rutas, 415 para cuerpos no JSON,
  handlers globales `unhandledRejection`/`uncaughtException`. La suite pasaba 128/128 con esos cambios.
  La baseline mide **ese** estado (los cambios previos no afectan rendimiento).
- `.env` real: `HOST=127.0.0.1`, `SELAH_DEV=0` (valores no secretos; las claves no se leyeron ni copiaron).

## Condiciones

`tests/medir-rendimiento.mjs`: copia `server.mjs + lib + public` a un temporal, arranca con `PORT` aleatorio,
`HOST=127.0.0.1`, `SELAH_DEV=0`, sin `.env` (sin proveedores). Siembra 20 ánimos + 20 recuerdos sintéticos.
Mide cada endpoint 10 veces con `http.get` sin keep-alive. Espera 61 s (reinicio de la ventana del limitador
general de 240/min, que **no** se desactiva) y lanza carga: 5 sesiones × 40 solicitudes concurrentes.
Memoria y retardo del event loop se leen dentro del proceso por IPC (preload `--import`, sin tocar `server.mjs`).

Equipo: Windows 11 (10.0.26200), 16 CPU lógicas, 15,6 GB RAM (≈5 GB libres), Node v24.19.0.

## Resultados (`baseline.json`)

| Métrica | Valor |
|---|---|
| Inicio del servidor (spawn → primer `/api/health` OK) | 274–303 ms (3 corridas) |
| RSS del proceso SELAH en reposo | 65,1 MB (no es la memoria del equipo) |
| heapUsed / heapTotal / external | 12,2 / 18,8 / 4,1 MB |
| Endpoints locales, p50 | 1,4–1,9 ms (14 endpoints, todos 200) |
| Carga 5×40 | 0 errores, 0 × 429, p50 6,8 ms, p95 8,0 ms, max 9,0 ms |
| RSS tras carga | 64,9 MB |
| Procesos hijos vivos tras las consultas | 0 |
| CSS / JS en `public/` | 125,3 KB / 578,0 KB (sin minificar) |

## Advertencias de medición

- **`fetch` (undici) en Windows añade ~15,5 ms por solicitud secuencial**: un servidor HTTP mínimo de control
  dio 15,5 ms con `fetch` y 0,7 ms con `http.get`. Una primera corrida con `fetch` se descartó por eso.
- **Retardo del event loop p50 ≈ 15,6 ms es artefacto** de la granularidad del temporizador de Windows
  (`monitorEventLoopDelay`). Solo el máximo (21–39 ms) aporta algo y no se usa para conclusiones.
- No medido en esta fase: nodos DOM, tiempo de navegación, actividad del Canvas, long tasks, tiempo de consultas SQLite
  individuales, generación de documentos, SSE prolongado (requieren navegador o pruebas que no se ejecutaron).
