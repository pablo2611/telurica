import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { terrainPdf } from "@/features/terrain/pdf.client";
import { terrainReportSnapshot, type MapCapture } from "@/features/terrain/report";
import { UNKNOWN_LAND } from "@/features/terrain/visual-context";
import { siteStudy } from "@/features/terrain/site-study";
import { SITE_HISTORY, type SiteHistoryPayload } from "@/features/terrain/site-history.functions";
import type { SeismicEvent, SourceReport } from "@/features/seismic/types";
const point = { latitude: 9.03, longitude: -79.6 };
const capture: MapCapture = {
  jpeg: `data:image/jpeg;base64,${readFileSync("src/test/assets/map-export-test.jpg").toString("base64")}`,
  width: 32, height: 24, capturedAt: "2026-12-04T04:00:00Z", selectedPoint: point, center: [-79.6, 9.03], zoom: 14, bounds: [[-79.61, 9.02], [-79.59, 9.04]],
};
describe("selected-area PDF", () => {
  const report = () => terrainReportSnapshot({ point, province: "Panamá", radius: 25, reading: null, zones: [], land: UNKNOWN_LAND, catalog: undefined, dataAvailable: false, analysis: null, layer: "Trazas regionales" });
  it("produces a real multipage document with a map image and accented Spanish text", async () => {
    const bytes = await terrainPdf(report(), capture);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBeGreaterThanOrEqual(3);
    expect(pdf.getTitle()).toContain("seleccionado");
    expect(bytes.byteLength).toBeGreaterThan(3000);
    saveReview("sin-datos.pdf", bytes);
  });
  it("does not mix a map capture from another selected point into the report", async () => {
    await expect(terrainPdf(report(), { ...capture, selectedPoint: { ...point, latitude: 8.5 } })).rejects.toThrow("no corresponde");
  });
});


function saveReview(name: string, bytes: Uint8Array) {
  if (!process.env["CI"]) return;
  mkdirSync("test-results/pdf-review", { recursive: true });
  writeFileSync(`test-results/pdf-review/${name}`, bytes);
}
it("lays out populated tables and paginates unusually long study cells", async () => {
  const generatedAt = "2026-12-11T08:00:00Z";
  const events: SeismicEvent[] = Array.from({ length: 20 }, (_, index) => {
    const primary: SourceReport = { sourceId: "usgs", externalId: `test-${index}`, magnitude: 4.5 + index / 10, magnitudeType: "mw", ...point, depthKm: index % 2 ? 20 : null, occurredAtUtc: `2026-12-${String(10 - index % 10).padStart(2, "0")}T06:00:00Z`, updatedAt: null, placeReported: "Ubicación de prueba con texto extenso y caracteres españoles", reviewStatus: null, author: null, sourceUrl: "https://example.test" };
    return { id: `usgs:test-${index}`, primary, reports: [primary], classification: "panama", province: "Panamá", nearestProvince: null, receivedAt: generatedAt };
  });
  const reading = { elevation: 152, slopeDegrees: 12.5, slopePercent: 22, sampleSpanMeters: 300, sampledAt: generatedAt };
  const history: SiteHistoryPayload = { generatedAt, truncated: false, query: { ...SITE_HISTORY, ...point, url: "https://example.test" }, events: events.map(event => ({ id: event.id, magnitude: event.primary.magnitude!, magnitudeType: "mw", occurredAtUtc: event.primary.occurredAtUtc, ...point, depthKm: event.primary.depthKm, place: event.primary.placeReported, url: event.primary.sourceUrl })) };
  const study = siteStudy(point, reading, history, "building");
  const report = terrainReportSnapshot({ point, province: "Panamá", radius: 25, reading, zones: [], land: UNKNOWN_LAND, catalog: { events, generatedAt, range: { start: "2026-11-11T08:00:00Z", end: generatedAt }, sources: [], excludedOutside: 0 }, dataAvailable: true, analysis: null, layer: "Satélite y fallas regionales", projectType: "building", study });
  const bytes = await terrainPdf(report, capture);
  const pdf = await PDFDocument.load(bytes);
  expect(pdf.getPageCount()).toBeGreaterThan(3);
  saveReview("tablas-completas.pdf", bytes);
  study.studies[0]!.detail = "Verificar el perfil de suelo mediante ensayos del sitio. ".repeat(200) + "FIN_DE_CELDA_EXTENSA";
  const stress = await terrainPdf(report, capture);
  expect((await PDFDocument.load(stress)).getPageCount()).toBeGreaterThan(pdf.getPageCount());
  saveReview("tabla-fila-extensa.pdf", stress);
}, 20000);
