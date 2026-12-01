# INTEGRACIÓN CON INTELLIGENCE CORE

El registro pasó de 44 a **51 herramientas**. Nuevas: `describe_visual_scene`, `identify_visible_objects`, `extract_visible_text`, `analyze_visual_document`, `analyze_visible_code`, `analyze_visible_chart` y `get_visual_session_status`. Las dos herramientas anteriores (`analyze_authorized_image`, `analyze_authorized_screen`) se conservan; la de pantalla sigue no disponible para captura automática.

Cada herramienta declara identificador, esquema, riesgo `EXTERNAL` (o lectura local), permisos, dependencia Gemini, timeout de 60 s, cancelación y verificación de texto + proveedor. Todas exigen una imagen entregada por el usuario.

El modelo no puede activar la cámara ni capturar la pantalla: solo analiza una imagen ya autorizada. Los resultados se verifican en el motor antes de devolverse; el texto del modelo nunca se considera evidencia de ejecución de otras acciones.

Tareas compuestas: el planificador puede combinar `analyze_visual_document` con `generate_word` o `create_note`, respetando aprobaciones y la verificación de persistencia del Memory Engine.
