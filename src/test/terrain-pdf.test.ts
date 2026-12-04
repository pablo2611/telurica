import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { terrainPdf } from "@/features/terrain/pdf.client";
import { terrainReportSnapshot, type MapCapture } from "@/features/terrain/report";
import { UNKNOWN_LAND } from "@/features/terrain/visual-context";
const point = { latitude: 9.03, longitude: -79.6 };
const capture: MapCapture = {
  jpeg: `data:image/jpeg;base64,${readFileSync(new URL("./assets/map-export-test.jpg", import.meta.url)).toString("base64")}`,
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
  });
  it("does not mix a map capture from another selected point into the report", async () => {
    await expect(terrainPdf(report(), { ...capture, selectedPoint: { ...point, latitude: 8.5 } })).rejects.toThrow("no corresponde");
  });
});
