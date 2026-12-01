# DOCUMENT INTELLIGENCE

Generadores OOXML enriquecidos en `documents.mjs`, reutilizando `zipStore` de `automation.mjs`.

- **Word:** título, subtítulo/fecha, autor opcional, estilos (`Title`, `Heading1`, `ListParagraph`), párrafos, listas y tablas con bordes; `word/styles.xml` y sus relaciones.
- **Excel:** varias hojas, encabezados con negrita, anchos de columna, celdas numéricas e inline strings; `xl/styles.xml`; sin macros ni fórmulas construidas desde contenido externo.
- **PowerPoint:** portada y diapositivas con título y viñetas, una relación por diapositiva; sin animaciones avanzadas.
- **CSV:** prefijo `'` en celdas que empiezan con `= + - @`, tabulador o retorno para evitar inyección de fórmulas.

Se comprueba la estructura ZIP y la presencia de las partes esperadas. **No se afirma compatibilidad completa con Office**: solo se verificó que los OOXML son estructuralmente válidos. La apertura real con Word/Excel/PowerPoint queda como validación pendiente si no hay autorización.
