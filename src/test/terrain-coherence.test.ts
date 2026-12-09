import { expect, it } from "vitest";
import { siteStudy } from "@/features/terrain/site-study";
import { constructionVerdict } from "@/features/terrain/verdict";
import { SITE_HISTORY, type SiteHistoryPayload } from "@/features/terrain/site-history.functions";
import { CONSTRUCTION_USE_IDS } from "@/features/terrain/construction";
const points = [{ latitude: 8.636826, longitude: -79.715282 }, { latitude: 8.636697, longitude: -79.716532 }];
const history: SiteHistoryPayload = { events: [], generatedAt: "2026-12-09T12:00:00Z", query: { ...SITE_HISTORY, latitude: 8.65, longitude: -79.7, url: "https://earthquake.usgs.gov/" }, truncated: false };
it("does not infer coastal soil or opposite construction permissions at 7 and 9 m elevation", () => {
  const studies = points.map((point, i) => siteStudy(point, { elevation: i ? 9 : 7, slopeDegrees: i ? 1 : 0, slopePercent: i ? 1.7 : 0, sampleSpanMeters: 300, sampledAt: history.generatedAt }, history, "home"));
  for (const s of studies) {
    expect(s.factors.find(f => f.id === "soft-soil")?.level).toBe("sin-dato");
    for (const project of CONSTRUCTION_USE_IDS.filter(id => id !== "unspecified")) {
      const result = constructionVerdict(s, project);
      expect(result.title).toBe("Aptitud para construir: sin determinar");
      expect(result.hazard).toBeNull();
      expect(result.id).not.toBe("si");
      expect(result.mustDo.length).toBeGreaterThan(0);
    }
  }
  expect(studies[0]!.level).toBe(studies[1]!.level);
});
it("does not classify unknown soil as low on higher or steeper ground either", () => {
  const s = siteStudy(points[0]!, { elevation: 120, slopeDegrees: 15, slopePercent: 27, sampleSpanMeters: 300, sampledAt: history.generatedAt }, history, "building");
  expect(s.factors.find(f => f.id === "soft-soil")?.level).toBe("sin-dato");
  expect(constructionVerdict(s, "building").id).toBe("pendiente");
});
