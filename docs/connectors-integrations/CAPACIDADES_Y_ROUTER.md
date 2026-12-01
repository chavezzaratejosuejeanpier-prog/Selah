# CAPACIDADES Y ROUTER

`capabilities.mjs` declara capacidades por proveedor: TEXT_GENERATION, STRUCTURED_OUTPUT, FUNCTION_CALLING, VISION, EMBEDDINGS, STREAMING, SPEECH_TO_TEXT, TEXT_TO_SPEECH y LOCAL_EXECUTION. Cada par proveedor/capacidad tiene estado `SOPORTADO`, `NO_SOPORTADO`, `DESCONOCIDO`, `IMPLEMENTADO_SIN_VALIDAR` o `VERIFICADO`. Gemini tiene Function Calling y Vision como `IMPLEMENTADO_SIN_VALIDAR`: existen adaptadores y pruebas con mocks, pero **no hay evidencia real**.

`provider-router.mjs` elige según disponibilidad, capacidades requeridas, preferencia, privacidad, conectividad, cuota y modo. Modos: AUTOMATICO, SOLO_LOCAL, PROVEEDOR_PREFERIDO y SIN_IA_EXTERNA. Los datos PRIVADA/SENSIBLE/SECRETA nunca se envían automáticamente: se elige el núcleo local de reglas. El router no cambia a proveedores de pago sin autorización y no repite efectos secundarios al cambiar de proveedor.
