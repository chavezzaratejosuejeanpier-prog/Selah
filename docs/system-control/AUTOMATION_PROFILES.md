# AUTOMATION PROFILES

Cuatro perfiles declarativos que solo referencian herramientas registradas:

| Perfil | Pasos |
|---|---|
| `programacion` | `get_system_information`, `list_available_apps`, `open_application(vscode)`, `get_system_status` |
| `estudio` | `get_user_goals`, `get_study_progress`, `list_available_apps` |
| `feria` | `get_system_status`, `get_provider_status`, `get_security_alerts` |
| `concentracion` | `list_tasks`, `get_memory_status`, `get_cpu_status` |

`validarPerfil(id, registro)` comprueba que cada herramienta exista. `aPasos(id)` produce pasos `step-N` para el planificador.

`run_automation_profile` **prepara** los pasos y devuelve `requiereEjecucion: true`; no ejecuta nada por sí mismo. Cada herramienta conserva su riesgo y aprobación. No se almacenan comandos arbitrarios.
