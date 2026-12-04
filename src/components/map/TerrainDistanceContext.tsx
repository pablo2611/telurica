import { useMemo, useState } from "react";
import { Building2, Radio } from "lucide-react";
import { cityActivity, distanceBands, type CatalogRange } from "@/features/terrain/distance-bands";
import { fmtDateTime, fmtMag } from "@/features/seismic/format";
import { TERRAIN_PLACES, pointProblem, type TerrainPoint } from "@/features/terrain/assessment";
import type { SeismicEvent } from "@/features/seismic/types";

interface Props { point: TerrainPoint | null; events: SeismicEvent[] | undefined; range: CatalogRange | undefined; radius: number }
export function TerrainDistanceBands({ point, events, range, radius }: Props) {
  const bands = useMemo(() => point ? distanceBands(point, radius, events, range) : [], [point, radius, events, range]);
  if (!point) return null;
  return <section className="terrain-distance-bands" aria-labelledby="distance-title">
    <div className="terrain-distance-heading"><h2 id="distance-title">Actividad por distancia</h2></div>
    <dl className="terrain-band-grid">{bands.map(band => <div className="terrain-band" key={band.outerKm}>
      <dt>{band.innerKm === 0 ? `Hasta ${band.outerKm} km` : `${band.innerKm}–${band.outerKm} km`}</dt>
      <dd className="terrain-band-count">{band.count ?? "—"}<span>{band.count == null ? "pendiente" : band.count === 1 ? "sismo" : "sismos"}</span></dd>
    </div>)}</dl>

  </section>;

}
export function TerrainCities({ point, events, range, onChoose }: Omit<Props, "radius"> & { onChoose: (point: TerrainPoint) => void }) {
  const [mode, setMode] = useState<"near" | "activity" | "major">("near");
  const [days, setDays] = useState<7 | 30>(7);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(false);
  const cities = useMemo(() => cityActivity(point, events, range, days), [point, events, range, days]);
  const normalized = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es");
  const ranked = [...cities].filter(city => (mode !== "major" || city.majorReference) && normalized(city.name).includes(normalized(search))).sort((a, b) => mode === "near" ? (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity) : mode === "major" ? (b.populationReference ?? 0) - (a.populationReference ?? 0) : (b.count ?? -1) - (a.count ?? -1) || (b.maxMagnitude ?? -1) - (a.maxMagnitude ?? -1) || a.name.localeCompare(b.name, "es")).slice(0, expanded ? 5 : 3);
  return <aside className="terrain-cities" aria-labelledby="cities-title">
    <div className="terrain-distance-heading"><Building2 aria-hidden="true" /><div><h3 id="cities-title">Ciudades</h3><p>Sismos a 25 km de cada centro.</p></div></div>
    <div className="terrain-city-tabs" aria-label="Comparar localidades">{([ ["near", "Cercanas"], ["activity", "Más actividad"], ["major", "Grandes localidades"] ] as const).map(([value, label]) => <button type="button" key={value} aria-label={label} aria-pressed={mode === value} onClick={() => setMode(value)}>{value === "major" ? "Grandes" : value === "activity" ? "Actividad" : label}</button>)}</div>
    <label className="terrain-city-search" htmlFor="terrain-city-search">Buscar ciudad</label><input id="terrain-city-search" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Nombre de la ciudad" />
    <div className="terrain-city-period"><label htmlFor="terrain-city-period">Período</label><select id="terrain-city-period" value={days} onChange={event => setDays(Number(event.target.value) as 7 | 30)}><option value={7}>Últimos 7 días</option><option value={30}>Últimos 30 días</option></select></div>
    {events === undefined && <p role="status">Esperando el catálogo. No se interpreta como cero sismos.</p>}
    <ol className="terrain-city-list">{ranked.map((city, i) => <li key={city.id}>
      <div className="terrain-city-name"><span>{i + 1}</span><strong>{city.name}</strong><button type="button" disabled={!!pointProblem(TERRAIN_PLACES.find(place => place.name === city.name) ?? city)} onClick={() => onChoose({ ...(TERRAIN_PLACES.find(place => place.name === city.name) ?? city), zoom: 16 })} aria-label={`Ubicar ${city.name}`}>Ubicar</button></div>
      <p><Radio aria-hidden="true" /> {city.count == null ? "Sin datos disponibles" : `${city.count} ${city.count === 1 ? "sismo" : "sismos"}`}<span>Máx. {city.maxMagnitude == null ? "—" : `M ${fmtMag(city.maxMagnitude)}`}</span></p>
      {city.distanceKm != null && <small className="terrain-city-distance">A {Math.round(city.distanceKm)} km del punto</small>}
    </li>)}</ol>
    {ranked.length === 0 && <p>No hay ciudades que coincidan.</p>}
    <button type="button" className="terrain-city-more" onClick={() => setExpanded(value => !value)}>{expanded ? "Ver menos" : "Ver más ciudades"}</button>
    <details className="terrain-city-method"><summary>Cómo leer esta comparación</summary><p>Se comparan 18 centros de referencia. «Más actividad» ordena por número de sismos cercanos, después por magnitud máxima. No mide daños ni identifica dónde ocurrirá el próximo sismo. Los radios pueden solaparse: no sumes sus recuentos.</p><p>«Grandes localidades» usa población de referencia de <a href="https://www.geonames.org/pa/largest-cities-in-panama.html" target="_blank" rel="noreferrer">GeoNames</a> (CC BY 4.0), consultada el 4 de diciembre de 2026. No es un censo actual ni población expuesta; algunas localidades pertenecen a la misma área metropolitana.</p>{range && <p>Catálogo hasta {fmtDateTime(range.end)}. Se actualiza con las fuentes de Telúrica mientras la página está abierta.</p>}</details>
  </aside>;
}
