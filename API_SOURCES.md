# Fuentes de datos

| Fuente | Endpoint verificado | Método | Estado |
|---|---|---|---|
| USGS | `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson` | FDSN Event, recuadro lat 3.5–11.5, lon −85.5 a −75.5 | Integrada |
| EMSC | `https://www.seismicportal.eu/fdsnws/event/1/query?format=json` | FDSN Event, mismo recuadro; 204 = sin eventos | Integrada |
| EMSC (tiempo real) | `wss://www.seismicportal.eu/standing_order/websocket` | WebSocket push desde el navegador; filtro por recuadro + clasificación | Integrada |
| USGS (tiempo real) | `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_hour.geojson` | Sondeo cada 30 s a través de una server function (caché por instancia) | Integrada |
| NOAA | `https://www.tsunami.gov/events/xml/PHEBAtom.xml`, `PAAQAtom.xml` | Lectura de boletines Atom | Integrada (solo lectura) |
| UP Geociencias | `https://sismosgeociencias.up.ac.pa/` | — | No integrada: sin API pública documentada |
| SINAPROC | `https://www.sinaproc.gob.pa/alertas/` | — | No integrada: sin canal automatizable; se enlaza |

- Timeout 15 s, 1 reintento con espera progresiva, respuestas validadas con Zod.
- Estados: `operativa` (respuesta < 8 s), `con_retraso` (≥ 8 s), `sin_respuesta` (timeout), `desconectada` (error de red/HTTP), `no_integrada`.
- El fallo de una fuente no detiene a las demás (`Promise.all` sobre resultados que nunca lanzan).

## Teselas del mapa (navegador)
| Servicio | URL | Uso |
|---|---|---|
| Esri World Imagery | `server.arcgisonline.com/.../World_Imagery/MapServer/tile/{z}/{y}/{x}` | Vista satelital |
| Esri Reference | `.../Reference/World_Boundaries_and_Places/...` | Etiquetas sobre satélite |
| OpenStreetMap | `tile.openstreetmap.org/{z}/{x}/{y}.png` | Mapa oscuro con tratamiento raster en el navegador |
| AWS Terrain Tiles | `s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png` | Relieve 3D (terrarium) |

## Daños e impacto y noticias

