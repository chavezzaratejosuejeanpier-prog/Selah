# ESCENARIOS DE FERIA — System Control

| Escenario | Estado | Evidencia |
|---|---|---|
| A · monitorización | **Verificado con datos reales** | CPU 4,62 %, RAM 78,57 %, disco 55,61 % en `docs/validacion-real/` |
| B · aplicación | **Verificado** | Calculadora PID 17884, proceso comprobado, cerrado por la prueba |
| C · perfil | Implementado | 4 perfiles validados contra el registro; preparación sin ejecución automática |
| D · procesos | Implementado para admin | `top` con datos minimizados; sin finalización |
| E · archivos | **Verificado** | Búsqueda, copia y renombrado en carpeta temporal |
| F · informe | Implementado | `generate_system_report` crea DOCX con telemetría real |
| G · seguridad | Implementado | Recuerdos/imágenes no conceden permisos; sin shell |
| H · fallo | **Verificado** | GPU sin `nvidia-smi` → `NO_DISPONIBLE` en pruebas |
| I · cancelación | Heredado del Intelligence Core | Pasos pendientes cancelados; efectos informados |
| J · demostración integrada | Pendiente de ejecución con Gemini | Sin llamadas reales autorizadas por cuota no verificable |

La UI mostró CPU 23,17 %, RAM 80,26 % y disco 55,66 % en Chromium durante la validación del panel.
