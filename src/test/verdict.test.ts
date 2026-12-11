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
