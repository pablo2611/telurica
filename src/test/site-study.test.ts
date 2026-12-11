import { describe, expect, it } from "vitest";
import { coastDistanceKm } from "@/features/seismic/geo";
import { estimateIntensity, mmiLabel, recommendedStudies, siteStudy, studyLevel, type SiteFactor } from "@/features/terrain/site-study";
import type { SiteHistoryPayload } from "@/features/terrain/site-history.functions";

const history = (events: SiteHistoryPayload["events"]): SiteHistoryPayload => ({
  events, generatedAt: "2026-12-05T00:00:00.000Z", truncated: false,
  query: { since: "1960-01-01", radiusKm: 150, minMagnitude: 4.5, limit: 800, latitude: 7.6, longitude: -80.7, url: "https://earthquake.usgs.gov" },
});
const quake = (id: string, magnitude: number, latitude: number, longitude: number, depthKm = 10, year = 2026) => ({
  id, magnitude, magnitudeType: "mww", occurredAtUtc: `${year}-10-09T17:56:05.000Z`, latitude, longitude, depthKm, place: null, url: `https://earthquake.usgs.gov/earthquakes/eventpage/${id}`,
});

describe("Intensidad estimada (Allen, Wald y Worden 2012, Rhypo)", () => {
  it("reproduce el orden de magnitud observado en el terremoto de Tonosí (USGS MMI 8.1)", () => {
    expect(estimateIntensity(7.7, 5, 10).mmi).toBeCloseTo(8.2, 1);
  });
  it("disminuye con la distancia y aumenta con la magnitud", () => {
    const near = estimateIntensity(6, 10, 10).mmi, far = estimateIntensity(6, 120, 10).mmi;
    expect(near).toBeGreaterThan(far);
    expect(estimateIntensity(7, 50, 10).mmi).toBeGreaterThan(estimateIntensity(5, 50, 10).mmi);
    expect(estimateIntensity(4.5, 100, 10).mmi).toBeCloseTo(2.1, 1);
  });
  it("traduce a la escala de Mercalli de ShakeMap", () => {
    expect(mmiLabel(8.1).roman).toBe("VIII");
    expect(mmiLabel(5.6).shaking).toBe("Fuerte");
    expect(mmiLabel(2).roman).toBe("II–III");
  });
});

describe("Pre-diagnóstico del sitio", () => {
  const tonosi = { latitude: 7.6, longitude: -80.7 };
  const reading = { elevation: 120, slopeDegrees: 4, slopePercent: 7, sampleSpanMeters: 300, sampledAt: "2026-12-05T00:00:00.000Z" };

  it("marca estudio ampliado junto a la secuencia de Tonosí", () => {
    const study = siteStudy(tonosi, reading, history([quake("a", 7.7, 7.607, -80.757), quake("b", 6.6, 7.676, -81.45), quake("c", 6.1, 7.71, -81.47)]), "building");
    expect(study.level).toBe("ampliado");
    expect(study.shaking?.max?.mmi).toBeGreaterThan(7.5);
    expect(study.factors.find((f) => f.id === "shaking")?.level).toBe("alto");
    expect(study.studies.map((s) => s.id)).toContain("vs30");
    expect(study.studies[0]?.priority).toBe("prioritario");
  });

  it("no inventa datos: sin historial ni topografía queda incompleto", () => {
    const study = siteStudy(tonosi, null, null, "home");
    expect(study.factors.find((f) => f.id === "shaking")?.level).toBe("sin-dato");
    expect(["incompleto", "ampliado", "reforzado"]).toContain(study.level);
    expect(study.studies.some((s) => s.id === "geotech")).toBe(true);
    expect(study.studies.some((s) => s.id === "structural")).toBe(true);
  });

  it("ordena los estudios: prioritarios primero", () => {
    const factors: SiteFactor[] = [
      { id: "slope", label: "", level: "alto", value: "", why: "", source: "" },
      { id: "soft-soil", label: "", level: "moderado", value: "", why: "", source: "" },
    ];
    const studies = recommendedStudies(factors, "home");
    expect(studies[0]?.id).toBe("slope");
    expect(studyLevel(factors)).toBe("ampliado");
  });

  it("nivel estándar cuando todos los factores son bajos", () => {
    const low: SiteFactor[] = ["shaking", "frequency", "fault", "slope", "soft-soil"].map((id) => ({ id, label: "", level: "bajo", value: "", why: "", source: "" }));
    expect(studyLevel(low)).toBe("estandar");
  });
});

describe("Distancia a la costa", () => {
  it("es corta en la Ciudad de Panamá y larga en Boquete", () => {
    expect(coastDistanceKm(-79.518, 8.985)).toBeLessThan(5);
    expect(coastDistanceKm(-82.432, 8.777)).toBeGreaterThan(20);
  });
  it("no confunde la frontera terrestre con costa (Paso Canoas)", () => {
    expect(coastDistanceKm(-82.84, 8.53)).toBeGreaterThan(8);
  });
});


describe("Model estimates are not recurrence forecasts", () => {
  it("does not expose a recurrence interval from one modeled event", () => {
    const study = siteStudy({ latitude: 7.6, longitude: -80.7 }, null, history([quake("one", 7, 7.6, -80.7)]), "home");
    expect(study.shaking).not.toHaveProperty("damagingEveryYears");
    expect(study.factors.find(f => f.id === "frequency")?.why).toContain("no de daños observados");
  });
});


describe("Project and coastal screening across Panama", () => {
  it.each([
    { latitude: 8.636826, longitude: -79.715282 },
    { latitude: 9.35, longitude: -79.9 },
    { latitude: 8.28, longitude: -82.86 },
    { latitude: 9.34, longitude: -82.24 },
    { latitude: 8.777, longitude: -82.432 },
  ])("never assigns standard review to an essential project at %j", point => {
    const s = siteStudy(point, readingForTest(), history([]), "essential");
    expect(s.level).toBe("ampliado");
    expect(s.levelInfo.label).toBe("Revisión especializada");
    expect(s.factors.find(f => f.id === "soft-soil")?.level).toBe("sin-dato");
  });
  it("adds coastal checks at Punta Chame without asserting sandy soil", () => {
    const s = siteStudy({ latitude: 8.636826, longitude: -79.715282 }, readingForTest(), history([]), "essential");
    expect(s.studies.some(item => item.id === "coastal")).toBe(true);
    expect(s.studies.find(item => item.id === "coastal")?.detail).toContain("no determina si hay arena");
  });
});
function readingForTest() { return { elevation: 3, slopeDegrees: 1, slopePercent: 1.7, sampleSpanMeters: 300, sampledAt: "2026-12-11T08:00:00Z" }; }
