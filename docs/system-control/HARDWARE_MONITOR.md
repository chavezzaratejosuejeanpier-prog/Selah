# HARDWARE MONITOR

- **CPU:** `os.cpus()` se muestrea dos veces (400 ms por defecto). El porcentaje se calcula con `1 - Δidle/Δtotal`; una sola muestra acumulada nunca se presenta como uso instantáneo.
- **RAM:** `os.totalmem()` y `os.freemem()`; total, libre, usada y porcentaje.
- **Almacenamiento:** `fs.statfsSync` sobre una ruta autorizada; total, libre, usada y porcentaje.
- **GPU:** adaptador `nvidia-smi`, solo si existe y responde. Memoria utilización o temperatura no numéricas se marcan `NO_DISPONIBLE`.
- **Batería:** CIM `Win32_Battery` cuando está disponible; porcentaje y estado.
- **Temperaturas:** solo la que informe `nvidia-smi`. No se infieren temperaturas del uso de CPU/GPU.

Cada resultado declara `tipo: "MEDICION"`, `"ESTIMADO"` o `"NO_DISPONIBLE"` y su fuente.

Validación real en `docs/validacion-real/INFORME.md`: CPU 4,62 %, RAM 78,57 %, disco 55,61 %, GPU RTX 4050 a 38,03 °C, batería 35 %.
