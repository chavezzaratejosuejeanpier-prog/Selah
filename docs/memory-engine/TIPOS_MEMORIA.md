# TIPOS DE MEMORIA

Categorías implementadas en `classifier.mjs`: conversacional, personal, preferencia, episódica, semántica, procedimental, proyecto, académica y operativa.

| Tipo | Uso | Origen típico |
|---|---|---|
| Conversacional | contexto autorizado sin duplicar el historial | mensajes |
| Personal | dato explícito de la persona | «recuerda que…» |
| Preferencia | estilo, idioma, voz, intereses | «prefiero respuestas breves» |
| Episódica | hecho con fecha conocida o aproximada | «mi exposición será el viernes» → `fechaAproximada: true` |
| Semántica | conceptos y conocimientos | «significa…», «aprendí…» |
| Procedimental | rutinas y pasos | «mi rutina…» |
| Proyecto | objetivos, tecnologías, decisiones | «el proyecto usa Node.js y SQLite» |
| Académica | cursos, ciclos, exámenes | «estoy en octavo ciclo» |
| Operativa | referencias a tareas/objetivos | «tarea pendiente…» |

No se crea una tabla por tipo: la categoría es una columna con índice. Las tareas, notas y preferencias reales siguen en sus tablas; la memoria puede referenciarlas (`source_reference`) sin copiarlas.
