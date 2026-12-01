# TOOL REGISTRY — System Control

El registro pasó de 51 a **68 herramientas**. Nuevas (17):

`get_system_information`, `get_cpu_status`, `get_memory_status`, `get_gpu_status`, `get_storage_status`, `get_battery_status`, `get_network_status`, `list_running_processes`, `get_top_processes`, `list_automation_profiles`, `run_automation_profile`, `list_authorized_directory`, `search_authorized_files`, `create_authorized_folder`, `copy_authorized_file`, `rename_authorized_file`, `generate_system_report`.

No se registraron herramientas no verificables: `execute_shell`, control de ventanas, volumen del sistema, energía, cierre de aplicaciones y cierre de procesos quedan fuera del catálogo ejecutable.

Cada herramienta declara esquema, roles, riesgo, aprobación, timeout, dependencia, efectos y verificación. Las consultas son `READ_ONLY`; las escrituras de archivos son `WRITE` con aprobación, y `run_automation_profile` es `WRITE` pero solo prepara pasos.

## Verificación

- Verificadas con mocks: todas las de telemetría y archivos.
- Verificadas con datos reales: información, CPU, RAM, almacenamiento, GPU, batería, listado de apps, búsqueda/copia/renombrado en carpeta temporal, generación de documentos.
- No disponibles: ventanas, audio de Windows, energía, finalización de procesos.
