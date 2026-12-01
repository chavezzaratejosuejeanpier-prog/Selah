# METEOROLOGÍA, SISMOS Y TSUNAMI

## Meteorología
`organizarClima()` separa `observation` (temperatura, humedad, precipitación, viento, unidad) de `forecast` (horizonte y probabilidad de lluvia). La probabilidad de precipitación **no** es probabilidad de inundación. Sin aviso oficial integrado, `get_official_weather_alerts` devuelve `NO_DISPONIBLE`.

## Sismos
`filtrarSismos()` admite magnitud mínima, fecha, texto de localidad y límite. `enriquecerDistancia()` calcula distancia aproximada a una referencia opcional. `resumenSismico()` conserva registros y declara: magnitud ≠ intensidad, no se predicen sismos, no se afirman daños sin documentación.

## Tsunami
`organizarTsunami()` presenta estado original, área, fecha, vigencia y enlace del boletín. Si la fuente falla o no responde, el estado es `DESCONOCIDO`: **la ausencia de resultados no confirma ausencia de peligro**. Los boletines internacionales pueden no aplicar a Perú; no se declara cancelada una alerta sin boletín oficial.
