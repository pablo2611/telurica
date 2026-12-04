import { describe, expect, it } from "vitest";
import { describeSlope } from "@/features/terrain/slope-reading";

describe("everyday explanation of a measured gradient", () => {
  it("converts a slope into an equivalent rise over ten horizontal metres", () => {
    expect(describeSlope(0).riseText).toBe("menos de 5 cm");
    expect(describeSlope(2).riseText).toBe("35 cm");
    expect(describeSlope(45).riseText).toBe("10 m");
  });
  it("distinguishes almost flat from gentle inclines without calling either safe", () => {
    expect(describeSlope(0.7).label).toBe("Casi plano");
    expect(describeSlope(5).label).toBe("Subida suave");
    expect(describeSlope(15).label).toBe("Empinado");
    expect(describeSlope(30).label).toBe("Muy empinado");
  });
});
