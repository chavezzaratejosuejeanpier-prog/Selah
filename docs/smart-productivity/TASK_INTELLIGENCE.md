# TASK INTELLIGENCE

`tasks.mjs` conserva `id, user_id, title, done, priority, due, created_at, done_at` y añade columnas aditivas: `descripcion, categoria, duracion_estimada, status, project_id, depends_on, updated_at`.

Estados: `PENDING`, `IN_PROGRESS`, `BLOCKED`, `COMPLETED`, `CANCELLED`, `ARCHIVED`. `done=1` solo cuando `status=COMPLETED`.

Operaciones verificadas: crear, actualizar, completar, archivar, listar con filtros/paginación, buscar, detectar vencimientos y comprobar dependencias circulares (DFS).

El estado **nunca** cambia porque el modelo diga que se completó una tarea: solo una escritura confirmada en SQLite. Cada respuesta incluye la fila persistida.

Escenario: «crea tarea: comprar leche» sigue funcionando por el motor de intenciones anterior; las nuevas herramientas usan el mismo registro.
