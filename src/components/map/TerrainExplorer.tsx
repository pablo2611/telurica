import type { MapCapture } from "@/features/terrain/report";
import { fmtDateTime, placeOf } from "@/features/seismic/format";
import { landContextFromTags, type LandContext } from "@/features/terrain/visual-context";
import { type SeismicSurfaceMetric } from "@/features/terrain/seismic-context";
import { useEffect, useRef, useState, type MutableRefObject } from "react";
import type { GeoJSONSource, Map as MLMap, Marker } from "maplibre-gl";
import { BASE_STYLE, PANAMA_BOUNDS } from "./SeismicMap";
import { faultsGeoJSON } from "@/data/tectonics";
import { nearestRegionalFault, slopeZoneGeoJSON, type SlopeZone, type TerrainPoint } from "@/features/terrain/assessment";
import type { SeismicEvent } from "@/features/seismic/types";
import { cssColor } from "@/lib/css-color";
import { TerrainSlopeReading } from "./TerrainSlopeReading";
import { consultationCircle, consultationBounds } from "@/features/terrain/construction";
import { haversineKm } from "@/features/seismic/dedupe";
import { distanceBands, distanceRingGeoJSON, type CatalogRange } from "@/features/terrain/distance-bands";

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
  captureRef: MutableRefObject<(() => Promise<MapCapture>) | null>;
  radiusKm?: number;
  catalogRange?: CatalogRange | undefined;
}

