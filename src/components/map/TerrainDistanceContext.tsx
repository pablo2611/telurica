import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Building2, Radio } from "lucide-react";
import { cityActivity, distanceBands, type CatalogRange } from "@/features/terrain/distance-bands";
import { fmtDateTime, fmtMag } from "@/features/seismic/format";
import type { TerrainPoint } from "@/features/terrain/assessment";
import type { SeismicEvent } from "@/features/seismic/types";

interface Props { point: TerrainPoint | null; events: SeismicEvent[] | undefined; range: CatalogRange | undefined; radius: number }
export function TerrainDistanceBands({ point, events, range, radius }: Props) {
  const bands = useMemo(() => point ? distanceBands(point, radius, events, range) : [], [point, radius, events, range]);
  if (!point) return null;
  return <section className="terrain-distance-bands" aria-labelledby="distance-title">
    <div className="terrain-distance-heading"><h2 id="distance-title">Actividad por distancia</h2><span>{range ? `${fmtDateTime(range.start).slice(0, 10)} — ${fmtDateTime(range.end).slice(0, 10)}` : "Catálogo pendiente"}</span></div>
    <dl className="terrain-band-grid">{bands.map(band => <div className="terrain-band" key={band.outerKm}>
      <dt>{band.innerKm === 0 ? `Hasta ${band.outerKm} km` : `Más de ${band.innerKm}, hasta ${band.outerKm} km`}</dt>
      <dd className="terrain-band-count">{band.count ?? "—"}<span>{band.count == null ? "pendiente" : band.count === 1 ? "sismo" : "sismos"}</span></dd>
      <dd>Mayor magnitud: <strong>{band.maxMagnitude == null ? "sin dato" : `M ${fmtMag(band.maxMagnitude)}`}</strong></dd>
    </div>)}</dl>
    <p className="terrain-distance-note">Los anillos solo miden distancia. Cada evento se cuenta una vez; no son zonas seguras o peligrosas.</p>
  </section>;

}
export function TerrainCities({ point, events, range }: Omit<Props, "radius">) {
  const [mode, setMode] = useState<"activity" | "major">("activity");
  const [days, setDays] = useState<7 | 30>(7);
  const cities = useMemo(() => cityActivity(point, events, range, days), [point, events, range, days]);
  const ranked = [...cities].filter(city => mode === "activity" || city.majorReference).sort((a, b) => mode === "major" ? (b.populationReference ?? 0) - (a.populationReference ?? 0) : (b.count ?? -1) - (a.count ?? -1) || (b.maxMagnitude ?? -1) - (a.maxMagnitude ?? -1) || a.name.localeCompare(b.name, "es")).slice(0, 5);
  const maximum = Math.max(1, ...ranked.map(city => city.count ?? 0));
  return <aside className="terrain-cities" aria-labelledby="cities-title">
    <div className="terrain-distance-heading"><Building2 aria-hidden="true" /><div><h3 id="cities-title">Ciudades y su entorno</h3><p>Actividad registrada a 25 km de cada centro.</p></div></div>
    <div className="terrain-city-tabs" aria-label="Comparar localidades">{([ ["activity", "Más actividad"], ["major", "Grandes localidades"] ] as const).map(([value, label]) => <button type="button" key={value} aria-pressed={mode === value} onClick={() => setMode(value)}>{label}</button>)}</div>
    <label className="terrain-city-period">Período<select value={days} onChange={event => setDays(Number(event.target.value) as 7 | 30)}><option value={7}>Últimos 7 días</option><option value={30}>Últimos 30 días</option></select></label>
    {events === undefined && <p role="status">Esperando el catálogo. No se interpreta como cero sismos.</p>}
    <ol className="terrain-city-list">{ranked.map((city, i) => <li key={city.id}>
      <div className="terrain-city-name"><span>{i + 1}</span><strong>{city.name}</strong></div>
      <p><Radio aria-hidden="true" /> {city.count == null ? "Sin datos disponibles" : `${city.count} ${city.count === 1 ? "sismo" : "sismos"}`}<span>Máx. {city.maxMagnitude == null ? "—" : `M ${fmtMag(city.maxMagnitude)}`}</span></p>
      <div className="terrain-city-bar" aria-hidden="true"><span style={{ width: `${(city.count ?? 0) / maximum * 100}%` }} /></div>
      {mode === "major" && <p className="terrain-city-meta">Población de referencia: {city.populationReference.toLocaleString("es-PA")}</p>}
      <div className="terrain-city-footer"><span>{city.distanceKm == null ? "Centro de referencia" : `${Math.round(city.distanceKm)} km de tu punto`}</span><Link to="/monitor" search={{ lat: city.latitude, lon: city.longitude, period: days === 7 ? "7d" : "30d" }}>Ver en el monitor</Link></div>
    </li>)}</ol>
    <details className="terrain-city-method"><summary>Cómo leer esta comparación</summary><p>Se comparan 18 centros de referencia. «Más actividad» ordena por número de sismos cercanos, después por magnitud máxima. No mide daños ni identifica dónde ocurrirá el próximo sismo. Los radios pueden solaparse: no sumes sus recuentos.</p><p>«Grandes localidades» usa población de referencia de <a href="https://www.geonames.org/pa/largest-cities-in-panama.html" target="_blank" rel="noreferrer">GeoNames</a> (CC BY 4.0), consultada el 4 de diciembre de 2026. No es un censo actual ni población expuesta; algunas localidades pertenecen a la misma área metropolitana.</p>{range && <p>Catálogo hasta {fmtDateTime(range.end)}. Se actualiza con las fuentes de Telúrica mientras la página está abierta.</p>}</details>
  </aside>;
}