- USGS ofrece `felt`, `cdi`, `mmi`, `alert` (PAGER) y `tsunami` como campos opcionales del catálogo GeoJSON. Telúrica usa el reporte USGS consolidado del sismo de mayor magnitud de los últimos 30 días. Los valores ausentes se muestran como «Sin datos». PAGER modela el impacto y la marca de tsunami no equivale a un aviso oficial.
- [RSS de Google News](https://news.google.com/rss/search?q=sismo%20Panam%C3%A1&hl=es-419&gl=PA&ceid=PA:es-419): consulta fija desde una server function, con caché de 15 minutos por instancia y tiempo límite de ocho segundos. Se muestran titular, medio, fecha y enlace HTTPS. El sitio no reproduce el texto de los artículos.

El feed horario respondió HTTP 403 sin CORS desde la red de prueba. El sondeo pasa por el servidor de Telúrica para mantener el endpoint oficial y evitar que el navegador falle con CORS.

## Mapa oscuro y Savia

La verificación de producción del 23 de noviembre de 2026 detectó que las teselas públicas CARTO devolvían HTTP 200 con la imagen «API KEY REQUIRED». Se sustituyó esa fuente raster por https://tile.openstreetmap.org/{z}/{x}/{y}.png, con atribución visible de OpenStreetMap y un tratamiento raster desaturado y oscurecido. El satélite Esri y el relieve AWS se mantienen como capas independientes.

Las teselas se solicitan directamente desde el navegador, con su User-Agent y Referer normales y caché HTTP. No se ofrece descarga masiva, precarga de regiones ni uso sin conexión. Política de uso: https://operations.osmfoundation.org/policies/tiles/. La disponibilidad de este servicio comunitario es de mejor esfuerzo.


## Actividad por zonas y amenaza a largo plazo

La antigua interpolación de calor ponderada por magnitud se sustituye por hexágonos de radio 12 km (~374 km²). Se usa una proyección equirectangular local centrada en Panamá (latitud de referencia 8.5°): la variación de área es inferior al 1% entre 6° y 11° N. El identificador y área de cada celda son independientes del zoom. Cada sismo consolidado cuenta una vez; magnitud y profundidad desconocidas conservan null. El color muestra recuentos absolutos (1, 2–4, 5–9, 10–19, ≥20) o magnitud máxima (<3, 3–3.9, 4–4.9, 5–5.9, ≥6). Sin color significa sin registros en la selección; no equivale a amenaza cero. Los porcentajes son proporciones del catálogo, nunca probabilidades futuras.

Savia calcula las celdas en el servidor con todo el catálogo filtrado antes de limitar a 300 los puntos individuales. El Monitor recalcula las celdas al cambiar período, magnitud o capas terrestre/marítima. Las estadísticas no mezclan consultas de períodos diferentes. Los nombres de provincia solo describen la referencia geográfica de cada celda; las celdas pueden cruzar costas o límites provinciales.

Para amenaza probabilística se enlaza el visor oficial de GEM [Global Seismic Hazard Map v2026.1](https://maps.openquake.org/map/gshm-v2026_1/), consultado el 24/11/2026. Describe PGA en roca con 10% de probabilidad de excedencia en 50 años (Vs30=800 m/s); no la probabilidad del próximo sismo. No se digitalizan ni inventan valores PGA, no se copia una capa ArcGIS de terceros ni se sustituye la normativa panameña. [Descripción y licencia GEM](https://www.globalquakemodel.org/product/global-seismic-hazard-map). [USGS: fundamentos de amenaza](https://www.usgs.gov/programs/earthquake-hazards/science/earthquake-hazards-101-basics).


## Exploración de terrenos (`/terrenos`) · 24/11/2026

- Relieve: [AWS Open Data / Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), formato [Terrarium documentado por Tilezen](https://github.com/tilezen/joerd/blob/master/docs/formats.md). Se leen PNG de zoom 13 directamente desde el navegador; no se usa `queryTerrainElevation` para evaluar pendientes, evitando dependencia de la cámara o exageración. Elevación = R×256+G+B/256−32768. Gradiente por diferencias centradas a ±150 m en este/oeste y norte/sur; pendiente = atan(hypot(dz/dx,dz/dy)). Es una aproximación regional con fuentes y resolución variables, no un levantamiento de parcela.
- Edificios: [OpenFreeMap](https://openfreemap.org/quick_start/) y [ejemplo oficial MapLibre](https://maplibre.org/maplibre-gl-js/docs/examples/display-buildings-in-3d/). Fuente vectorial `https://tiles.openfreemap.org/planet`, capa `building`, `render_height`/`render_min_height`; no se crean alturas donde falta el atributo. El proveedor puede derivar alturas de datos OSM. Cobertura incompleta, no catastro ni fotogrametría. Se carga la fuente al activar Edificios 3D.
- Imágenes: se conservan las fuentes Esri ya existentes y su atribución. Calles: OSM con atribución visible. No hay descarga masiva ni precarga de territorios.
- Geotecnia, nivel freático, licuefacción, inundación, estabilidad local y microzonificación: sin capas verificadas integradas para el punto; estado pendiente explícito. El directorio [IPDE](https://www.ipde.gob.pa/geoservicios/) permite consultar servicios institucionales; no se asume que toda capa anunciada sea un endpoint público funcional.
- Amenaza probabilística: enlace al [visor oficial GEM v2026.1](https://maps.openquake.org/map/gshm-v2026_1/), PGA en roca, 10% de excedencia en 50 años. No se toma un color de imagen como valor de PGA y no se ofrece un parámetro de diseño de parcela. El servicio ArcGIS de terceros `Panama_Seismic_Hazard` consultado no ofreció metadatos públicos utilizables sin autorización y no se integra.
- Trazas: conjunto regional existente `tectonics.ts`; solo fallas corticales para proximidad. La distancia aproximada no define retiro edificable, no acredita falla activa en el predio ni localiza una ruptura.
- Cálculo automático: organiza estudios necesarios; una pendiente ≥15° únicamente prioriza el texto de estabilidad de ladera. Ese umbral no es norma ni categoría de riesgo. Se conserva «Evaluación preliminar incompleta» para todos los puntos.


## Análisis orientativo de pendientes · 03/12/2026

La acción voluntaria «Analizar pendientes del entorno» calcula nueve celdas adyacentes de 300 m (900×900 m) usando el DEM Terrarium ya documentado, a zoom fijo 13. Se procesa secuencialmente para reutilizar la caché; cambiar de punto cancela el cálculo y retira la capa. No se muestran resultados parciales como completos. Los cortes de color <15°, 15–30° y ≥30° son bandas visuales de pendiente, no categorías de peligro ni límites legales. Los edificios conservan su color OSM: no se les atribuye seguridad o daño estructural.

Fuente metodológica consultada: [USGS, What is a landslide hazard map?](https://www.usgs.gov/faqs/what-a-landslide-hazard-map). La susceptibilidad requiere considerar historial de deslizamientos, resistencia de suelo/roca y pendiente. [IPDE](https://www.ipde.gob.pa/geoservicios/) y GEM siguen como fuentes de consulta externa, sin extrapolar valores de provincia a parcela. La conclusión del panel distingue condiciones topográficas observadas, datos pendientes y prioridades profesionales, sin aprobar construcción.


## Seguimiento sísmico del terreno · diciembre 2026

Terrenos reutiliza el catálogo consolidado con refresco de 60 s en primer plano y las invalidaciones del puente EMSC/USGS existente. No añade otro WebSocket ni llamadas a la IA. Estado y fecha de consulta visibles; una fuente caída o una consulta fallida no se convierten en cero sismos. La capa cubre 49 celdas fijas de 1 km en torno al punto: recuento de epicentros del período (verde 1, amarillo 2–4, rojo ≥5), o distancia aproximada a la traza cortical regional más próxima (rojo <2 km, amarillo 2–5 km, verde ≥5 km). Los umbrales son bandas descriptivas elegidas para la interfaz, no probabilidades, retiros normativos ni clases de peligro. No combinamos esas variables en un índice de riesgo inventado. Una celda incluye epicentros, no intensidad de sacudida en el sitio.

El material del suelo se selecciona voluntariamente como **declarado por el usuario y no verificado**. No se infiere geología ni composición estructural desde OSM o imágenes. La explicación se apoya en [USGS, The 2023 National Seismic Hazard Model — What's Shaking?](https://www.usgs.gov/programs/earthquake-hazards/science/2023-national-seismic-hazard-model-whats-shaking): la sacudida depende de magnitud, distancia a la ruptura y condiciones locales del suelo/roca, entre otros factores. Para probabilidades a largo plazo se mantiene el enlace a GEM; no hay modelo local de recurrencia ni curvas de amenaza integradas. La app no determina daño esperado de un edificio ni aptitud constructiva.

Fuentes incluye animación explicativa secuencial del recorrido, pausable, detenida fuera de vista y con movimiento reducido respetado. No representa progreso real del servidor ni genera consultas para reproducirse.


## Lectura visual de Terrenos · diciembre de 2026

Terrenos pasa a una vista cenital fija, con norte arriba y sin extrusión ni desplazamiento vertical del relieve. Los contornos de edificios son opcionales. La elevación sigue midiéndose mediante Terrain Tiles para los indicadores y las nueve celdas; no depende de la cámara. Las imágenes Esri conservan el máximo nativo de zoom 16 y se amplían al acercarse.

El contexto del punto se obtiene de las capas `landuse` y `landcover` del proveedor OpenFreeMap, según el [esquema OpenMapTiles](https://openmaptiles.org/docs/schema/). Las etiquetas residenciales/comerciales/industriales indican entorno urbano; farmland/farm/orchard/vineyard indican entorno agrícola; bosque o pasto se muestran como cobertura vegetal. Sin etiqueta se mantiene «sin clasificar», nunca se deduce un campo por ausencia de edificios. Es cartografía general, no zonificación oficial, identificación de materiales ni geología del subsuelo. OpenMapTiles y OpenStreetMap se atribuyen en el visor.

La leyenda comparte texto, símbolos y tokens de color dentro y fuera del mapa. Rojo, amarillo y verde describen mayor/intermedia/menor medida en cada capa; los límites siguen siendo orientativos. Verde en fallas significa mayor distancia a las trazas regionales, y en pendiente significa pendiente suave; **no significa terreno seguro**. La capa de recuentos no clasifica peligro. El resumen visual muestra entorno, inclinación, distancia y un histograma del catálogo. Las cifras desconocidas se mantienen sin dato y la aptitud constructiva permanece sin determinar. Los detalles, fuentes y exportación se conservan desplegables. No se añaden consultas a IA ni otro canal de tiempo real.

## Recuperación de NVIDIA · 03/12/2026

Se observaron fallos intermitentes: validación de salida seguida por un rechazo HTTP del proveedor; consultas equivalentes respondían en otras pruebas. Se conserva el límite de dos intentos y 12 s por intento. HTTP 5xx y saturación 429 con espera breve admiten un reintento espaciado; un Retry-After mayor de dos segundos devuelve el estado sin sostener la función esperando. Credenciales rechazadas o modelo no disponible no se reintentan. Un HTTP 400 permite probar JSON object en el segundo intento manteniendo la misma validación estricta de contenido del servidor. Los registros solo incluyen categoría y estado HTTP, jamás cuerpos del proveedor, claves ni preguntas. La respuesta de error conserva la pregunta en el cliente. No se sustituye un fallo por una falsa respuesta de IA.

Se rechazan también afirmaciones negativas no verificadas sobre tsunami, alertas o ausencia de daños. La interfaz mantiene las fuentes oficiales aparte. El caché de respuestas cambia a v12 para no reutilizar explicaciones anteriores a esta validación.


### Cobertura satelital de respaldo para entornos sin etiqueta OSM

Fuente: [Sentinel2_10m_LandCover ImageServer](https://ic.imagery1.arcgis.com/arcgis/rest/services/Sentinel2_10m_LandCover/ImageServer), producido por Impact Observatory, Microsoft y Esri. Se consultó su metadato: clases 7 construida, 5 cultivos, 2 arbolada, 11 pastos/matorral y otras coberturas; el año utilizado se fija explícitamente en **2025**. Una sola petición pública `getSamples` desde el navegador toma nueve muestras (separación de 100 m; entorno de 200 × 200 m). Se exige una mayoría de cinco muestras para declarar cobertura predominante; en otro caso se muestra cobertura mixta. Nubes, NoData, respuestas incompletas o errores conservan clasificación desconocida. No se confunde esa mayoría muestral con precisión del modelo ni porcentaje de superficie.

Se usa solo como respaldo visual si OSM no identifica el entorno. No calcula geología, capacidad portante, materiales del edificio ni aptitud constructiva. Su clasificación no es en tiempo real. El proveedor recibe las coordenadas consultadas; no se guardan en una cuenta. Peticiones cancelables al cambiar el punto, límite de ocho segundos y caché de 24 ubicaciones en memoria; sin proxy de Vercel, claves ni nuevas dependencias. Se verificó respuesta CORS en navegador desde producción.


### Organización de controles de Terrenos

Las acciones de cámara y selección se sitúan antes del mapa. La leyenda principal se muestra una sola vez debajo del visor; los detalles de una celda y los mensajes de carga/proveedor también quedan fuera de la imagen. Dentro solo permanecen controles nativos de zoom, pantalla completa, escala y atribuciones. La barra externa admite teclado mediante focusgroup nativo o un respaldo de foco itinerante sin dependencias. Los cambios son visuales y no añaden llamadas a servicios ni a la IA.
