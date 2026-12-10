import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { pointProblem } from "./assessment";
import { GROUND_SOURCE, parseRegionalMaterials, type GroundContext } from "./ground-context";
const pointSchema = z.object({ latitude: z.number().finite().min(5).max(11), longitude: z.number().finite().min(-84.5).max(-76) }).strict().refine(point => pointProblem(point) === null, "Elige un punto terrestre de Panamá");
const cache = new Map<string, { until: number; promise: Promise<GroundContext> }>();
async function query(point: { latitude: number; longitude: number }, neighborhood: boolean) {
  const url = new URL(`${GROUND_SOURCE}/query`);
  url.search = new URLSearchParams({ f: "json", geometry: `${point.longitude},${point.latitude}`, geometryType: "esriGeometryPoint", inSR: "4326", spatialRel: "esriSpatialRelIntersects", outFields: "OBJECTID,formacion,simbolo,periodo,leyenda,uh,desc_uh", returnGeometry: "false", resultRecordCount: "8", ...(neighborhood ? { distance: "300", units: "esriSRUnit_Meter" } : {}) }).toString();
  const response = await fetch(url, { signal: AbortSignal.timeout(8000), redirect: "error" });
  if (!response.ok) throw new Error("MiAmbiente no disponible");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Respuesta vacía");
  let length = 0, body = "";
  const decoder = new TextDecoder();
  try { for (;;) { const chunk = await reader.read(); if (chunk.done) break; length += chunk.value.byteLength; if (length > 65536) throw new Error("Respuesta excesiva"); body += decoder.decode(chunk.value, { stream: true }); } body += decoder.decode(); }
  finally { await reader.cancel().catch(() => {}); }
  const data: unknown = JSON.parse(body);
  const units = parseRegionalMaterials(data);
  const complete = !(data && typeof data === "object" && "exceededTransferLimit" in data && data.exceededTransferLimit === true);
  return { units, complete };
}
export async function loadGroundContext(input: { latitude: number; longitude: number }): Promise<GroundContext> {
  const point = pointSchema.parse({ latitude: input.latitude, longitude: input.longitude });
  // Keep exact coordinates: a coarse grid could cross geological boundaries.
  const key = `${point.latitude}:${point.longitude}`;
  const now = Date.now(), hit = cache.get(key);
  if (hit && hit.until > now) return hit.promise;
  const promise = Promise.allSettled([query(point, false), query(point, true)]).then(([atPoint, around]): GroundContext => {
    const units = atPoint.status === "fulfilled" ? atPoint.value.units : [];
    if (atPoint.status === "rejected" || around.status === "rejected") { const item = cache.get(key); if (item?.promise === promise) item.until = Date.now() + 60000; }
    return { point, status: atPoint.status === "rejected" ? "unavailable" : units.length ? "available" : "no-coverage", units, nearbyUnits: around.status === "fulfilled" ? [...new Set(around.value.units.map(unit => unit.formation ?? unit.symbol).filter((name): name is string => !!name))] : [], neighborhoodComplete: around.status === "fulfilled" && around.value.complete, retrievedAt: new Date().toISOString(), source: GROUND_SOURCE, edition: "2025", scale: "1:250.000", geotechnicalVerified: false };
  });
  cache.set(key, { until: now + 6 * 3600000, promise });
  if (cache.size > 256) cache.delete(cache.keys().next().value!);
  return promise;
}
export const getGroundContext = createServerFn({ method: "GET" }).inputValidator((data: unknown) => pointSchema.parse(data)).handler(({ data }) => loadGroundContext(data));
