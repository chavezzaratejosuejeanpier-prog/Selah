# ALERTAS Y DIRECTORIO

`alerts.mjs` clasifica cada comunicación como aviso oficial, actualización informativa, evento observado, pronóstico, sugerencia preventiva, incidente registrado o simulación. Nunca convierte una consulta meteorológica o sísmica en aviso oficial. Cada resultado incluye fuente, fecha, ubicación, vigencia, motivo y enlace oficial si existe. La deduplicación evita repetir el mismo aviso durante una hora.

`directory.mjs` usa la tabla `directorio` existente, ampliada con `fuente`, `verificado` y `fecha_verificacion`. Los contactos los carga el administrador; SELAH no inventa teléfonos ni afirma que un establecimiento está abierto. No se envía información personal a estas instituciones.
