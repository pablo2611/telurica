import { describe, expect, it } from "vitest";
import { constructionVerdict, siteHazard } from "@/features/terrain/verdict";
import type { SiteFactor, SiteStudy } from "@/features/terrain/site-study";

const factor = (id: string, level: SiteFactor["level"], value = "x"): SiteFactor => ({ id, label: id, level, value, why: "", source: "" });
const study = (factors: SiteFactor[]): SiteStudy => ({
  level: factors.some((f) => f.level === "alto") ? "ampliado" : "reforzado", levelInfo: { label: "", summary: "" }, factors,
  shaking: null, studies: [{ id: "geotech", title: "Estudio geotécnico con sondeos", detail: "", why: "", priority: "requerido" }], history: null,
});
const calm = study([factor("shaking", "bajo"), factor("fault", "bajo", "40 km · Falla X"), factor("slope", "bajo"), factor("soft-soil", "bajo")]);
const moderate = study([factor("shaking", "moderado"), factor("fault", "moderado", "12 km · Falla X"), factor("slope", "bajo"), factor("soft-soil", "bajo")]);
const high = study([factor("shaking", "alto"), factor("fault", "moderado", "12 km · Falla X"), factor("slope", "bajo"), factor("soft-soil", "bajo")]);
const onFault = study([factor("shaking", "moderado"), factor("fault", "alto", "< 1 km · Falla X"), factor("slope", "bajo"), factor("soft-soil", "bajo")]);

describe("veredicto de construcción", () => {
  it("pide el tipo de obra antes de responder", () => {
    expect(constructionVerdict(calm, "unspecified").id).toBe("pendiente");
  });
  it("clasifica el peligro del sitio", () => {
    expect([siteHazard(calm), siteHazard(moderate), siteHazard(high), siteHazard(onFault)]).toEqual(["bajo", "moderado", "alto", "muy-alto"]);
  });
  it.each([
    [calm, "home", "si"], [calm, "essential", "si-condiciones"],
    [moderate, "home2", "si-condiciones"], [moderate, "building", "especializado"],
    [high, "home", "especializado"], [high, "tower", "no-recomendable"],
    [onFault, "home", "especializado"], [onFault, "building", "no-recomendable"],
  ] as const)("peligro %#: %s → %s", (s, project, expected) => {
    expect(constructionVerdict(s, project).id).toBe(expected);
  });
  it("siempre dice qué hacer, empezando por la falla si está muy cerca", () => {
    const v = constructionVerdict(onFault, "home");
    expect(v.mustDo[0]).toMatch(/geólogo/);
    expect(v.mustDo.some((s) => /geotécnico/.test(s))).toBe(true);
    expect(v.dangers[0]!.title).toBe("Falla muy cerca");
    expect(v.avoid.length).toBeGreaterThan(0);
  });
  it("si no es recomendable, propone alternativas en lugar de cómo construir", () => {
    expect(constructionVerdict(high, "tower").canDo[0]).toMatch(/otra parcela/);
  });
});
