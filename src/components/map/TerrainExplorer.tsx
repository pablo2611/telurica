import { seismicSurface, type SeismicSurfaceMetric } from "@/features/terrain/seismic-context";
import { useEffect, useRef, useState } from "react";
import type { GeoJSONSource, Map as MLMap, Marker } from "maplibre-gl";
import { BASE_STYLE, PANAMA_BOUNDS } from "./SeismicMap";
import { faultsGeoJSON } from "@/data/tectonics";
import { slopeZoneGeoJSON, type SlopeZone, type TerrainPoint } from "@/features/terrain/assessment";
import type { SeismicEvent } from "@/features/seismic/types";
import { cssColor } from "@/lib/css-color";

interface Props {
  point: TerrainPoint | null;
  seismicOverlay?: boolean;
  seismicMetric?: SeismicSurfaceMetric;
  seismicEvents?: SeismicEvent[] | undefined;
  slopeZones?: SlopeZone[];
  events: SeismicEvent[];
  onPick: (point: TerrainPoint) => void;
  satellite: boolean;
  terrain: boolean;
  buildings: boolean;
}

export function TerrainExplorer({ point, seismicOverlay = false, seismicMetric = "activity", seismicEvents, slopeZones, events, onPick, satellite, terrain, buildings }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const pick = useRef(onPick); pick.current = onPick;
  const [selectedCell, setSelectedCell] = useState<{ count: number; distanceKm: number; longitude: number; latitude: number } | null>(null);
  const [ready, setReady] = useState(false);
  const [camera, setCamera] = useState({ bearing: 0, pitch: 0, zoom: 6 });
  const [settled, setSettled] = useState(false);
  const [visibleBuildings, setVisibleBuildings] = useState(0);
  const [failure, setFailure] = useState("");
  const [layerWarning, setLayerWarning] = useState("");
  useEffect(() => {
    let disposed = false;
    let instance: MLMap | null = null;
    let observer: ResizeObserver | null = null;
    void (async () => {
      try {
        const [ml, worker] = await Promise.all([import("maplibre-gl"), import("maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url")]);
        if (disposed || !host.current) return;
        ml.setWorkerUrl(worker.default);
        // Limit native satellite requests to a consistently available resolution;
        // closer views overzoom those images instead of requesting missing imagery.
        const style = { ...BASE_STYLE, sources: { ...BASE_STYLE.sources,
          sat: { ...BASE_STYLE.sources.sat, maxzoom: 16 }, labels: { ...BASE_STYLE.sources.labels, maxzoom: 16 } } };
        instance = new ml.Map({ container: host.current, style: style as never, bounds: PANAMA_BOUNDS,
          fitBoundsOptions: { padding: 24 }, maxBounds: [[-84.2, 5.8], [-76.2, 11]], maxZoom: 20, maxPitch: 80, dragRotate: true, pitchWithRotate: true, touchZoomRotate: true, touchPitch: true,
          attributionControl: { compact: true }, cooperativeGestures: true,
          locale: {
            "NavigationControl.ZoomIn": "Acercar", "NavigationControl.ZoomOut": "Alejar",
            "NavigationControl.ResetBearing": "Arrastra para girar; pulsa para orientar al norte",
            "FullscreenControl.Enter": "Pantalla completa", "FullscreenControl.Exit": "Salir de pantalla completa",
            "AttributionControl.ToggleAttribution": "Mostrar fuentes del mapa", "Map.Title": "Mapa del terreno",
            "CooperativeGesturesHandler.WindowsHelpText": "Usa Ctrl y la rueda para acercar el mapa",
            "CooperativeGesturesHandler.MacHelpText": "Usa ⌘ y la rueda para acercar el mapa",
            "CooperativeGesturesHandler.MobileHelpText": "Usa dos dedos para mover el mapa",
          } });
        map.current = instance;
        instance.on("moveend", () => { if (!disposed && instance) setCamera({ bearing: Math.round((instance.getBearing() % 360 + 360) % 360), pitch: Math.round(instance.getPitch()), zoom: Number(instance.getZoom().toFixed(1)) }); });
        instance.on("movestart", () => { if (!disposed) setSettled(false); });
        instance.on("sourcedataloading", () => { if (!disposed) setSettled(false); });
        instance.on("idle", () => {
          if (disposed || !instance) return;
          setSettled(true);
          setVisibleBuildings(instance.getLayer("terrain-buildings") ? instance.queryRenderedFeatures({ layers: ["terrain-buildings"] }).length : 0);
        });
        instance.addControl(new ml.NavigationControl({ visualizePitch: true }), "top-right");
        instance.addControl(new ml.FullscreenControl({ container: host.current.parentElement! }), "top-right");
        instance.addControl(new ml.ScaleControl({ unit: "metric" }), "bottom-left");
        const pin = document.createElement("div"); pin.className = "terrain-pin"; pin.setAttribute("role", "img"); pin.setAttribute("aria-label", "Ubicación seleccionada");
        marker.current = new ml.Marker({ element: pin, anchor: "bottom" });
        instance.on("click", event => {
          if (instance?.getLayer("seismic-surface") && instance.getLayoutProperty("seismic-surface", "visibility") !== "none") {
            const cell = instance.queryRenderedFeatures(event.point, { layers: ["seismic-surface"] })[0]?.properties;
            if (cell) { setSelectedCell({ count: Number(cell["count"]), distanceKm: Number(cell["distanceKm"]), longitude: Number(cell["longitude"]), latitude: Number(cell["latitude"]) }); return; }
          }
          pick.current({ longitude: event.lngLat.lng, latitude: event.lngLat.lat, zoom: Math.max(13, instance?.getZoom() ?? 13) }); });
        instance.on("error", event => {
          if (disposed) return;
          const source = "sourceId" in event ? String(event.sourceId) : "";
          if (["dem", "demhs", "sat", "city"].includes(source)) setLayerWarning("Una capa del proveedor no pudo cargar. Puedes cambiar la vista y continuar con las coordenadas y la ficha.");
        });
        instance.once("load", () => {
          if (!instance || disposed) return;
          instance.addSource("terrain-faults", { type: "geojson", data: faultsGeoJSON() });
          instance.addLayer({ id: "terrain-faults", type: "line", source: "terrain-faults", paint: { "line-color": cssColor("--warn"), "line-width": 2, "line-dasharray": [3, 2], "line-opacity": 0.8 } });
          instance.addSource("terrain-events", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
          instance.addLayer({ id: "terrain-events", type: "circle", source: "terrain-events", paint: { "circle-color": cssColor("--primary"), "circle-radius": 4, "circle-stroke-color": cssColor("--foreground"), "circle-stroke-width": 1, "circle-opacity": 0.75 } });
          instance.addSource("slope-zones", { type: "geojson", data: slopeZoneGeoJSON([]) });
          instance.addLayer({ id: "slope-zones", type: "fill", source: "slope-zones", paint: { "fill-color": ["step", ["get", "slope"], cssColor("--primary"), 15, cssColor("--warn"), 30, cssColor("--destructive")], "fill-opacity": 0.45 } });
          instance.addLayer({ id: "slope-zone-lines", type: "line", source: "slope-zones", paint: { "line-color": cssColor("--foreground"), "line-width": 1 } });
          instance.addSource("seismic-surface", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
          instance.addLayer({ id: "seismic-surface", type: "fill", source: "seismic-surface", layout: { visibility: "none" }, paint: { "fill-color": cssColor("--primary"), "fill-opacity": 0.35 } });
          instance.addLayer({ id: "seismic-surface-lines", type: "line", source: "seismic-surface", layout: { visibility: "none" }, paint: { "line-color": cssColor("--foreground"), "line-opacity": 0.3, "line-width": 0.7 } });
          setReady(true);
        });
        observer = new ResizeObserver(() => instance?.resize()); observer.observe(host.current);
      } catch { if (!disposed) setFailure("El visor 3D no está disponible en este navegador. Puedes elegir una ubicación con los botones o las coordenadas y consultar su ficha."); }
    })();
    return () => { disposed = true; observer?.disconnect(); marker.current?.remove(); instance?.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const instance = map.current;
    if (!ready || !instance || !point) return;
    marker.current?.setLngLat([point.longitude, point.latitude]).addTo(instance);
    instance.flyTo({ center: [point.longitude, point.latitude], zoom: point.zoom ?? 14, duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500 });
  }, [ready, point]);

  useEffect(() => {
    const instance = map.current;
    if (!ready || !instance) return;
    instance.setLayoutProperty("sat", "visibility", satellite ? "visible" : "none");
    instance.setLayoutProperty("labels", "visibility", satellite ? "visible" : "none");
    instance.setLayoutProperty("dark", "visibility", satellite ? "none" : "visible");
    instance.setTerrain(terrain ? { source: "dem", exaggeration: 1 } : null);
    if (buildings && !instance.getSource("city")) {
      instance.addSource("city", { type: "vector", url: "https://tiles.openfreemap.org/planet" });
      instance.addLayer({ id: "terrain-buildings", type: "fill-extrusion", source: "city", "source-layer": "building", minzoom: 14.5,
        filter: ["all", ["!=", ["get", "hide_3d"], true], ["has", "render_height"]],
        paint: { "fill-extrusion-color": cssColor("--primary"), "fill-extrusion-height": ["max", 0, ["to-number", ["get", "render_height"], 0]], "fill-extrusion-base": ["max", 0, ["to-number", ["get", "render_min_height"], 0]], "fill-extrusion-opacity": 0.82 } });
    }
    if (instance.getLayer("terrain-buildings")) instance.setLayoutProperty("terrain-buildings", "visibility", buildings ? "visible" : "none");
  }, [ready, satellite, terrain, buildings]);

  useEffect(() => {
    if (!ready) return;
    map.current?.easeTo({ pitch: terrain || buildings ? 50 : 0, duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 250 });
  }, [ready, terrain, buildings]);

  useEffect(() => {
    if (ready) map.current?.getSource<GeoJSONSource>("slope-zones")?.setData(slopeZoneGeoJSON(seismicOverlay ? [] : slopeZones ?? []));
  }, [ready, slopeZones, seismicOverlay]);

  useEffect(() => {
    const instance = map.current;
    if (!ready || !instance) return;
    setSelectedCell(null);
    const show = seismicOverlay && point && seismicEvents !== undefined;
    instance.getSource<GeoJSONSource>("seismic-surface")?.setData(show ? seismicSurface(point, seismicEvents, seismicMetric) : { type: "FeatureCollection", features: [] });
    for (const id of ["seismic-surface", "seismic-surface-lines"]) instance.setLayoutProperty(id, "visibility", show ? "visible" : "none");
    instance.setPaintProperty("seismic-surface", "fill-color", (seismicMetric === "activity"
      ? ["step", ["get", "count"], cssColor("--muted"), 1, cssColor("--primary"), 2, cssColor("--warn"), 5, cssColor("--destructive")]
      : ["step", ["coalesce", ["get", "distanceKm"], 9999], cssColor("--destructive"), 2, cssColor("--warn"), 5, cssColor("--muted")]) as never);
    instance.setPaintProperty("seismic-surface", "fill-opacity", (seismicMetric === "activity" ? ["case", ["==", ["get", "count"], 0], 0.07, 0.45] : 0.35) as never);
  }, [ready, point, seismicEvents, seismicMetric, seismicOverlay]);

  function orient(options: { bearing?: number; pitch?: number; center?: [number, number]; zoom?: number }) {
    map.current?.easeTo({ ...options, duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 250 });
  }

  useEffect(() => {
    if (!ready) return;
    map.current?.getSource<GeoJSONSource>("terrain-events")?.setData({ type: "FeatureCollection", features: events.map(event => ({ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [event.primary.longitude, event.primary.latitude] } })) });
  }, [ready, events]);

  return <div className="terrain-viewport" data-map-settled={settled} data-visible-buildings={visibleBuildings} data-camera-bearing={camera.bearing} data-camera-pitch={camera.pitch} data-camera-zoom={camera.zoom}>
    <div ref={host} className="terrain-canvas" role="region" aria-label="Mapa 3D para explorar terrenos de Panamá" />
    {!ready && !failure && <p className="terrain-map-loading" role="status">Cargando el visor de Panamá…</p>}
    {failure && <p className="terrain-map-loading">{failure}</p>}
    {ready && <span className="terrain-map-label">{terrain ? "Relieve real · escala vertical 1×" : buildings ? "Edificios 3D · OSM" : "Vista desde arriba"}</span>}
    {ready && <details className="terrain-camera-controls">
      <summary>Controles 360° <span>{camera.bearing}° · inclinación {camera.pitch}°</span></summary>
      <div className="terrain-camera-buttons">
        <button type="button" onClick={() => orient({ pitch: 0 })}>Desde arriba</button>
        <button type="button" onClick={() => orient({ pitch: 50 })}>Vista inclinada</button>
        <button type="button" onClick={() => orient({ bearing: 0 })}>Norte arriba</button>
        <button type="button" disabled={!point} onClick={() => point && orient({ center: [point.longitude, point.latitude], zoom: Math.min(point.zoom ?? 14, 20) })}>Centrar terreno</button>
      </div>
      {seismicOverlay && point && <button type="button" className="terrain-primary" onClick={() => orient({ center: [point.longitude, point.latitude], zoom: 12.5, pitch: 0 })}>Ver cuadrícula sísmica completa</button>}
      <label htmlFor="terrain-camera-bearing">Giro · {camera.bearing}°</label>
      <input id="terrain-camera-bearing" type="range" min={0} max={360} step={1} value={camera.bearing} onChange={event => map.current?.jumpTo({ bearing: Number(event.target.value) })} />
      <label htmlFor="terrain-camera-pitch">Inclinación · {camera.pitch}°</label>
      <input id="terrain-camera-pitch" type="range" min={0} max={80} step={1} value={camera.pitch} onChange={event => map.current?.jumpTo({ pitch: Number(event.target.value) })} />
      <label htmlFor="terrain-camera-zoom">Acercamiento · {camera.zoom}</label>
      <input id="terrain-camera-zoom" type="range" min={6} max={20} step={0.5} value={camera.zoom} onChange={event => map.current?.jumpTo({ zoom: Number(event.target.value) })} />
      <p>PC: arrastra con botón derecho para girar e inclinar. Móvil: gira con dos dedos y deslízalos juntos para inclinar.</p>
      {satellite && <p>Al acercarte mucho se amplía la última imagen disponible; no añade detalle nuevo.</p>}
    </details>}
    {ready && seismicOverlay && point && <div className="terrain-seismic-key">{seismicEvents === undefined ? "Capa sísmica sin datos disponibles" : seismicMetric === "activity" ? "Registros por celda · turquesa 1 · ámbar 2–4 · rojo ≥5 · sin color: 0 registros" : "Distancia a traza regional · rojo <2 km · ámbar 2–5 km · gris ≥5 km"}<small>Sin datos no significa zona segura. Bandas descriptivas, no normativas.</small>{selectedCell && <p>Centro: {selectedCell.latitude.toFixed(4)}, {selectedCell.longitude.toFixed(4)} · {selectedCell.count} registros · traza a ~{selectedCell.distanceKm.toFixed(1)} km <button type="button" onClick={() => setSelectedCell(null)}>Cerrar detalle</button></p>}</div>}
    {!seismicOverlay && !!slopeZones?.length && <span className="terrain-slope-key">Pendiente regional · turquesa &lt;15° · ámbar 15–30° · rojo ≥30°. No clasifica edificios ni aptitud.</span>}
    {ready && !settled && <span className="terrain-tile-status">Actualizando la vista…</span>}
    {layerWarning && <p className="terrain-layer-warning" role="status">{layerWarning}</p>}
  </div>;
}
