# GESTOS (propuesto, desactivado)

No se implementó reconocimiento de gestos. No se instalaron MediaPipe ni modelos.

Arquitectura propuesta para una fase posterior: un módulo opcional que procese landmarks locales y publique eventos `gesto:*` al Turn Manager. Usos no sensibles sugeridos: cambiar de panel, pausar una animación, desplazar contenido, avanzar una presentación.

Restricciones previstas: los gestos nunca aprobarán operaciones sensibles, nunca sustituirán autenticación ni ejecutarán acciones sobre Windows, y se desactivarán si no hay consentimiento explícito.

Estado real: **DESACTIVADO**.
