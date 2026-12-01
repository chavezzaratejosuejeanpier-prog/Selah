# INTEGRACIÓN CON MEMORY ENGINE

- No se guardan frames ni capturas por defecto: `sesion.imagenConservada === false`.
- Para guardar un hallazgo, el usuario debe pedirlo explícitamente («recuerda que este es el esquema…»); el chat aplica los modos de consentimiento del Memory Engine.
- Solo se guarda una descripción autorizada, con `source_type` que identifica el origen visual y `verification_status` que distingue observación de interpretación.
- No se convierten automáticamente descripciones del modelo en hechos confirmados.
- Se aplican los filtros de información sensible y los mecanismos de corrección/eliminación existentes.
- No se usan imágenes para inferir atributos personales sensibles ni construir perfiles biométricos.
