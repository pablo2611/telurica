# Fuentes de datos

## Evaluación sísmica previa a construir

La vista principal de Terrenos combina eventos del catálogo, trazas regionales y el radio de búsqueda de 5/25/50 km. El círculo delimita la consulta, no una franja de seguridad. Los colores y tamaños de epicentros representan magnitud; los números agrupan eventos. La cámara encuadra el radio al cambiar el punto o la distancia. Pendientes y cobertura quedan como información complementaria.

La ficha distingue el evento más reciente, el más fuerte y el más cercano, con distancia epicentral y profundidad publicada (null sigue como sin dato). Cuenta 24 h y siete días respecto al fin del catálogo, excluyendo registros futuros o fuera del período/radio. Ordena tres trazas corticales cartografiadas por distancia; no incluye todos los focos sísmicos ni identifica la falla causante por proximidad.

El uso casa/edificio/empresa es declarado, sin dimensiones, materiales ni vulnerabilidad verificados. Savia recibe ese uso y las observaciones recalculadas en servidor: trazas, eventos destacados, profundidades, distancias y recuentos. Prioriza suelo, cimentación y estructura; la topografía es secundaria. La caché cambia a v14. Cambiar uso cancela la explicación anterior para no mezclar proyectos. El PDF identifica el uso y antepone antecedentes sísmicos al relieve.