export function TerrainExplorer({ point, seismicOverlay = false, seismicMetric = "activity", seismicEvents, slopeZones, events, onPick, satellite, onLandContext, buildings, captureRef, radiusKm = 25, catalogRange }: Props) {
  const contextCallback = useRef(onLandContext); contextCallback.current = onLandContext;
  const selectedPoint = useRef(point); selectedPoint.current = point;
  const [pickMode, setPickMode] = useState(false);
  const selecting = useRef(false); selecting.current = pickMode;
  const toolbar = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const pick = useRef(onPick); pick.current = onPick;
  const [selectedInfo, setSelectedInfo] = useState("");
  const [selectedSlope, setSelectedSlope] = useState<SlopeZone | null>(null);
  const framedArea = useRef("");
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
        const style = { ...BASE_STYLE, glyphs: "https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf", layers: BASE_STYLE.layers.filter(layer => layer.id !== "hill"), sources: { ...BASE_STYLE.sources,
          sat: { ...BASE_STYLE.sources.sat, maxzoom: 16 }, labels: { ...BASE_STYLE.sources.labels, maxzoom: 16 } } };
        instance = new ml.Map({ container: host.current, style: style as never, bounds: PANAMA_BOUNDS,
          fitBoundsOptions: { padding: 24 }, maxBounds: [[-84.2, 5.8], [-76.2, 11]], maxZoom: 20, maxPitch: 0, pitch: 0, bearing: 0, dragRotate: false, pitchWithRotate: false, touchZoomRotate: true, touchPitch: false, scrollZoom: true,
          attributionControl: { compact: true }, cooperativeGestures: false, fadeDuration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 150,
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
          if (!instance) return;
          if (!selecting.current) {
            const feature = instance.queryRenderedFeatures(event.point, { layers: ["terrain-clusters", "terrain-events", "slope-areas", "consultation-outline"] .filter(id => !!instance?.getLayer(id)) }).sort((a, b) => Number(a.layer.id === "consultation-outline") - Number(b.layer.id === "consultation-outline"))[0];
            const props = feature?.properties;
            if (props?.["cluster_id"] != null && feature?.geometry.type === "Point") {
              const center = feature.geometry.coordinates as [number, number];
              void instance.getSource<GeoJSONSource>("terrain-events")?.getClusterExpansionZoom(Number(props["cluster_id"])).then(zoom => instance?.easeTo({ center, zoom })); return;
            }
            if (props?.["slope"] != null) { setSelectedInfo(""); setSelectedSlope({ slope: Number(props["slope"]), elevation: Number(props["elevation"]), longitude: Number(props["longitude"]), latitude: Number(props["latitude"]) }); instance.setFilter("slope-active-border", ["==", ["get", "cell"], Number(props["cell"])]); return; }
            if (props?.["eventId"]) { setSelectedInfo(`Sismo M ${props["magnitude"] ?? "sin dato"} · ${props["place"]} · ${props["time"]} · ${props["distance"] == null ? "distancia sin dato" : `${Number(props["distance"]).toFixed(1)} km del punto`} · profundidad ${props["depth"] == null ? "no informada" : `${props["depth"]} km`}. Epicentro registrado, no intensidad de sacudida en tu terreno.`); return; }
            if (props?.["outerKm"] != null) { setSelectedInfo(`Franja de ${props["innerKm"]} a ${props["outerKm"]} km: ${props["count"] == null ? "catálogo pendiente" : `${props["count"]} sismos registrados`}. Mayor magnitud: ${props["maxMagnitude"] == null ? "sin dato" : `M ${props["maxMagnitude"]}`}. El color no califica la seguridad para construir.`); return; }
            if (selectedPoint.current) return;
          }
          setPickMode(false); setSelectedInfo(""); setSelectedSlope(null);
          pick.current({ longitude: event.lngLat.lng, latitude: event.lngLat.lat, zoom: Math.max(13, instance.getZoom()) });
        });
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
          instance.addSource("consultation-region", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
          instance.addLayer({ id: "consultation-fill", type: "fill", source: "consultation-region", paint: { "fill-color": cssColor("--primary"), "fill-opacity": .045 } });
          instance.addSource("consultation-rings", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
          instance.addSource("consultation-labels", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
          instance.addLayer({ id: "consultation-outline", type: "line", source: "consultation-rings", paint: { "line-color": ["step", ["coalesce", ["get", "maxMagnitude"], -1], cssColor("--mag-0"), 0, cssColor("--mag-1"), 3, cssColor("--mag-2"), 4, cssColor("--mag-3"), 5, cssColor("--mag-4"), 6, cssColor("--mag-5")], "line-width": 3, "line-opacity": .95 } });
          instance.addLayer({ id: "consultation-labels", type: "symbol", source: "consultation-labels", layout: { "text-field": ["get", "label"], "text-font": ["Noto Sans Regular"], "text-size": 17, "text-padding": 8 }, paint: { "text-color": cssColor("--foreground"), "text-halo-color": cssColor("--background"), "text-halo-width": 4 } });
          instance.addLayer({ id: "terrain-faults", type: "line", source: "terrain-faults", paint: { "line-color": cssColor("--warn"), "line-width": 2, "line-dasharray": [3, 2], "line-opacity": 0.8 } });
          instance.addLayer({ id: "terrain-nearest-fault", type: "line", source: "terrain-faults", filter: ["==", ["get", "id"], ""], paint: { "line-color": cssColor("--warn"), "line-width": 4, "line-dasharray": [3, 2] } });
          instance.addSource("terrain-events", { type: "geojson", cluster: true, clusterMaxZoom: 15, clusterRadius: 48, data: { type: "FeatureCollection", features: [] } });
          instance.addLayer({ id: "terrain-clusters", type: "circle", source: "terrain-events", filter: ["has", "point_count"], paint: { "circle-color": cssColor("--primary"), "circle-radius": ["step", ["get", "point_count"], 18, 20, 24, 100, 30], "circle-stroke-color": cssColor("--foreground"), "circle-stroke-width": 1.5 } });
          instance.addLayer({ id: "terrain-cluster-count", type: "symbol", source: "terrain-events", filter: ["has", "point_count"], layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Regular"], "text-size": 17 }, paint: { "text-color": cssColor("--background") } });
          instance.addLayer({ id: "terrain-events", type: "circle", source: "terrain-events", filter: ["!", ["has", "point_count"]], paint: { "circle-color": ["step", ["coalesce", ["get", "magnitude"], -1], cssColor("--mag-0"), 0, cssColor("--mag-1"), 3, cssColor("--mag-2"), 4, cssColor("--mag-3"), 5, cssColor("--mag-4"), 6, cssColor("--mag-5")], "circle-radius": ["interpolate", ["linear"], ["coalesce", ["get", "magnitude"], 0], 0, 4, 6, 12], "circle-stroke-color": cssColor("--foreground"), "circle-stroke-width": 1.5 } });
          instance.addSource("slope-areas", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
          instance.addLayer({ id: "slope-areas", type: "fill", source: "slope-areas", paint: { "fill-color": ["step", ["get", "slope"], cssColor("--terrain-low"), 15, cssColor("--warn"), 30, cssColor("--terrain-high")], "fill-opacity": ["step", ["get", "slope"], .26, 15, .4, 30, .5] } });
          instance.addLayer({ id: "slope-area-borders", type: "line", source: "slope-areas", paint: { "line-color": cssColor("--foreground"), "line-width": 1, "line-opacity": .65 } });
          instance.addLayer({ id: "slope-active-border", type: "line", source: "slope-areas", filter: ["==", ["get", "selected"], true], paint: { "line-color": cssColor("--foreground"), "line-width": 3 } });
          instance.addSource("slope-area-labels", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
          instance.addLayer({ id: "slope-area-labels", type: "symbol", source: "slope-area-labels", layout: { "text-field": ["get", "label"], "text-font": ["Noto Sans Regular"], "text-size": 16, "text-offset": [0, 1.1], "text-max-width": 7, "text-allow-overlap": false, "symbol-sort-key": ["get", "priority"] }, paint: { "text-color": cssColor("--foreground"), "text-halo-color": cssColor("--background"), "text-halo-width": 3 } });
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
    const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500;
    if (seismicOverlay) instance.fitBounds(consultationBounds(point, radiusKm), { padding: 36, maxZoom: 14, duration });
    else instance.flyTo({ center: [point.longitude, point.latitude], zoom: Math.min(point.zoom ?? 13.5, 15), pitch: 0, bearing: 0, duration });
  }, [ready, point, radiusKm, seismicOverlay]);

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
    const instance = map.current; if (!ready || !instance) return;
    const visibleZones = seismicOverlay ? [] : slopeZones ?? [];
    const isSelected = (zone: SlopeZone) => !!point && Math.abs(point.latitude - zone.latitude) < .00001 && Math.abs(point.longitude - zone.longitude) < .00001;
    const areas = slopeZoneGeoJSON(visibleZones);
    instance.getSource<GeoJSONSource>("slope-areas")?.setData({ ...areas, features: areas.features.map((feature, index) => ({ ...feature, properties: { ...feature.properties, selected: isSelected(visibleZones[index]!) } })) });
    instance.getSource<GeoJSONSource>("slope-area-labels")?.setData({ type: "FeatureCollection", features: visibleZones.map(zone => ({ type: "Feature", properties: { label: isSelected(zone) ? "Tu punto" : zone.slope >= 30 ? "Muy marcada" : zone.slope >= 15 ? "Marcada" : "Suave", priority: isSelected(zone) ? -1 : -zone.slope / 100 }, geometry: { type: "Point", coordinates: [zone.longitude, zone.latitude] } })) });
    instance.setFilter("slope-active-border", ["==", ["get", "selected"], true]);
    const areaKey = visibleZones.map(zone => `${zone.latitude}:${zone.longitude}`).join("|");
    if (visibleZones.length === 9 && framedArea.current !== areaKey) {
      const ring = areas.features.flatMap(feature => feature.geometry.coordinates[0]!);
      instance.fitBounds([[Math.min(...ring.map(c => c[0]!)), Math.min(...ring.map(c => c[1]!))], [Math.max(...ring.map(c => c[0]!)), Math.max(...ring.map(c => c[1]!))]], { padding: 36, maxZoom: 16, duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 350 });
    }
    framedArea.current = areaKey;
    setSelectedInfo(""); setSelectedSlope(null);
    const showEvents = seismicOverlay && seismicMetric === "activity";
    for (const id of ["terrain-events", "terrain-clusters", "terrain-cluster-count"]) instance.setLayoutProperty(id, "visibility", showEvents ? "visible" : "none");
    const showFaults = seismicOverlay;
    instance.getSource<GeoJSONSource>("consultation-region")?.setData(point && seismicOverlay ? consultationCircle(point, radiusKm) : { type: "FeatureCollection", features: [] });
    for (const id of ["terrain-faults", "terrain-nearest-fault"]) instance.setLayoutProperty(id, "visibility", showFaults ? "visible" : "none");
    const trace = point ? nearestRegionalFault(point) : null;
    instance.setFilter("terrain-nearest-fault", ["==", ["get", "id"], trace?.id ?? ""]);
  }, [ready, point, seismicMetric, seismicOverlay, slopeZones, radiusKm]);

  useEffect(() => {
    const instance = map.current; if (!ready || !instance) return;
    const rings = point && seismicOverlay ? distanceRingGeoJSON(point, distanceBands(point, radiusKm, seismicEvents, catalogRange)) : { type: "FeatureCollection" as const, features: [] };
    instance.getSource<GeoJSONSource>("consultation-rings")?.setData(rings);
    instance.getSource<GeoJSONSource>("consultation-labels")?.setData({ type: "FeatureCollection", features: rings.features.map((feature, index) => ({ type: "Feature", properties: feature.properties, geometry: { type: "Point", coordinates: feature.geometry.coordinates[0]![[63, 9, 27, 45][index]!]! } })) });
  }, [ready, point, radiusKm, seismicOverlay, seismicEvents, catalogRange]);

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

  useEffect(() => {
    const instance = map.current;
    if (!ready || !instance || !point) { captureRef.current = null; return; }
    captureRef.current = () => new Promise<MapCapture>((resolve, reject) => {
      const selected = { ...point };
      let finished = false;
      const cleanup = () => { clearTimeout(timer); instance.off("idle", start); instance.off("render", render); };
      const fail = () => { if (!finished) { finished = true; cleanup(); reject(new Error("No se completó la captura del mapa. Espera a que cargue y vuelve a descargar.")); } };
      const timer = window.setTimeout(fail, 12000);
      const render = () => {
        if (finished) return;
        try {
          const source = instance.getCanvas();
          const canvas = document.createElement("canvas");
          const scale = Math.min(1, 1800 / source.width);
          canvas.width = Math.round(source.width * scale); canvas.height = Math.round(source.height * scale) + 36;
          const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("Canvas no disponible");
          ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(source, 0, 0, canvas.width, canvas.height - 36);
          const pixel = instance.project([selected.longitude, selected.latitude]);
          const x = pixel.x / source.clientWidth * canvas.width, y = pixel.y / source.clientHeight * (canvas.height - 36);
          ctx.beginPath(); ctx.arc(x, y, 10, 0, 2 * Math.PI); ctx.fillStyle = "#17a5ad"; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = "#ffffff"; ctx.stroke();
          ctx.fillStyle = "#ffffff"; ctx.fillRect(canvas.width - 50, 12, 36, 36); ctx.fillStyle = "#10252c"; ctx.font = "bold 20px sans-serif"; ctx.fillText("N", canvas.width - 40, 37);
          ctx.font = "12px sans-serif"; ctx.fillStyle = "#10252c";
          ctx.fillText("Imágenes © Esri, Maxar, Earthstar Geographics · © OpenStreetMap · OpenMapTiles · OpenFreeMap", 12, canvas.height - 13);
          const bounds = instance.getBounds(), center = instance.getCenter();
          const result: MapCapture = { jpeg: canvas.toDataURL("image/jpeg", 0.9), width: canvas.width, height: canvas.height, capturedAt: new Date().toISOString(), selectedPoint: selected, center: [center.lng, center.lat], zoom: instance.getZoom(), bounds: [[bounds.getWest(), bounds.getSouth()], [bounds.getEast(), bounds.getNorth()]] };
          finished = true; cleanup(); resolve(result);
        } catch { fail(); }
      };
      const start = () => { instance.once("render", render); instance.triggerRepaint(); };
      if (!instance.getBounds().contains([selected.longitude, selected.latitude])) instance.jumpTo({ center: [selected.longitude, selected.latitude], pitch: 0, bearing: 0 });
      if (instance.isMoving() || !instance.areTilesLoaded()) instance.once("idle", start); else start();
    });
    return () => { captureRef.current = null; };
  }, [ready, point, captureRef]);

  function orient(options: { bearing?: number; pitch?: number; center?: [number, number]; zoom?: number }) {
    map.current?.easeTo({ ...options, duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 250 });
  }

  useEffect(() => {
    if (!ready) return;
    map.current?.getSource<GeoJSONSource>("terrain-events")?.setData({ type: "FeatureCollection", features: events.map(event => ({ type: "Feature", properties: { eventId: event.id, magnitude: event.primary.magnitude, depth: event.primary.depthKm, distance: point ? haversineKm(point.latitude, point.longitude, event.primary.latitude, event.primary.longitude) : null, place: placeOf(event), time: fmtDateTime(event.primary.occurredAtUtc) }, geometry: { type: "Point", coordinates: [event.primary.longitude, event.primary.latitude] } })) });
  }, [ready, events, point]);

  return <div className="terrain-map-shell">
    {ready && <div className="terrain-map-actions"><p>{pickMode ? "Toca el mapa para elegir otro punto" : "Vista desde arriba · norte arriba"}</p><div ref={toolbar} role="toolbar" aria-label="Acciones del mapa" {...({ focusgroup: "toolbar wrap" } as Record<string, string>)}><button type="button" aria-pressed={pickMode} onClick={() => setPickMode(value => !value)}>Cambiar punto</button><button type="button" aria-disabled={!point} onClick={() => { if (!point) return; if (seismicOverlay) map.current?.fitBounds(consultationBounds(point, radiusKm), { padding: 36, maxZoom: 14 }); else orient({ center: [point.longitude, point.latitude], zoom: 14, pitch: 0, bearing: 0 }); }}>Ver entorno</button><button type="button" aria-disabled={!point} onClick={() => point && orient({ center: [point.longitude, point.latitude], zoom: 16, pitch: 0, bearing: 0 })}>Acercar al punto</button></div></div>}
    <div className="terrain-viewport" data-slope-format="terrain-areas" data-map-settled={settled} data-map-layer={seismicOverlay ? seismicMetric : slopeZones?.length ? "slope-areas" : "none"} data-scroll-zoom="enabled" data-visible-buildings={visibleBuildings} data-camera-bearing={camera.bearing} data-camera-pitch={camera.pitch} data-camera-zoom={camera.zoom}>
    <div ref={host} className="terrain-canvas" role="region" aria-label="Mapa desde arriba para explorar terrenos de Panamá" />
    {!ready && !failure && <p className="terrain-map-loading" role="status">Cargando el visor de Panamá…</p>}
    {failure && <p className="terrain-map-loading">{failure}</p>}
    </div>
    <div className="terrain-map-feedback" role="status">{ready && !settled ? "Actualizando la vista…" : ""}{seismicOverlay && seismicMetric === "activity" && seismicEvents === undefined && point ? " Catálogo sísmico pendiente de cargar." : ""}{layerWarning && <p>{layerWarning}</p>}</div>
    {selectedInfo && <div className="terrain-cell-detail" aria-live="polite"><strong>Detalle de la observación</strong><span>{selectedInfo}</span><button type="button" onClick={() => setSelectedInfo("")}>Cerrar detalle</button></div>}
    {selectedSlope && <div className="terrain-cell-detail"><strong>Condición observada en esta zona</strong><TerrainSlopeReading zone={selectedSlope} /><button type="button" onClick={() => { setSelectedSlope(null); map.current?.setFilter("slope-active-border", ["==", ["get", "selected"], true]); }}>Cerrar detalle del terreno</button></div>}
  </div>;
}
