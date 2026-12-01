# WINDOW MANAGER

No implementado. Las APIs nativas disponibles sin dependencias adicionales no permiten listar, enfocar, minimizar o distribuir ventanas de forma confiable en Windows.

Estado real: `NO_DISPONIBLE` en `/api/system/diagnostics` y en la herramienta de diagnóstico.

No se instalaron librerías ni agentes externos. No se simulan pulsaciones de teclado ni se manipulan diálogos de autenticación o gestores de contraseñas.

Cualquier implementación futura debe identificar la ventana de forma inequívoca y excluir ventanas sensibles (UAC, login, password managers).
