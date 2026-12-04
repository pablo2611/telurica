import { landContextFromTags, type LandContext } from "@/features/terrain/visual-context";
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
  onLandContext: (context: LandContext) => void;
  buildings: boolean;
}

export function TerrainExplorer({ point, seismicOverlay = false, seismicMetric = "activity", seismicEvents, slopeZones, events, onPick, satellite, onLandContext, buildings }: Props) {
  const contextCallback = useRef(onLandContext); contextCallback.current = onLandContext;
  const selectedPoint = useRef(point); selectedPoint.current = point;
  const [pickMode, setPickMode] = useState(false);
  const selecting = useRef(false); selecting.current = pickMode;
  const toolbar = useRef<HTMLDivElement>(null);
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
        const style = { ...BASE_STYLE, layers: BASE_STYLE.layers.filter(layer => layer.id !== "hill"), sources: { ...BASE_STYLE.sources,
          sat: { ...BASE_STYLE.sources.sat, maxzoom: 16 }, labels: { ...BASE_STYLE.sources.labels, maxzoom: 16 } } };
        instance = new ml.Map({ container: host.current, style: style as never, bounds: PANAMA_BOUNDS,
          fitBoundsOptions: { padding: 24 }, maxBounds: [[-84.2, 5.8], [-76.2, 11]], maxZoom: 20, maxPitch: 0, pitch: 0, bearing: 0, dragRotate: false, pitchWithRotate: false, touchZoomRotate: true, touchPitch: false, scrollZoom: false,
          attributionControl: { compact: true }, cooperativeGestures: false,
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
        instance.touchZoomRotate.disableRotation();
        instance.keyboard.disableRotation();
        instance.on("moveend", () => { if (!disposed && instance) setCamera({ bearing: Math.round((instance.getBearing() % 360 + 360) % 360), pitch: Math.round(instance.getPitch()), zoom: Number(instance.getZoom().toFixed(1)) }); });
        instance.on("movestart", () => { if (!disposed) setSettled(false); });
        instance.on("sourcedataloading", () => { if (!disposed) setSettled(false); });
        instance.on("idle", () => {
          if (disposed || !instance) return;
          setSettled(true);
          const location = selectedPoint.current;
          if (location && instance.getZoom() >= 12 && instance.getLayer("terrain-landuse") && instance.isSourceLoaded("city")) {
            const pixel = instance.project([location.longitude, location.latitude]);
            if (pixel.x >= 0 && pixel.y >= 0 && pixel.x <= instance.getCanvas().clientWidth && pixel.y <= instance.getCanvas().clientHeight) {
              const tags = instance.queryRenderedFeatures(pixel, { layers: ["terrain-landuse", "terrain-landcover"] }).map(feature => feature.properties ?? {});
              contextCallback.current(landContextFromTags(tags));
            }
          }
          setVisibleBuildings(instance.getLayer("terrain-buildings") ? instance.queryRenderedFeatures({ layers: ["terrain-buildings"] }).length : 0);
        });
        instance.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
        instance.addControl(new ml.FullscreenControl({ container: host.current.parentElement! }), "top-right");
        instance.addControl(new ml.ScaleControl({ unit: "metric" }), "bottom-left");
        const pin = document.createElement("div"); pin.className = "terrain-pin"; pin.setAttribute("role", "img"); pin.setAttribute("aria-label", "Ubicación seleccionada");
        marker.current = new ml.Marker({ element: pin, anchor: "bottom" });
        instance.on("click", event => {
          if (!selecting.current && instance?.getLayer("seismic-surface") && instance.getLayoutProperty("seismic-surface", "visibility") !== "none") {
            const cell = instance.queryRenderedFeatures(event.point, { layers: ["seismic-surface"] })[0]?.properties;
            if (cell) { setSelectedCell({ count: Number(cell["count"]), distanceKm: Number(cell["distanceKm"]), longitude: Number(cell["longitude"]), latitude: Number(cell["latitude"]) }); return; }
          }
          setPickMode(false);
          pick.current({ longitude: event.lngLat.lng, latitude: event.lngLat.lat, zoom: Math.max(13, instance?.getZoom() ?? 13) }); });
        instance.on("error", event => {
          if (disposed) return;
          const source = "sourceId" in event ? String(event.sourceId) : "";
          if (["dem", "demhs", "sat", "city"].includes(source)) setLayerWarning("Una capa del proveedor no pudo cargar. Puedes cambiar la vista y continuar con las coordenadas y la ficha.");
        });
        instance.once("load", () => {
          if (!instance || disposed) return;
          instance.addSource("city", { type: "vector", url: "https://tiles.openfreemap.org/planet", attribution: "© OpenStreetMap contributors · OpenMapTiles · OpenFreeMap" });
          for (const sourceLayer of ["landuse", "landcover"]) instance.addLayer({ id: `terrain-${sourceLayer}`, type: "fill", source: "city", "source-layer": sourceLayer, minzoom: 12, paint: { "fill-opacity": 0.001, "fill-color": cssColor("--foreground") } });
          instance.addSource("terrain-faults", { type: "geojson", data: faultsGeoJSON() });
          instance.addLayer({ id: "terrain-faults", type: "line", source: "terrain-faults", paint: { "line-color": cssColor("--warn"), "line-width": 2, "line-dasharray": [3, 2], "line-opacity": 0.8 } });
          instance.addSource("terrain-events", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
          instance.addLayer({ id: "terrain-events", type: "circle", source: "terrain-events", paint: { "circle-color": cssColor("--primary"), "circle-radius": 4, "circle-stroke-color": cssColor("--foreground"), "circle-stroke-width": 1, "circle-opacity": 0.75 } });
          instance.addSource("slope-zones", { type: "geojson", data: slopeZoneGeoJSON([]) });
          instance.addLayer({ id: "slope-zones", type: "fill", source: "slope-zones", paint: { "fill-color": ["step", ["get", "slope"], cssColor("--terrain-low"), 15, cssColor("--terrain-medium"), 30, cssColor("--terrain-high")], "fill-opacity": 0.45 } });
          instance.addLayer({ id: "slope-zone-lines", type: "line", source: "slope-zones", paint: { "line-color": cssColor("--foreground"), "line-width": 1 } });
          instance.addSource("seismic-surface", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
          instance.addLayer({ id: "seismic-surface", type: "fill", source: "seismic-surface", layout: { visibility: "none" }, paint: { "fill-color": cssColor("--primary"), "fill-opacity": 0.35 } });
          instance.addLayer({ id: "seismic-surface-lines", type: "line", source: "seismic-surface", layout: { visibility: "none" }, paint: { "line-color": cssColor("--foreground"), "line-opacity": 0.15, "line-width": 0.5 } });
          setReady(true);
        });
        observer = new ResizeObserver(() => instance?.resize()); observer.observe(host.current);
      } catch { if (!disposed) setFailure("El mapa no está disponible en este navegador. Puedes elegir una ubicación con los botones o las coordenadas y consultar su ficha."); }
    })();
    return () => { disposed = true; observer?.disconnect(); marker.current?.remove(); instance?.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const instance = map.current;
    if (!ready || !instance || !point) return;
    marker.current?.setLngLat([point.longitude, point.latitude]).addTo(instance);
    instance.flyTo({ center: [point.longitude, point.latitude], zoom: Math.min(point.zoom ?? 13.5, 15), pitch: 0, bearing: 0, duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500 });
  }, [ready, point]);

  useEffect(() => {
    const instance = map.current;
    if (!ready || !instance) return;
    instance.setLayoutProperty("sat", "visibility", satellite ? "visible" : "none");
    instance.setLayoutProperty("labels", "visibility", satellite ? "visible" : "none");
    instance.setLayoutProperty("dark", "visibility", satellite ? "none" : "visible");
    if (!instance.getLayer("terrain-buildings")) instance.addLayer({ id: "terrain-buildings", type: "line", source: "city", "source-layer": "building", minzoom: 14.5, paint: { "line-color": cssColor("--foreground"), "line-width": 1, "line-opacity": 0.65 } });
    instance.setLayoutProperty("terrain-buildings", "visibility", buildings ? "visible" : "none");
  }, [ready, satellite, buildings]);

  useEffect(() => {
    if (ready) map.current?.getSource<GeoJSONSource>("slope-zones")?.setData(slopeZoneGeoJSON(seismicOverlay ? [] : slopeZones ?? []));
  }, [ready, slopeZones, seismicOverlay]);

  useEffect(() => {
    const instance = map.current;
    if (!ready || !instance) return;
    setSelectedCell(null);
    const show = seismicOverlay && point && (seismicMetric === "faults" || seismicEvents !== undefined);
    instance.getSource<GeoJSONSource>("seismic-surface")?.setData(show ? seismicSurface(point, seismicEvents ?? [], seismicMetric) : { type: "FeatureCollection", features: [] });
    for (const id of ["seismic-surface", "seismic-surface-lines"]) instance.setLayoutProperty(id, "visibility", show ? "visible" : "none");
    instance.setPaintProperty("seismic-surface", "fill-color", (seismicMetric === "activity"
      ? ["step", ["get", "count"], cssColor("--muted"), 1, cssColor("--terrain-low"), 2, cssColor("--terrain-medium"), 5, cssColor("--terrain-high")]
      : ["step", ["coalesce", ["get", "distanceKm"], 9999], cssColor("--terrain-high"), 2, cssColor("--terrain-medium"), 5, cssColor("--terrain-low")]) as never);
    instance.setPaintProperty("seismic-surface", "fill-opacity", (seismicMetric === "activity" ? ["case", ["==", ["get", "count"], 0], 0.07, 0.45] : 0.35) as never);
  }, [ready, point, seismicEvents, seismicMetric, seismicOverlay]);

  useEffect(() => {
    const bar = toolbar.current;
    if (!ready || !bar || "focusGroup" in HTMLElement.prototype) return;
    const items = [...bar.querySelectorAll<HTMLButtonElement>("button")];
    const activate = (target: EventTarget | null) => items.forEach(item => { item.tabIndex = item === target ? 0 : -1; });
    activate(items[0] ?? null);
    const focus = (event: FocusEvent) => { if (items.includes(event.target as HTMLButtonElement)) activate(event.target); };
    const keys = (event: KeyboardEvent) => {
      const current = items.indexOf(document.activeElement as HTMLButtonElement);
      if (current < 0) return;
      const direction = getComputedStyle(bar).direction === "rtl" ? -1 : 1;
      const step = event.key === "ArrowRight" ? direction : event.key === "ArrowLeft" ? -direction : 0;
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : step ? (current + step + items.length) % items.length : null;
      if (next === null) return;
      event.preventDefault(); items[next]?.focus();
    };
    bar.addEventListener("focusin", focus); bar.addEventListener("keydown", keys);
    return () => { bar.removeEventListener("focusin", focus); bar.removeEventListener("keydown", keys); };
  }, [ready]);

  function orient(options: { bearing?: number; pitch?: number; center?: [number, number]; zoom?: number }) {
    map.current?.easeTo({ ...options, duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 250 });
  }

  useEffect(() => {
    if (!ready) return;
    map.current?.getSource<GeoJSONSource>("terrain-events")?.setData({ type: "FeatureCollection", features: events.map(event => ({ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [event.primary.longitude, event.primary.latitude] } })) });
  }, [ready, events]);

  return <div className="terrain-map-shell">
    {ready && <div className="terrain-map-actions"><p>{pickMode ? "Toca el mapa para elegir otro punto" : "Vista desde arriba · norte arriba"}</p><div ref={toolbar} role="toolbar" aria-label="Acciones del mapa" {...({ focusgroup: "toolbar wrap" } as Record<string, string>)}><button type="button" aria-pressed={pickMode} onClick={() => setPickMode(value => !value)}>Cambiar punto</button><button type="button" aria-disabled={!point} onClick={() => point && orient({ center: [point.longitude, point.latitude], zoom: seismicOverlay ? 12.5 : 14, pitch: 0, bearing: 0 })}>Ver entorno</button><button type="button" aria-disabled={!point} onClick={() => point && orient({ center: [point.longitude, point.latitude], zoom: 16, pitch: 0, bearing: 0 })}>Acercar al punto</button></div></div>}
    <div className="terrain-viewport" data-map-settled={settled} data-visible-buildings={visibleBuildings} data-camera-bearing={camera.bearing} data-camera-pitch={camera.pitch} data-camera-zoom={camera.zoom}>
    <div ref={host} className="terrain-canvas" role="region" aria-label="Mapa desde arriba para explorar terrenos de Panamá" />
    {!ready && !failure && <p className="terrain-map-loading" role="status">Cargando el visor de Panamá…</p>}
    {failure && <p className="terrain-map-loading">{failure}</p>}
    </div>
    <div className="terrain-map-feedback" role="status">{ready && !settled ? "Actualizando la vista…" : ""}{seismicOverlay && seismicMetric === "activity" && seismicEvents === undefined && point ? " Catálogo sísmico pendiente de cargar." : ""}{layerWarning && <p>{layerWarning}</p>}</div>
    {selectedCell && <div className="terrain-cell-detail" aria-live="polite"><strong>Celda seleccionada</strong><span>{selectedCell.count} registros · traza a ~{selectedCell.distanceKm.toFixed(1)} km</span><button type="button" onClick={() => setSelectedCell(null)}>Cerrar detalle</button></div>}
  </div>;
}
