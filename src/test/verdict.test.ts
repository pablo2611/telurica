import { describe, expect, it } from "vitest";
import { constructionVerdict } from "@/features/terrain/verdict";
import { siteStudy } from "@/features/terrain/site-study";
import { CONSTRUCTION_USE_IDS } from "@/features/terrain/construction";

const point = { latitude: 8.98, longitude: -79.51 };
describe("construction suitability never follows regional priorities", () => {
  it("asks for a project first", () => {
    expect(constructionVerdict(null, "unspecified").title).toBe("Elige qué quieres construir");
  });
  it.each(CONSTRUCTION_USE_IDS.filter(id => id !== "unspecified"))("does not approve %s with missing elevation or soil", project => {
    const study = siteStudy(point, null, null, project);
    // A nearby fault can raise priority even while core measurements are absent.
    study.level = "ampliado";
    const result = constructionVerdict(study, project);
    expect(result.id).toBe("pendiente");
    expect(result.hazard).toBeNull();
    expect(result.title).toContain("sin determinar");
    expect(result.complete).toBe(false);
    expect(result.mustDo.join(" ")).toContain("geotécnico");
  });
  it("keeps missing history pending", () => {
    expect(constructionVerdict(null, "home").complete).toBe(false);
  });
});


describe("regional slope does not certify instability", () => {
  it.each([15, 35])("requests local stability evidence for a %s degree regional slope", slopeDegrees => {
    const study = siteStudy(point, { elevation: 120, slopeDegrees, slopePercent: Math.tan(slopeDegrees * Math.PI / 180) * 100, sampleSpanMeters: 300, sampledAt: "2026-12-12T12:00:00Z" }, null, "home");
    const result = constructionVerdict(study, "home");
    const slope = result.dangers.find(item => item.id === "slope");
    expect(slope?.title).toBe("Pendiente marcada: revisar estabilidad");
    expect(slope?.detail).toContain("no demuestra inestabilidad");
    expect(result.hazard).toBeNull();
    expect(result.title).toContain("sin determinar");
    expect(study.studies.find(item => item.id === "slope")?.why).toContain("resistencia del suelo o roca");
  });
});
