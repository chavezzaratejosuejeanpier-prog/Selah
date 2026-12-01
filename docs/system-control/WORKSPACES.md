# WORKSPACES

El registro de workspaces existe como interfaz en `systemEngine.workspaces()` y devuelve una lista vacía verificable (`{ ok:true, workspaces:[] }`).

No se registró ningún workspace real porque hacerlo implicaría guardar una ruta personal y autorizar operaciones sobre ella. El flujo previsto es: el usuario selecciona y confirma una carpeta, se registra como raíz autorizada en el File Manager y las acciones se limitan a abrir la aplicación configurada y consultar archivos públicos seleccionados.

No se ejecutan scripts de proyectos, Git, npm ni instalaciones. No se modifica código del usuario en esta fase.
