# REGISTRO DE FUENTES

Cada fuente declara identificador, nombre, institución, URL oficial (solo cuando ya está implementada), tipo, cobertura, formato, frecuencia conocida, timeout, límites y estado.

**Disponibles en código:** Open-Meteo, USGS, NOAA/NWS/PTWC/NTWC, OpenStreetMap, Google News, Wikipedia y CISA KEV. Sus URLs corresponden a las ya usadas en `lib/providers.mjs`; no se inventaron endpoints.

**NO_DISPONIBLE:** SENAMHI, IGP, INDECI, CENEPRED/SIGRID, Dirección de Hidrografía y Navegación, ANA y COEN. No se afirma que tengan API pública; no se inventan URLs ni se realizan solicitudes.

Estados: `DISPONIBLE`, `SIN_CONFIGURAR`, `SIN_CONEXION`, `ERROR`, `DATOS_DESACTUALIZADOS`, `NO_DISPONIBLE`. `registrarConsulta()` guarda fecha y estado reales por fuente.

Validación real limitada en `validacion-fuentes.json`: Open-Meteo 501 ms, USGS 370 ms (36 registros), NOAA 1535 ms (feed sin alertas activas). Una sola consulta no confirma vigencia oficial ni aplicabilidad a Perú.
