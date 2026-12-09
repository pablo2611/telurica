import { expect, it } from "vitest";
import { studyLevel, type SiteFactor } from "@/features/terrain/site-study";
const factor = (id: string, level: SiteFactor["level"]): SiteFactor => ({ id, level, label: id, value: "", why: "", source: "" });
it("computes regional study priority without pretending unknown soil is measured", () => {
  const factors = [factor("shaking", "bajo"), factor("frequency", "bajo"), factor("fault", "moderado"), factor("slope", "bajo"), factor("soft-soil", "sin-dato")];
  expect(studyLevel(factors)).toBe("estandar");
  expect(factors.at(-1)?.level).toBe("sin-dato");
  expect(studyLevel([...factors, factor("other", "moderado")])).toBe("reforzado");
  expect(studyLevel([...factors, factor("other", "alto")])).toBe("ampliado");
});
it("does not assign a full regional priority when the core history is unavailable", () => {
  expect(studyLevel([factor("shaking", "sin-dato"), factor("fault", "bajo"), factor("slope", "bajo"), factor("soft-soil", "sin-dato")])).toBe("incompleto");
});
