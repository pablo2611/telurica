# Fuentes y límites de la información

Este documento público explica la procedencia y el alcance de los datos. No publica credenciales, configuración privada ni instrucciones operativas de las integraciones.

## Actividad sísmica

- [USGS Earthquake Catalog](https://earthquake.usgs.gov/earthquakes/search/): reportes de ubicación, fecha, magnitud y profundidad; determinados eventos pueden incluir productos adicionales de impacto.
- [EMSC](https://www.emsc-csem.org/): catálogo y detecciones sísmicas que complementan la consulta.
- [NOAA Tsunami Warning Centers](https://www.tsunami.gov/): boletines consultados como información independiente. Un evento o una marca del catálogo no equivale a una alerta oficial para Panamá.

Las fuentes pueden responder con retraso, revisar registros o no estar disponibles. Los reportes coincidentes se consolidan conservando su procedencia. Los datos ausentes no se sustituyen por cero.

## Instituciones e investigación panameña

- [Universidad de Panamá, Geociencias](https://sismosgeociencias.up.ac.pa/): referencia institucional, no presentada como un catálogo automatizado integrado si no existe esa conexión.
- [SINAPROC](https://www.sinaproc.gob.pa/): avisos oficiales, plan familiar y recursos de preparación. Se enlaza como autoridad; Telúrica no emite avisos oficiales en su nombre.
- [Camacho Astigarrabía y Alvarado (2024)](https://doi.org/10.48204/reict.v3n2.4679): revisión de sismos fuertes por fallas locales en Panamá Central. Las atribuciones históricas pueden tener incertidumbre o discusión científica.

La literatura de una falla no es telemetría de su estado. La plataforma no calcula años de inactividad, vencimientos ni fechas futuras a partir de una recurrencia media. Un período sin registros tampoco prueba inactividad.

## Mapas, relieve y edificios

- [Esri](https://www.esri.com/): imágenes y servicios cartográficos con su atribución y términos.
- [OpenStreetMap](https://www.openstreetmap.org/copyright) y [OpenFreeMap](https://openfreemap.org/): cartografía y contornos de edificios, con cobertura variable.
- [geoBoundaries](https://www.geoboundaries.org/): límites geográficos simplificados.
- [AWS Open Data, Terrain Tiles](https://registry.opendata.aws/terrain-tiles/): elevación y aproximación regional de pendientes.
- [GeoNames](https://www.geonames.org/): centros de referencia para comparaciones urbanas. Sus referencias de población no son un censo actual ni una medida de exposición de esta consulta.

Terrenos utiliza una vista cenital, con norte arriba. Los edificios son referencias cartográficas, no fotogrametría ni una inspección. La pendiente depende del modelo de elevación, no de cómo se incline la cámara. Los anillos miden distancia y no establecen zonas aptas o no aptas para construir.

## Materiales y suelo

El [Geoportal de MiAmbiente](https://geoportal.miambiente.gob.pa/) aporta unidades geológicas e hidrogeológicas regionales, edición 2025, escala 1:250.000. Se distingue unidad disponible, falta de cobertura o falta de respuesta. Una unidad regional no es un sondeo, capacidad portante, nivel freático medido ni certificación de una parcela.

La cobertura superficial y los edificios tampoco identifican el subsuelo. Lo declarado por una persona se etiqueta como no verificado. La arena de una playa, los rellenos o una cimentación no se certifican desde la imagen satelital.

## Modelos: funciones diferentes

- [NVIDIA Nemotron 3.5 Lightning 30B A3B](https://build.nvidia.com/nvidia/nemotron-3.5-lightning-30b-a3b): modelo de lenguaje utilizado por Savia para explicar el contexto preparado por la aplicación.
- Allen, Wald y Worden (2012), modelo de intensidad regional: estima sacudida a partir de características de eventos y distancia. No es daño observado, evaluación de una parcela ni predicción. [Referencia bibliográfica](https://doi.org/10.1007/s10950-012-9278-7).
- Modelo masa-resorte amortiguado: simulación didáctica de movimiento en Tectónica. Las ondas y réplicas usan escalas y tiempos ilustrativos.

Como consulta externa, [GEM](https://www.globalquakemodel.org/product/global-seismic-hazard-map) ofrece modelos de amenaza a largo plazo. Un mapa externo no se presenta como un parámetro de diseño verificado para el lote.

## Construcción y trámites

La guía de Terrenos orienta sobre uso del lote, estudios, diseño, revisión ambiental, planos y ocupación. Los requisitos concretos deben verificarse con el municipio competente, MiAmbiente, el profesional responsable y las demás autoridades aplicables.

[Permiso de construcción del Municipio de Panamá](https://atencion.mupa.gob.pa/permiso-de-construccion-planos-aprobados/) es una referencia de ese distrito, no una lista uniforme para todo el país. La web no determina automáticamente categorías ambientales, permisos, tasas, plazos o exenciones.

## Noticias y sugerencias

Los titulares pueden orientar preguntas educativas y enlaces de contraste. No se reproduce el artículo ni se confirma automáticamente su contenido. Las sugerencias diarias dependen del catálogo y de referencias elegibles; si faltan, se ofrecen temas educativos.

## Descargas

El informe de Terrenos conserva el mapa, el punto, el proyecto, la selección y la explicación ya disponible. Descargarlo no solicita otra inferencia de IA. Es una instantánea fechada y no un permiso o documento técnico firmado.

Revisión: 12/12/2026. El estado de cada fuente se consulta en la web; este documento no garantiza su disponibilidad.
