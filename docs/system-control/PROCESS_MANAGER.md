# PROCESS MANAGER

`listado()` y `top()` usan el adaptador de Windows (solo lectura) y devuelven nombre, PID y memoria de trabajo. No se leen argumentos de procesos (pueden contener secretos) ni memoria interna.

`esCritico()` protege System, svchost, lsass, csrss, winlogon, explorer y otros procesos del sistema.

`finalizar()` devuelve `NO_DISPONIBLE`: la terminación y el cierre forzado están deshabilitados en esta fase. No se cierran aplicaciones con documentos sin guardar.

Herramientas: `list_running_processes` y `get_top_processes`, roles `admin`, riesgo `READ_ONLY`, requieren adaptador disponible.

Escenario D de la feria: listar los procesos con mayor memoria sin finalizar ninguno.