Referencias: [USGS, factores de sacudida y distinción amenaza/riesgo](https://www.usgs.gov/programs/earthquake-hazards/science/2023-national-seismic-hazard-model-whats-shaking) y [USGS, Earthquake Hazards 101](https://www.usgs.gov/programs/earthquake-hazards/science/earthquake-hazards-101-basics). Magnitud, distancia y condiciones de suelo/roca influyen en la sacudida. Cercanía y catálogo reciente no constituyen un modelo de riesgo constructivo. No se inventan probabilidades, PGA local, retiros normativos ni daños esperados.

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
| OpenFreeMap (vectorial) | `tiles.openfreemap.org/planet` + fuentes `tiles.openfreemap.org/fonts` | Etiquetas en español (name:es) sobre el satélite, sin clave |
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

La acción voluntaria «Medir pendientes del entorno» calcula nueve muestras separadas 300 m en un entorno de 900×900 m usando el DEM Terrarium ya documentado, a zoom fijo 13. Se procesa secuencialmente para reutilizar la caché; cambiar de punto cancela el cálculo y retira la capa. No se muestran resultados parciales como completos. Los cortes de color <15°, 15–30° y ≥30° son bandas visuales de pendiente, no categorías de peligro ni límites legales. Los edificios conservan su color OSM: no se les atribuye seguridad o daño estructural.

Fuente metodológica consultada: [USGS, What is a landslide hazard map?](https://www.usgs.gov/faqs/what-a-landslide-hazard-map). La susceptibilidad requiere considerar historial de deslizamientos, resistencia de suelo/roca y pendiente. [IPDE](https://www.ipde.gob.pa/geoservicios/) y GEM siguen como fuentes de consulta externa, sin extrapolar valores de provincia a parcela. La conclusión del panel distingue condiciones topográficas observadas, datos pendientes y prioridades profesionales, sin aprobar construcción.


## Seguimiento sísmico del terreno · diciembre 2026

Terrenos reutiliza el catálogo consolidado con refresco de 60 s en primer plano y las invalidaciones del puente EMSC/USGS existente. No añade otro WebSocket. Una fuente caída o una consulta fallida no se convierten en cero sismos. Se retiraron las cuadrículas de recuentos y distancia: no delimitan parcelas ni franjas de seguridad. Los sismos se agrupan al alejarse mediante clustering nativo de MapLibre; tocar un grupo amplía su vista. Las fallas son trazas discontinuas ámbar, con la más cercana resaltada. La distancia no se traduce en colores de aptitud.

El material del suelo se selecciona voluntariamente como **declarado por el usuario y no verificado**. No se infiere geología ni composición estructural desde OSM o imágenes. La explicación se apoya en [USGS, The 2023 National Seismic Hazard Model — What's Shaking?](https://www.usgs.gov/programs/earthquake-hazards/science/2023-national-seismic-hazard-model-whats-shaking): la sacudida depende de magnitud, distancia a la ruptura y condiciones locales del suelo/roca, entre otros factores. Para probabilidades a largo plazo se mantiene el enlace a GEM; no hay modelo local de recurrencia ni curvas de amenaza integradas. La app no determina daño esperado de un edificio ni aptitud constructiva.

Fuentes incluye animación explicativa secuencial del recorrido, pausable, detenida fuera de vista y con movimiento reducido respetado. No representa progreso real del servidor ni genera consultas para reproducirse.


## Lectura visual de Terrenos · diciembre de 2026

Terrenos pasa a una vista cenital fija, con norte arriba y sin extrusión ni desplazamiento vertical del relieve. Los contornos de edificios son opcionales. La elevación sigue midiéndose mediante Terrain Tiles para los indicadores y las nueve muestras; no depende de la cámara. Las imágenes Esri conservan el máximo nativo de zoom 16 y se amplían al acercarse.

El contexto del punto se obtiene de las capas `landuse` y `landcover` del proveedor OpenFreeMap, según el [esquema OpenMapTiles](https://openmaptiles.org/docs/schema/). Las etiquetas residenciales/comerciales/industriales indican entorno urbano; farmland/farm/orchard/vineyard indican entorno agrícola; bosque o pasto se muestran como cobertura vegetal. Sin etiqueta se mantiene «sin clasificar», nunca se deduce un campo por ausencia de edificios. Es cartografía general, no zonificación oficial, identificación de materiales ni geología del subsuelo. OpenMapTiles y OpenStreetMap se atribuyen en el visor.

La leyenda aparece una sola vez fuera del mapa. Las pendientes se muestran como muestras con valor numérico, sin colorear superficies: azul para suave, ámbar para marcada y naranja para muy marcada. La vecindad entre dos muestras no define una frontera de estabilidad. El resumen muestra entorno, inclinación, distancia y un histograma del catálogo. Las cifras desconocidas permanecen sin dato y la aptitud constructiva sin determinar.

## Recuperación de NVIDIA · 03/12/2026

Se observaron fallos intermitentes: validación de salida seguida por un rechazo HTTP del proveedor; consultas equivalentes respondían en otras pruebas. Se conserva el límite de dos intentos y 12 s por intento. HTTP 5xx y saturación 429 con espera breve admiten un reintento espaciado; un Retry-After mayor de dos segundos devuelve el estado sin sostener la función esperando. Credenciales rechazadas o modelo no disponible no se reintentan. Un HTTP 400 permite probar JSON object en el segundo intento manteniendo la misma validación estricta de contenido del servidor. Los registros solo incluyen categoría y estado HTTP, jamás cuerpos del proveedor, claves ni preguntas. La respuesta de error conserva la pregunta en el cliente. No se sustituye un fallo por una falsa respuesta de IA.

Se rechazan también afirmaciones negativas no verificadas sobre tsunami, alertas o ausencia de daños. La interfaz mantiene las fuentes oficiales aparte. El caché de respuestas cambia a v12 para no reutilizar explicaciones anteriores a esta validación.


### Cobertura satelital de respaldo para entornos sin etiqueta OSM

Fuente: [Sentinel2_10m_LandCover ImageServer](https://ic.imagery1.arcgis.com/arcgis/rest/services/Sentinel2_10m_LandCover/ImageServer), producido por Impact Observatory, Microsoft y Esri. Se consultó su metadato: clases 7 construida, 5 cultivos, 2 arbolada, 11 pastos/matorral y otras coberturas; el año utilizado se fija explícitamente en **2025**. Una sola petición pública `getSamples` desde el navegador toma nueve muestras (separación de 100 m; entorno de 200 × 200 m). Se exige una mayoría de cinco muestras para declarar cobertura predominante; en otro caso se muestra cobertura mixta. Nubes, NoData, respuestas incompletas o errores conservan clasificación desconocida. No se confunde esa mayoría muestral con precisión del modelo ni porcentaje de superficie.

Se usa solo como respaldo visual si OSM no identifica el entorno. No calcula geología, capacidad portante, materiales del edificio ni aptitud constructiva. Su clasificación no es en tiempo real. El proveedor recibe las coordenadas consultadas; no se guardan en una cuenta. Peticiones cancelables al cambiar el punto, límite de ocho segundos y caché de 24 ubicaciones en memoria; sin proxy de Vercel, claves ni nuevas dependencias. Se verificó respuesta CORS en navegador desde producción.


### Organización de controles de Terrenos

### Lectura cotidiana de la inclinación

La vista «Zonas del terreno» colorea las nueve ventanas regionales de 300 × 300 m dentro de un entorno de 900 × 900 m y encuadra automáticamente esa extensión. Azul: pendiente inferior a 15°; ámbar: 15–30°; rojo: ≥30°. Son bandas de inclinación para priorizar revisión, no umbrales normativos ni clases de riesgo sísmico. Los bordes delimitan ventanas del modelo, no parcelas ni fronteras físicas de seguridad. Cada área se puede tocar, se resalta su borde y abre la observación correspondiente. El resumen cuenta los cuadros de cada clase. No se interpolan valores ni se atribuye la medición a cada edificio dentro del cuadro.

Las tarjetas conservan perfiles ilustrativos y palabras: casi plano (<5°), subida suave (5–15°), empinado (15–30°) y muy empinado (≥30°). El perfil no es un contorno real ni indica dirección de subida; las nueve observaciones se pueden consultar por teclado. No se pinta verde como «seguro» ni se combinan distancia a falla, suelo declarado y sismos recientes en un índice de peligro inventado.

El detalle expresa el gradiente como desnivel equivalente por cada diez metros horizontales: tan(pendiente) × 10 m. Se redondea para facilitar su lectura. No es un recorrido medido a esa escala: la observación original sigue usando una ventana regional de 300 m. Los grados y la elevación se conservan en un desplegable técnico y en los datos exportados. La forma y el texto complementan el color; no se añaden solicitudes ni dependencias.

### Interpretación del punto e informe del área seleccionada

Savia recibe coordenadas y radio validados como territorio panameño. El servidor calcula los registros cercanos y la falla regional más próxima; topografía y cobertura aportadas por el navegador se etiquetan como tales y el suelo declarado como no verificado. La interpretación considera las pendientes vecinas, la escala, los datos ausentes y próximos estudios. La caché v13 distingue el punto y la revisión del catálogo.

El seguimiento de IA empieza al pulsar Analizar o solicitar el PDF. Con actualización activa, solo vuelve a consultar si cambian observaciones relevantes mientras la página está visible. Un refresco idéntico no dispara otra llamada. Se conserva cancelación, espera máxima de 45 s en cliente y dos intentos de proveedor de 12 s. Un fallo no se sustituye por una interpretación ficticia.

La rueda del ratón controla el zoom sin Ctrl; la cámara permanece cenital y norte arriba. El informe se crea en el navegador con pdf-lib 1.17.1, cargado bajo demanda. Captura el canvas real durante un render y añade el marcador y atribuciones. Conserva encuadre, coordenadas, fechas, radio, catálogo, muestras, interpretación disponible, limitaciones y fuentes. Se verifica la selección antes y después de capturar. No se envían imágenes a un servicio PDF ni se captura toda la página. El PDF es estático y fechado; la web continúa actualizándose.

Las acciones de cámara y selección se sitúan antes del mapa. La leyenda principal se muestra una sola vez debajo del visor; los detalles de una celda y los mensajes de carga/proveedor también quedan fuera de la imagen. Dentro solo permanecen controles nativos de zoom, pantalla completa, escala y atribuciones. La barra externa admite teclado mediante focusgroup nativo o un respaldo de foco itinerante sin dependencias. Los cambios son visuales y no añaden llamadas a servicios ni a la IA.

### Distance rings and city comparison
The terrain explorer uses disjoint distance bands (1/2/5 km, 5/10/25 km or 5/10/25/50 km). Boundary events belong to the inner band, each record is counted once, and dates are restricted to the shared catalog range. Rings use a single neutral distance colour, with no area fill or risk classification. Maximum catalog magnitude is shown only as a number in the compact band summary, never as a city-wide coloured ring. Missing catalog data remains unavailable instead of zero. The original site assessment and regional fault distances remain available.

The city panel compares 18 reference centres using the same 25 km radius and a 7/30 day window. Counts are observations near a centre; overlapping buffers cannot be summed or interpreted as damage/exposed population. Major-locality ordering uses GeoNames population references, not a current census. Source: [GeoNames PA country dump](https://download.geonames.org/export/dump/PA.zip), [data description](https://download.geonames.org/export/dump/readme.txt), CC BY 4.0; retrieved 2026-12-04. The record modification date is not a census date. Metropolitan localities may overlap. The checked-in subset is src/data/urban-centres.json.

Both views recalculate from the existing shared seismic query and realtime invalidations; they introduce no extra agency polling, AI requests or paid services.

### Terrain interface simplification
The terrain route opens on an explicitly labelled Panama City reference point, never inferred user location. The map occupies the full workspace width; distance rings are available before any map click. Clicking an empty map location selects it directly, while event/cluster clicks retain their detail/zoom behavior. Coordinates, project/period settings, map layers, legend, city comparisons and downloads use native keyboard-accessible disclosures. The default catalog window is 30 days. Duplicate nearby-event tables and the obsolete map pick-mode state/area fill were removed; city comparisons have no nested scrolling. No extra AI, paid services or per-point agency polling was added.

### Explicit construction conclusion and visible map controls
The route now separates Map, Evaluation and Studies using the existing accessible Radix Tabs component, with mounted panels and explicit hidden states. It never translates event absence, fault distance or OSM footprints into construction approval. The persistent conclusion remains undetermined until site-specific geotechnical, seismic and structural evidence is verified. Basis: [USGS on individual site and structural evaluation](https://www.usgs.gov/faqs/how-will-my-house-hold-earthquake-can-usgs-send-someone-out-evaluate-my-property) and [USGS hazard-model introduction](https://www.usgs.gov/programs/earthquake-hazards/science/introduction-national-seismic-hazard-models).

Cities are visible, searchable and sortable by proximity, catalog activity or population reference; each offers a validated land reference selection. Three rows display initially. Buildings are enabled by default and use the existing OpenFreeMap OSM building source, with neutral cyan fill and outline at zoom 14.5+. The view opens at street scale for city references; View surroundings frames the full statistical radius. Missing footprints indicate incomplete coverage, not absence of houses. Savia background-follow updates pause outside the Evaluation panel; an explicitly requested PDF can still use its mounted analysis reference. No paid dependencies or extra seismic polling were introduced.

### Monitor panel layout
Monitor uses CSS Grid tracks for filters, map, event detail and chronology instead of absolute overlays. The filter heading stays outside its bounded scroll area; chronology never covers filters or map controls. Collapsing filters releases their column. Below 1200 px, panels follow document flow with space reserved for the mobile dock. Explicit map padding now describes the unobstructed map cell, including linked faults and epicentres; other SeismicMap callers keep their existing padding defaults. No new data fetching, dependencies or AI requests were added. The monitor browser workflow checks panel rectangles, narrow layouts, filters, linked detail and chronology controls.

## Historia de fallas e investigaciones panameñas (revisión 2026-12-04)

`src/data/fault-research.ts` mantiene evidencia curada para las seis trazas corticales. Terrenos selecciona la ficha por distancia a la traza; Savia recibe la misma evidencia calculada en el servidor, fuentes y límites. La caché de respuestas cambia a v15. No se incorporan períodos ficticios de inactividad, asignaciones de epicentros a fallas por cercanía ni fechas del siguiente sismo.

Referencias primarias consultadas:
- Camacho y Alvarado, REICIT 3(2), 95–118 (2024), Universidad de Panamá: https://revistas.up.ac.pa/index.php/REICIT/article/view/4679 — DOI 10.48204/reict.v3n2.4679. Revisar especialmente pp. 97–98 para las dataciones y los supuestos de recurrencia. Se distingue una datación abierta de una fecha exacta de ruptura.
- Sanjur, Tapia y Luque, Tecnociencia 27(1), 196–211 (2025), IGC-UP: https://revistas.up.ac.pa/index.php/tecnociencia/article/view/6649 — DOI 10.48204/j.tecno.v27n1.a6649. Mecanismos focales regionales; no proporciona un reloj de recurrencia para parcelas.
- Silva Barroso y colaboradores, EGU26-5810 (2026): https://meetingorganizer.copernicus.org/EGU26/EGU26-5810.html — DOI 10.5194/egusphere-egu26-5810. Resumen de congreso, resultado preliminar; se muestra como discrepancia de atribución histórica, no como conclusión definitiva sobre inactividad.

La ficha distingue bibliografía fechada de observaciones del catálogo actual. Para Burica y Sambú no se dispone en esta selección de una datación específica verificada: se muestra la ausencia de evidencia, sin deducir inactividad. Las fuentes se enlazan; no se redistribuyen los PDF ni sus figuras. Las trazas continúan simplificadas y no son límites parcelarios. La ficha web nueva no se añade automáticamente al PDF descargable; ese documento conserva su contenido previo y la interpretación disponible de Savia.

**IGC-UP:** https://sismosgeociencias.up.ac.pa/ devuelve una tabla pública de reportes revisados/preliminares de los últimos siete días. Se verificó el visor y se incorpora como enlace institucional. No se verificó una API pública documentada con contrato estable, licencia de reutilización y revisiones: no se implementa scraping automático ni se altera la deduplicación USGS/EMSC. No se declara esta fuente operativa en la tabla de APIs. No existe aquí un servicio integrado de pronóstico de fecha de ruptura ni de probabilidad por terreno.

Costo: bibliografía incluida en el bundle, sin nuevas dependencias ni peticiones periódicas, bases de datos o llamadas de IA automáticas. El catálogo existente conserva su caché y actualización por minuto. La sección Fuentes permite consultar la bibliografía y el visor nacional. Verificación: pruebas de cobertura de las seis fallas, datación desconocida, evidencia contradictoria y contexto de Savia; prueba de navegador de la ficha plegable a 390/1024/1600 px.

## Sugerencias diarias de Savia

Se generan en `features/assistant/suggestions.functions.ts` sin inferencia de IA. La fecha cambia a medianoche en America/Panama. El catálogo de siete días destaca la provincia con más epicentros terrestres; se excluyen eventos futuros o antiguos. Las comparaciones y preguntas educativas rotan de forma determinista por fecha. La pregunta prepara una consulta; nunca se envía automáticamente.

Se reutiliza el RSS existente de Google News. Solo titulares sísmicos de los últimos tres días, no futuros y con enlaces HTTPS pueden orientar una pregunta de verificación de fuentes. No se copian titulares al prompt ni se interpretan noticias como alertas oficiales: el usuario puede abrir la noticia y se advierte que el artículo no fue leído por Savia. La respuesta sigue utilizando su catálogo autorizado. Sin noticia elegible se ofrece una pregunta educativa.

La promesa se comparte en cada instancia de servidor hasta el cambio de día. Si una fuente falla se permite reintentar tras 15 minutos; no se conserva un fallo durante todo el día. El cliente consulta como máximo cada 15 minutos mientras está en la bienvenida (sin conversación activa), sin llamadas a NVIDIA para sugerir ni tareas programadas. No se cambia el texto escrito por el usuario. Se muestra fecha de selección, procedencia y estado de respaldo. La bibliografía no sustituye las noticias; ninguna de estas sugerencias es un pronóstico.

## Coherencia espacial del predio (2026-12-09)

Se elimina el indicador de suelo blando basado en altitud <=8 m frente a <=15 m: no mide composición, saturación ni susceptibilidad a licuefacción y producía saltos de categoría entre dos puntos costeros separados por unos 140 m. El suelo se presenta como no verificado en cualquier elevación; sin geotecnia la aptitud queda sin determinar para todos los usos. Se mantienen los antecedentes y estudios a solicitar, sin convertir ausencia de factores en autorización. El nivel de estudio es una prioridad de revisión, no una zonificación de peligro parcelario. Los resultados de intensidad se denominan estimados, no mediciones ni daños observados.

La lectura de elevación queda asociada a las coordenadas exactas para que un cambio de punto no muestre la lectura anterior ni durante el render previo a la limpieza del efecto. Las peticiones anteriores continúan cancelándose. La caché histórica de ~5 km se conserva como catálogo regional compartido; las distancias se recalculan desde el punto seleccionado y no se usa su centro como ubicación de la parcela. No se suavizan diferencias reales ni se inventa una nueva franja de seguridad.

Referencia: https://geology.utah.gov/hazards/earthquakes/liquefaction/ — la evaluación requiere suelo susceptible, agua y caracterización geotécnica local. Contexto: https://www.usgs.gov/programs/earthquake-hazards/science/earthquake-hazards-101-basics . Estas fuentes sustentan los límites metodológicos, no un mapa de suelo de Panamá. Prueba de regresión con las coordenadas aportadas: (8.636826,-79.715282) y (8.636697,-79.716532), alturas 7/9 m, pendientes 0/1 grados y todos los usos de obra.

## Flujo de selección de proyecto y prioridad regional

Al escoger un punto del mapa, una localidad, coordenadas o GPS se prepara una selección y se abre un dialog nativo con las coordenadas y el tipo de obra. Cancelar o Escape no confirma el punto ni cambia la URL. Confirmar actualiza punto/proyecto y reinicia la carga temporal, incluso si se revisa el mismo punto. Cambiar proyecto desde el resultado usa la misma ventana; se evita duplicar el selector de seis tarjetas.

La prioridad regional puede calcularse con los factores observados aunque el suelo siga sin verificar. Ese dato ausente ya no deja siempre la aguja en cero. Sin historial/relieve esencial se conserva Datos incompletos; los otros indicadores conocidos pueden justificar una prioridad ampliada. Esta prioridad no es la aptitud de construcción: se mantiene sin determinar mientras falte geotecnia. No se convierte suelo desconocido en suelo de bajo riesgo ni se asigna un porcentaje de seguridad.


## Materiales regionales de MiAmbiente (2026-12-09)

Terrenos y el contexto de Savia para un punto consultan la capa pública oficial https://geoportal.miambiente.gob.pa/server/rest/services/Unidad_Hidrogeologica_250k_2025_po/MapServer/0 . Metadatos: https://geoportal.miambiente.gob.pa/server/rest/services/Unidad_Hidrogeologica_250k_2025_po/MapServer/info/iteminfo . Edición hidrogeológica 2025, escala 1:250.000; no se atribuye esa fecha a un reconocimiento o ensayo de la parcela. El servicio no especifica la antigüedad concreta de la base geológica.

Query del servidor por coordenadas exactas (inSR 4326, Intersects), campos OBJECTID, formacion, simbolo, periodo, leyenda, uh y desc_uh, sin geometrías. Una segunda consulta a 300 m advierte varias unidades próximas, sin inventar fronteras de seguridad. Máximo 8 registros y 64 KiB, timeout de 8 s, validación de atributos, sin redirecciones ni URL elegida por el usuario. Caché exacta: 6 horas, hasta 256 entradas por instancia, fallos 60 s. Sin sondeo continuo ni llamada a NVIDIA al mover el mapa. Consultas fallidas o truncadas no indican uniformidad del entorno; sin cobertura y fallo son estados distintos. Peticiones simultáneas del mismo punto comparten consulta.

Comprobación real: (8.636826,-79.715282) y (8.636697,-79.716532) devolvieron Río Hato / QR-Aha / Cuaternario / A2, OBJECTID 788. (8.985556,-79.513032) devolvió Panamá (f. volc.) / TO-PA / Terciario / B2. Son resultados consultados, no fixtures de producción ni perfiles de cimentación. Se usan atributos geológicos e hidrogeológicos del mismo producto para no mezclar versiones; puede diferir de capas anteriores.

No se modifica la prioridad ni se concede aptitud constructiva por el nombre de una formación. Productividad del acuífero no es profundidad del agua ni susceptibilidad medida a licuefacción. No se encontraron en las capas verificadas mediciones parcelarias nacionales de SPT/CPT, Vs30, nivel freático o capacidad portante. La cartografía complementa qué estudiar; esos ensayos siguen sin verificar. El PDF existente conserva su alcance anterior; el nuevo detalle regional se consulta en la ficha y en Savia. Se enlaza y atribuye el servicio público, sin afirmar una licencia de redistribución que sus metadatos no declaran.


## Carga de Terrenos sin espera artificial (2026-12-09)

Las consultas independientes de relieve y cobertura comienzan inmediatamente al confirmar el punto, eliminando el debounce fijo de 450 ms (la selección ya se confirma en el diálogo). La carga 0–100 sigue ligada a las consultas reales, actualiza al siguiente frame y se retira 80 ms después de completar las etapas, frente a 180 ms y dos frames previos. No se acelera el porcentaje con un temporizador ni se altera la aguja. Se elimina el reintento automático del historial USGS: una caída ya no duplica la espera de hasta 20 s más el backoff; el estado faltante se conserva explícito. Las consultas resueltas siguen reutilizando las cachés de relieve e historial.

La verificación de producción detectó y corrigió un bloqueo al confirmar el mismo punto desde Cambiar proyecto: se vaciaba la lectura, pero el efecto dependía solo de la identidad del punto y no volvía a consultar. Ahora también depende de scanRevision, de modo que cada confirmación reinicia el relieve y alcanza el estado terminal incluso al conservar las coordenadas. La cancelación de la lectura anterior sigue activa.


## Monitor: contención y reportes legibles (2026-12-11)

En escritorio (>=1200 px), la cabecera y el Monitor comparten un shell flex de 100dvh. El área de la ruta usa el espacio restante real, sin restar una altura de cabecera supuesta ni añadir el footer general al mapa de pantalla completa. La ficha y los filtros desplazan sus propios contenidos; el documento no añade una segunda barra vertical. En móvil/tablet se conserva el desplazamiento natural de la página y se elimina el scroll anidado de filtros. No se bloquea overflow en body ni se esconde contenido fuera de pantalla para simular una corrección.

Los reportes de agencias conservan mediciones, hora local, autor y enlace original. Se muestran en listas de campos con nombres completos en lugar de comprimir seis columnas dentro del panel. El cierre del detalle queda accesible en una cabecera del panel; cronología, mapa y herramientas mantienen sus áreas separadas.

Se añade git.deploymentEnabled=false a vercel.json para conservar la instrucción de no generar despliegues automáticos por cambios en GitHub. La integración Git había vuelto a estar activa (despliegue dpl_AJSa5rt6D1aWrFhdzyMn3vb4dALz, source=git); los cambios autorizados se publican manualmente tras las verificaciones. Referencia oficial: https://vercel.com/docs/project-configuration/git-configuration .


## Savia en Terrenos: ejecución exclusivamente manual (2026-12-11)

Se elimina el seguimiento automático de TerrainSavia (antes activo por defecto con espera de 1,5 s y evento visibilitychange). Montar la ficha, confirmar un proyecto, recibir nuevas fuentes, cambiar coordenadas, radio, período, suelo declarado o pregunta no solicita inferencia. Solo el botón Analizar con Savia llama a /api/chat; una solicitud en curso y un resultado idéntico se reutilizan para evitar duplicación. Cambiar parámetros cancela la espera anterior, marca la explicación como anterior e invalida su uso en el informe, sin ejecutar otra consulta. No se afirma que abortar revierta un consumo ya realizado por el proveedor.

La descarga e impresión del PDF ya no tienen un callback capaz de generar IA. Exportan las observaciones y únicamente la explicación ya solicitada que siga vigente. El estado en pantalla aclara que las consultas públicas y la IA son acciones distintas. Las sugerencias y los datos regionales conservan su carga sin inferencia. Se usan opciones de obra con radios nativos, iconos y etiquetas; los tipos de condición tienen símbolos acompañados de texto. El antecedente de sacudidas modeladas ya no se redacta como daños observados ni como un período de recurrencia.

La prueba en móvil de exportación sin IA detectó que la columna implícita del contenedor de detalles tomaba el ancho mínimo de sus tablas. Se define minmax(0,1fr) y se permite encoger los hijos; no se oculta el desbordamiento de la página.


## Lectura del terreno y preparación de obra (2026-12-11)

Debajo del mapa se ordena: Savia aplicada a coordenada y uso elegidos (solo a petición), lectura preliminar de Telúrica y cinco pasos visuales para preparar la construcción. Gráficas y cifras quedan cerradas inicialmente. La documentación del punto (geología, investigación sobre fallas y método histórico) se traslada a /fuentes?lat=...&lon=..., con validación de coordenadas, y las descargas conservan el informe/JSON sin generar IA. No se presenta una provincia como municipio certificado ni una coordenada como identificación catastral de una finca. La respuesta de IA debe corresponder además al tipo de proyecto.

Guía común sin autorizaciones automáticas: ubicación/uso, suelo y diseño, aplicabilidad ambiental, planos y permiso municipal, entrega y ocupación. El contenido se adapta a casa, casa de varias plantas, local/bodega, edificio, torre o escuela/centro de salud; la aplicación concreta requiere dimensiones, actividad y autoridad competentes. Los títulos normativos aparecen como explicación simple de lo que revisar; enlaces, alcance y fecha de consulta se mantienen en Fuentes. Sin tasas, plazos ni categorías ambientales inferidas.

Verificado: Decreto Ejecutivo 4 de 28-05-2026, vigente desde esa fecha; Infojurídica https://infojuridica.procuraduria-admon.gob.pa/norma_screen.php?numsec=67528 confirma que deroga los Decretos 1/2023 y 2/2024. MiAmbiente confirma su divulgación y la plataforma e-SEVIA 2.0 para el marco nuevo. No se usan las páginas administrativas antiguas como prueba de vigencia de la normativa derogada. REP-2021: Resolución JTIA-020-2022, https://www.gacetaoficial.gob.pa/documento/76239 . Trámites municipales de referencia: https://atencion.mupa.gob.pa/permiso-de-construccion-planos-aprobados/ y https://atencion.mupa.gob.pa/permiso-de-ocupacion/ (distrito de Panamá; no aplicabilidad automática nacional). Seguridad contra incendios: https://www.bomberos.gob.pa/2026/09/30/manuales-de-procedimientos/ . Inventario trazable en src/features/terrain/building-guide.ts, revisión 2026-12-11.

Savia recibe esta guía verificada desde el servidor junto con la ubicación y evidencia. No navega ni inventa requisitos; se le exige responder solo sobre ese punto y proyecto, sin bibliografía en el texto, y distinguir "sin determinar" de prohibición o autorización. Se invalida la caché de respuestas anterior. El contenido informativo no sustituye confirmación del expediente ni incluye todos los trámites sectoriales posibles.


## Panel de gráficas actualizado (2026-12-11)

Se restauran visibles los cinco gráficos (historial de sacudida estimada, actividad por distancia, magnitud/distancia, ciudades y pendientes) y se añade evolución diaria dentro del radio, por día de Panamá. Comparten el catálogo de la página: refresco cada 60 segundos con la pestaña visible, invalidación inmediata desde RealtimeBridge ante detecciones nuevas, y botón manual. No hay nuevas consultas de IA ni otro sondeo por cada gráfica. Las pendientes dependen de mediciones topográficas, no de un feed sísmico; conservan su botón de nueva medición.

El historial base sigue con caché de seis horas. mergeLiveHistory lo complementa con los reportes consolidados recientes disponibles, usando IDs y la misma tolerancia interagencia de Telúrica; no simula que toda la base se descargó de nuevo ni modifica su fecha de adquisición. Se preserva una base más reciente, se aplican revisiones válidas de magnitud y se filtra a magnitud 4.5 o más y 150 km. Un dato ausente no borra una magnitud histórica. Frontend y análisis de Savia usan la misma combinación; sin historial no se inventa uno. La cobertura del catálogo nacional sigue limitando qué eventos recientes se pueden agregar. Cifras, filtros y gráficos se recalculan al cambiar datos o punto; ninguna capa es probabilidad futura ni aprobación del predio.

La preparación de obra cambia de una lista extensa a cinco botones de etapa con iconos y colores y un único panel de detalle. Los colores identifican materias (ambiental, suelo, permisos...), no permisos otorgados. Las secciones científicas conservan etiquetas y escalas, y no se reemplazan por texto generado. Fuentes y normativa siguen en Fuentes. La profundidad ausente de un evento no aparece como 0 km en el gráfico de magnitud/distancia.

Se corrige una carrera de EChart: la importación diferida inicializa con la última opción recibida, en lugar de cerrar sobre los datos iniciales si el catálogo respondió durante la descarga de la librería. La prueba difiere esa carga, cambia los datos y comprueba tanto la primera representación como la siguiente actualización.


### Revisión de coherencia (11 de diciembre de 2026)
- Se retiró el clasificador antiguo que combinaba factores regionales y tipo de obra para responder sí/no a una construcción. Sin estudio geotécnico y de proyecto, el resultado es siempre pendiente; la aguja conserva únicamente la prioridad regional de estudio.
- Las intensidades del modelo no son mediciones de daños. No se calcula recurrencia dividiendo años de catálogo por intensidades estimadas.
- Las distancias a trazas simplificadas no descartan ruptura superficial ni determinan la intensidad de sacudida.
- El gráfico histórico incluye todo el año actual y la escala X+. Los nombres externos en sus tooltips se codifican como texto.
- Se retiraron tres componentes de terreno sin consumidores: TerrainConstruction, TerrainOverview y TerrainSlopeGrid. Sus reemplazos activos se conservan.

- El uso esencial o edificio de más de 10 plantas se presenta como revisión especializada, no como peligro alto medido. El filtro costero (<5 km a costa simplificada) añade revisión de inundación/tsunami y evacuación; no asigna arena, licuefacción ni zona de inundación. Se aplica al territorio nacional, incluidos Punta Chame, Colón, Barú y Bocas, sin inferir el tipo de suelo desde altitud o fotografía.
- Contexto de evacuación costera: Plan Nacional de Respuesta a Tsunamis de Panamá, disponible en https://tsunami.ioc.unesco.org/sites/default/files/medias/fichiers/2024/09/PA_plan.pdf . El umbral de 5 km es solo un filtro interno para pedir revisión, no una distancia oficial de evacuación.


### Lectura del historial por décadas
El panel de Terrenos agrupa el mismo historial de sacudidas estimadas en décadas y muestra el máximo calculado de cada período, junto con su recuento. Las décadas sin eventos se marcan sin registros; una respuesta no disponible nunca se representa como cero. El período actual termina en el año de adquisición del catálogo. La barra representa intensidad estimada, no cantidad de eventos, probabilidad futura ni seguridad de construcción. La tabla HTML mantiene los valores legibles con teclado, lectores de pantalla y en móvil, sin depender de hover o de canvas. Las condiciones y próximos estudios quedan visibles sin control de cierre.


### Formato del informe descargable
El PDF del punto usa tablas para ficha, factores, historial seleccionado, estudios, registros cercanos, topografía y referencias. Repite las cabeceras al paginar y conserva el contenido de celdas extensas en páginas sucesivas. Las profundidades desconocidas se indican como Sin dato. La captura mantiene su validación de coordenadas y el punto rojo; exportar no solicita análisis de IA ni envía datos a un servicio externo de PDF.


### Tectónica: imágenes documentadas y esquemas educativos (11/12/2026)
- Pedro Miguel: foto de 2007 del equipo de Earth Consultants International con Elise Weldon junto a una trinchera. Crédito Eldon Gath, publicado por OregonNews (Universidad de Oregón, 14/07/2016): https://news.uoregon.edu/content/uo-geologists-get-close-view-panama-canal-expansion . La foto no valida por sí sola las hipótesis históricas del artículo; la ficha enlaza además a la revisión UP de 2024.
- Azuero–Soná: trabajo de campo de Isaac Guerra Araúz en Búcaro, reportaje de Rella Rosenshain publicado por La Estrella de Panamá (23/10/2026): https://www.laestrella.com.pa/vida-y-cultura/ciencia/cientifico-chiricano-estudia-las-rupturas-que-dejo-el-sismo-EA26736637 . No se atribuye una autoría fotográfica no identificada.
- Las imágenes se sirven mediante URLs originales de sus publicaciones, con carga diferida, dimensiones reservadas, crédito, enlace y alternativa si fallan. No se afirma que tengan licencia libre ni se reubican fotografías genéricas en fallas distintas.
- Limón y Río Gatún enlazan a la revisión REICIT-UP de 2024; Burica a la ficha de la Red Sismológica Nacional de la UCR para Golfito–zona de falla Media; Sambú al registro USGS OFR 98-779 (1998). Para estas cuatro fichas no se incorporó una foto de campo verificada: se presenta una traza esquemática de los datos existentes de Telúrica.
- El contorno ilustrativo de Panamá se deriva de panama-geo.json (geoBoundaries, CC BY 4.0). No es una delimitación de peligros por parcela.
- El esquema animado de movimiento muestra casos genéricos (lateral, compresión, extensión); no es una simulación de las fallas reales ni una lectura en tiempo real. Tiene pausa explícita, se detiene fuera de vista y en pestañas ocultas, respeta movimiento reducido y no consulta APIs adicionales ni a la IA.


### Simulación educativa de ruptura (11/12/2026)
- Mecánica conceptual: rebote elástico y resistencia por fricción, [British Geological Survey](https://www.bgs.ac.uk/discovering-geology/earth-hazards/earthquakes/what-causes-earthquakes/). Movimiento cosísmico y posterior: [USGS](https://earthquake.usgs.gov/research/eqproc/posteqmotions.php).
- Respuesta analítica masa–resorte amortiguada: m=1, k=100, c=10, sin unidades; tiempo y desplazamiento comprimidos, no calibrados. No es un modelo dinámico completo de falla ni una simulación de una falla concreta de Panamá. Las dos réplicas son ilustrativas: no se calculan fechas, magnitudes ni probabilidades. Las ondas P preceden a las S y su amplitud decae; no se representan trayectorias de rayos ni heterogeneidad del subsuelo.
- No se incorporan eventos sintéticos al catálogo. La escena se inicia exclusivamente con el botón, acaba en 8 s ilustrativos, permite pausa/reinicio y se suspende fuera de vista o en pestaña oculta. Con movimiento reducido se explora por etapas estáticas. Sin APIs nuevas, IA, audio, modelos descargados ni dependencias nuevas.
- Texturas y relieve del esquema y de las fichas son dibujos procedurales originales de Telúrica. No se presentan como imágenes satelitales, fotografía, geología local verificada ni nuevos mapas de amenaza. Las fotos de campo mantienen sus créditos originales.
