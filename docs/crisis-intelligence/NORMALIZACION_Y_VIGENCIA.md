# NORMALIZACIÓN Y VIGENCIA

`normalizarEvento()` conserva la escala original (`severity_original`) y separa tres fechas: evento, publicación y consulta. No convierte escalas de distintas instituciones en una categoría universal. Registra coordenadas solo si son numéricas y están en rangos válidos; si faltan, `data_quality = INCOMPLETA`.

`deduplicar()` usa el ID derivado de fuente + tipo + título + fecha. No fusiona eventos de fuentes distintas.

`estadoVigencia()` distingue `RECIENTE`, `ACTUALIZAR`, `DATOS_ANTIGUOS`, `VENCIDO` y `FECHA_DESCONOCIDA`. Si una consulta falla, se reporta `FUENTE_NO_DISPONIBLE` y **nunca** se reemplaza silenciosamente por información anterior presentada como vigente.

`distanciaAproximadaKm()` usa haversine con radio terrestre documentado (6371 km). La distancia al epicentro no es indicador único de riesgo.
