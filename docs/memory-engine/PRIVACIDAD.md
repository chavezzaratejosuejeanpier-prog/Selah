# PRIVACIDAD (detalle)

Datos personales: solo del usuario autenticado; todas las consultas filtran `user_id`. Los diagnósticos son agregados y no muestran contenido de otros usuarios.

Datos sensibles:detectados por `sensibilidad()`; se bloquean salvo confirmación explícita del modo asistido. No se deducen características protegidas ni se infieren hechos personales como confirmados: `verification_status` distingue `NO_CONFIRMADO`.

Proveedores: el bloque de contexto incluye valor, categoría, origen, verificación y fecha, nunca claves. Web Speech y Gemini siguen con sus propias advertencias documentadas en `PERMISOS.md`.

Revocación: cambiar modo a `DESACTIVADA`, usar «olvida…» o el botón Eliminar del panel, y revocar permisos del navegador cuando corresponda. La tumba impide reintroducción silenciosa.

No se usa memoria como autenticación por voz ni se identifican hablantes.
