# ARQUITECTURA — SELAH System Control (Fase 6.0)

Estado: **implementado**. Telemetría real ejecutada localmente; acciones de modificación restringidas. Versión estable `3.1.0`.

```
lib/system/
  platform.mjs        → node:os, sin identificadores de hardware
  hardware.mjs        → CPU por dos muestras, RAM, almacenamiento, GPU/batería inyectables
  windows-adapter.mjs → lista cerrada: gpu, bateria, procesos (execFile, timeout, maxBuffer)
  processes.mjs       → listado/top, procesos críticos protegidos, finalizar deshabilitado
  applications.mjs    → catálogo existente + aplicaciones registradas por admin
  files.mjs           → carpetas autorizadas por usuario, path traversal/enlaces bloqueados
  profiles.mjs        → perfiles que solo referencian herramientas registradas
  validator.mjs       → IDs, volumen, PID, rutas y comandos arbitrarios
  diagnostics.mjs     → consultas, duraciones y errores sanitizados
  engine.mjs          → composición y acceso para el registro de herramientas
        ↓
server.mjs → /api/system/* de consulta; modificaciones solo vía Intelligence Core
public/js/views/control.js → resumen real de CPU/RAM/disco + perfiles
public/js/views/administracion.js → diagnóstico del sistema
public/js/voice/commands.js → comandos de sistema (reenvían al chat, nunca ejecutan directo)
```

## Principios

- El adaptador de Windows tiene una lista **cerrada** de operaciones con comandos y argumentos fijos; no existe `execute_shell`.
- El modelo no puede modificar scripts, permisos ni rutas.
- Las consultas son de solo lectura, con timeout y límite de salida.
- La verificación distingue solicitud aceptada, operación iniciada, ejecutada y verificada.
- Los perfiles no omiten aprobaciones; preparan pasos, no los ejecutan automáticamente.
