import { z } from "zod";
import type { TerrainPoint } from "./assessment";
import { landContextFromSamples, type LandContext } from "./visual-context";
const cache = new Map<string, LandContext>();
const responseSchema = z.object({ samples: z.array(z.object({ locationId: z.number().int().min(0).max(8), value: z.string().max(20) })).length(9) });
export async function readLandCover(point: TerrainPoint, signal: AbortSignal): Promise<LandContext> {
  const key = `${point.longitude.toFixed(6)}:${point.latitude.toFixed(6)}`;
  const cached = cache.get(key); if (cached) return cached;
  const dy = 100 / 111195, dx = dy / Math.cos(point.latitude * Math.PI / 180);
  const points = [];
  for (let row = -1; row <= 1; row++) for (let column = -1; column <= 1; column++) points.push([point.longitude + column * dx, point.latitude + row * dy]);
  const url = new URL("https://ic.imagery1.arcgis.com/arcgis/rest/services/Sentinel2_10m_LandCover/ImageServer/getSamples");
  url.search = new URLSearchParams({
    f: "json", geometry: JSON.stringify({ points, spatialReference: { wkid: 4326 } }), geometryType: "esriGeometryMultipoint", returnFirstValueOnly: "true", returnGeometry: "false",
    renderingRule: JSON.stringify({ rasterFunction: "None" }),
    mosaicRule: JSON.stringify({ mosaicMethod: "esriMosaicAttribute", where: "Year = 2025", sortField: "Year", ascending: false, mosaicOperation: "MT_FIRST" }),
  }).toString();
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]) });
  if (!response.ok) throw new Error("Cobertura satelital no disponible");
  const parsed = responseSchema.parse(await response.json());
  if (new Set(parsed.samples.map(sample => sample.locationId)).size !== 9) throw new Error("Muestras de cobertura incompletas");
  const result = landContextFromSamples(parsed.samples.map(sample => Number(sample.value)));
  if (cache.size >= 24) cache.delete(cache.keys().next().value!);
  cache.set(key, result);
  return result;
}
