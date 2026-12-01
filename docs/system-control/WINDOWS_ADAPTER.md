# WINDOWS ADAPTER

`lib/system/windows-adapter.mjs` define `OPERACIONES` con tres entradas fijas:

| Operación | Comando | Argumentos |
|---|---|---|
| `gpu` | `nvidia-smi` | consulta CSV de nombre, memoria, utilización y temperatura |
| `bateria` | `powershell.exe` | `Get-CimInstance Win32_Battery` → JSON |
| `procesos` | `powershell.exe` | `Get-Process` → JSON minimizado (nombre, PID, WorkingSet64) |

No se aceptan cadenas del usuario ni del modelo para construir comandos. `ejecutar()` verifica que la clave esté en la lista cerrada; si no, devuelve `NO_DISPONIBLE`.

Cada ejecución usa `execFile` con `timeout` (8 s), `maxBuffer` (256 KB), `windowsHide: true` y captura controlada de error. Si `nvidia-smi` no existe, se reporta `NO_DISPONIBLE` con el código de error, sin inventar GPU.

Antes de usar cualquier operación nueva, hay que verificar su compatibilidad con la versión real de Windows; no se asume que todas las ediciones tienen las mismas capacidades. No se instalan servicios ni se modifica el registro.
