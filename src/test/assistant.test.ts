import { afterEach, describe, expect, it, vi } from "vitest";
import { assistantInput, isSeismicQuestion } from "@/features/assistant/contract";
import { isConfigured } from "@/features/assistant/runtime.server";
import { getSeismicData, getTsunamiBulletins } from "@/features/seismic/seismic.functions";
import type { SourceStatus } from "@/features/seismic/types";
import { handleAssistant, assistantStatus } from "@/features/assistant/chat.server";

import { loadGroundContext } from "@/features/terrain/ground-context.functions";
import { GROUND_SOURCE } from "@/features/terrain/ground-context";
vi.mock("@/features/terrain/ground-context.functions", () => ({ loadGroundContext: vi.fn() }));

vi.mock("@/features/seismic/seismic.functions", () => ({
  getSeismicData: vi.fn(), getTsunamiBulletins: vi.fn(),
}));

function request(value: unknown, origin = "https://telurica.vercel.app") {
  return new Request("https://telurica.vercel.app/api/chat", {
    method: "POST", headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify(value),
  });
}

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetAllMocks(); vi.restoreAllMocks(); });

describe("Savia security boundaries", () => {
  it("accepts a bounded question and rejects extra fields or arbitrary periods", () => {
    expect(assistantInput.safeParse({ question: "Actividad sísmica de Panamá", period: "7d" }).success).toBe(true);
    expect(assistantInput.safeParse({ question: "x".repeat(12001), period: "7d" }).success).toBe(false);
    expect(assistantInput.safeParse({ question: "Actividad sísmica de Panamá", period: "999d" }).success).toBe(false);
    expect(assistantInput.safeParse({ question: "Actividad sísmica de Panamá", period: "7d", apiKey: "override" }).success).toBe(false);
    expect(isSeismicQuestion("Escribe un poema de videojuegos")).toBe(false);
  });

  it("rejects a foreign or missing origin before any outgoing request", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect((await handleAssistant(request({}, "https://attacker.example"))).status).toBe(403);
    const noOrigin = new Request("https://telurica.vercel.app/api/chat", { method: "POST", body: "{}" });
    expect((await handleAssistant(noOrigin)).status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("caps actual body size even when content-length is absent", async () => {
    const response = await handleAssistant(request({ question: "Panamá " + "x".repeat(70000), period: "7d" }));
    expect(response.status).toBe(413);
  });

  it("does not require a quota store to enable inference", () => {
    vi.stubEnv("SAVIA_ENABLED", "true");
    vi.stubEnv("NVIDIA_API_KEY", "test-secret");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    expect(isConfigured()).toBe(true);
    vi.stubEnv("SAVIA_ENABLED", "false");
    expect(isConfigured()).toBe(false);
  });

  it("rejects off-topic messages locally", async () => {
    expect((await handleAssistant(request({ question: "Escribe un poema de videojuegos", period: "7d" }))).status).toBe(422);
  });

});

describe("Savia grounded response", () => {
  function configure(providerContent: string) {
    vi.mocked(loadGroundContext).mockRejectedValue(new Error("Regional source unavailable in fixture"));
    vi.stubEnv("SAVIA_ENABLED", "true");
    vi.stubEnv("NVIDIA_API_KEY", "test-secret-never-send-to-browser");
    vi.stubEnv("SAVIA_HASH_SECRET", "test-hmac-secret-at-least-32-characters");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.example");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test-redis-token");
    const source: SourceStatus = {
      id: "usgs", name: "USGS", url: "https://earthquake.usgs.gov/",
      serviceType: "API", method: "HTTP", state: "operativa", lastAttemptAt: null,
      lastSuccessAt: null, durationMs: 10, received: 0, error: null,
    };
    vi.mocked(getSeismicData).mockResolvedValue({
      events: [], excludedOutside: 0, sources: [source], generatedAt: "2026-11-23T12:00:00.000Z",
      range: { start: "2026-11-16T12:00:00.000Z", end: "2026-11-23T12:00:00.000Z" },
    });
    vi.mocked(getTsunamiBulletins).mockResolvedValue({ bulletins: [], source: { ...source, id: "noaa", name: "NOAA" } });
    const fetch = vi.fn(async (url: string, init: RequestInit) => {
      if (url === "https://redis.example") {
        const command = JSON.parse(init.body as string);
        return Response.json({ result: command[0] === "GET" ? null : 1 });
      }
      expect(url).toBe("https://integrate.api.nvidia.com/v1/chat/completions");
      const body = JSON.parse(init.body as string);
      expect(body.max_tokens).toBe(1500);
      expect(body.chat_template_kwargs.enable_thinking).toBe(false);
      expect(body.messages).toHaveLength(2);
      expect(body.messages[1].content).not.toContain("test-secret-never-send-to-browser");
      return Response.json({ choices: [{ message: { content: providerContent } }] });
    });
    vi.stubGlobal("fetch", fetch);
    const r = request({ question: "Resume los sismos de Panamá esta semana", period: "7d" });
    r.headers.set("x-vercel-forwarded-for", "1.2.3.4");
    return { r, fetch, source };
  }

  it("returns authoritative counters and sources with bounded inference and no secrets", async () => {
    const { r, fetch } = configure(JSON.stringify({ answer: "Sin registros en el período consultado.", inScope: true }));
    const response = await handleAssistant(r);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.total).toBe(0);
    expect(body.sources.map((source: { name: string }) => source.name)).toEqual(["USGS", "NOAA"]);
    expect(JSON.stringify(body)).not.toContain("test-secret");
    expect(fetch.mock.calls.filter(([url]) => url.includes("nvidia"))).toHaveLength(1);
  });

  it("allows repeated questions without personal, minute or daily quotas", async () => {
    const { fetch } = configure(JSON.stringify({ answer: "El catálogo refleja la actividad observada.", inScope: true }));
    for (let attempt = 0; attempt < 12; attempt++) {
      const response = await handleAssistant(request({ question: "Resume los sismos de Panamá", period: "7d" }));
      expect(response.status).toBe(200);
    }
    expect(fetch.mock.calls.filter(([url]) => url.includes("nvidia"))).toHaveLength(12);
    expect(fetch.mock.calls.some(([, init]) => (init.body as string).includes("EVAL"))).toBe(false);
  });

  it("keeps answering if its optional cache is unavailable", async () => {
    configure(JSON.stringify({ answer: "La gráfica refleja el catálogo.", inScope: true }));
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("KV_REST_API_URL", "");
    expect((await handleAssistant(request({ question: "Resume los sismos de Panamá", period: "7d" }))).status).toBe(200);
  });

  it("streams actual source, inference and presentation phases followed by a result", async () => {
    const { r } = configure(JSON.stringify({ answer: "La gráfica refleja el catálogo.", inScope: true }));
    r.headers.set("Accept", "text/event-stream");
    const response = await handleAssistant(r);
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    const stream = await response.text();
    expect(stream).toContain('"phase":"sources"');
    expect(stream).toContain('"phase":"analyzing"');
    expect(stream).toContain('"phase":"presenting"');
    expect(stream).toContain('"type":"result"');
    expect(stream).not.toContain("test-secret-never-send-to-browser");
  });

  it("pairs requested tables with a genuine model response", async () => {
    const { fetch } = configure(JSON.stringify({ answer: "La tabla permite comparar las provincias registradas.", inScope: true }));
    const response = await handleAssistant(request({ question: "Haz una tabla por provincia de Panamá", period: "7d" }));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.presentation.views).toEqual(["table"]);
    expect(body.presentation.tableKind).toBe("provinces");
    expect(body.answer).not.toContain("temporalmente");
    expect(body.mode).toBe("ai");
    expect(fetch.mock.calls.filter(([url]) => url.includes("nvidia"))).toHaveLength(1);
  });

  it("keeps verified sentences and drops only the ones with invented figures", async () => {
    const { r } = configure(JSON.stringify({ answer: "Se registraron 999999 sismos en la selección. La selección no contiene registros.", inScope: true }));
    const response = await handleAssistant(r);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.mode).toBe("ai");
    expect(body.answer).toContain("La selección no contiene registros.");
    expect(body.answer).not.toContain("999999");
    expect(body.facts.length).toBeGreaterThan(0);
  });

  it("repairs one invalid response and never substitutes catalog prose", async () => {
    const { r, fetch } = configure(JSON.stringify({ answer: "El catálogo muestra la actividad registrada.", inScope: true }));
    const original = fetch.getMockImplementation()!;
    let attempts = 0;
    fetch.mockImplementation(async (url, init) => {
      if (url.includes("nvidia") && attempts++ === 0) return Response.json({ choices: [{ message: { content: "invalid JSON" } }] });
      return original(url, init);
    });
    const response = await handleAssistant(r);
    expect(response.status).toBe(200);
    expect((await response.json()).mode).toBe("ai");
    expect(attempts).toBe(2);
  });

  it.each([400, 429, 503])("recovers once from provider HTTP %s without weakening output validation", async status => {
    const { r, fetch } = configure(JSON.stringify({ answer: "La tabla muestra el catálogo observado.", inScope: true }));
    const original = fetch.getMockImplementation()!;
    let attempts = 0;
    fetch.mockImplementation(async (url, init) => {
      if (url.includes("nvidia")) {
        attempts++;
        if (attempts === 1) return Response.json({ error: "provider-only-detail" }, { status });
        expect(JSON.parse(init.body as string).response_format.type).toBe(status === 400 ? "json_object" : "json_schema");
      }
      return original(url, init);
    });
    const response = await handleAssistant(r);
    expect(response.status).toBe(200);
    expect((await response.json()).mode).toBe("ai");
    expect(attempts).toBe(2);
  });

  it("does not repeat invalid credentials or expose upstream response bodies", async () => {
    const { r, fetch } = configure("unused");
    const original = fetch.getMockImplementation()!;
    fetch.mockImplementation(async (url, init) => url.includes("nvidia")
      ? Response.json({ error: "test-secret-provider-body" }, { status: 401 }) : original(url, init));
    const response = await handleAssistant(r);
    expect(response.status).toBe(200);
    const text = await response.text();
    expect(text).not.toContain("test-secret");
    expect(JSON.parse(text).mode).toBe("catalog");
    expect(fetch.mock.calls.filter(([url]) => url.includes("nvidia"))).toHaveLength(1);
  });

  it("respects long provider retry-after without keeping the function running", async () => {
    const { r, fetch } = configure("unused");
    const original = fetch.getMockImplementation()!;
    fetch.mockImplementation(async (url, init) => url.includes("nvidia")
      ? Response.json({}, { status: 429, headers: { "Retry-After": "60" } }) : original(url, init));
    const response = await handleAssistant(r);
    expect(response.status).toBe(200);
    expect((await response.json()).mode).toBe("catalog");
    expect(fetch.mock.calls.filter(([url]) => url.includes("nvidia"))).toHaveLength(1);
  });

  it("repairs unsupported negative claims about tsunami or unreported damage", async () => {
    const { r, fetch } = configure(JSON.stringify({ answer: "La tabla muestra los registros disponibles.", inScope: true }));
    const original = fetch.getMockImplementation()!;
    let attempts = 0;
    fetch.mockImplementation(async (url, init) => {
      if (url.includes("nvidia") && attempts++ === 0) return Response.json({ choices: [{ message: { content: JSON.stringify({ answer: "No se reportaron daños ni alertas de tsunami.", inScope: true }) } }] });
      return original(url, init);
    });
    const response = await handleAssistant(r);
    expect(response.status).toBe(200);
    expect((await response.json()).answer).not.toContain("tsunami");
    expect(attempts).toBe(2);
  });

  it("grounds a terrain analysis in the selected point and filters the server catalog by radius", async () => {
    const { fetch, source } = configure(JSON.stringify({ answer: "La pendiente vecina requiere revisar continuidad del terreno y condiciones del subsuelo.", inScope: true }));
    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-11-23T12:00:00Z"));
    const makeEvent = (id: string, latitude: number, longitude: number) => ({ id, classification: "panama", province: "Panamá", nearestProvince: null, reports: [], receivedAt: "2026-11-22T12:00:00Z", primary: { sourceId: "usgs", externalId: id, magnitude: 3.7, magnitudeType: "Mw", latitude, longitude, depthKm: 10, occurredAtUtc: "2026-11-22T12:00:00Z", updatedAt: "2026-11-22T12:00:00Z", placeReported: "Panamá", reviewStatus: null, author: null, sourceUrl: "https://earthquake.usgs.gov/" } }) as import("@/features/seismic/types").SeismicEvent;
    vi.mocked(getSeismicData).mockResolvedValue({ events: [makeEvent("near", 9.03, -79.6), makeEvent("far", 8.43, -82.43)], excludedOutside: 0, sources: [source], generatedAt: "2026-11-23T12:00:00Z", range: { start: "2026-11-16T12:00:00Z", end: "2026-11-23T12:00:00Z" } });
    vi.mocked(loadGroundContext).mockResolvedValue({ point: { latitude: 9.03, longitude: -79.6 }, status: "available", units: [{ id: 831, formation: "Panamá (f. volc.)", symbol: "TO-PA", period: "Terciario", materials: "Andesita, aglomerado", hydroCode: "B2", hydroDescription: "Unidad regional" }], nearbyUnits: ["Panamá (f. volc.)"], neighborhoodComplete: true, retrievedAt: "2026-11-23T12:00:00Z", source: GROUND_SOURCE, edition: "2025", scale: "1:250.000", geotechnicalVerified: false });
    const terrain = { latitude: 9.03, longitude: -79.6, radiusKm: 25, projectType: "building", reading: { elevation: 80, slopeDegrees: 3, sampleSpanMeters: 300, sampledAt: "2026-11-23T12:00:00Z" }, surroundings: { minSlope: 3, maxSlope: 25, samples: 9 }, landKind: "rural", landSource: "satellite2025" };
    const response = await handleAssistant(request({ question: "Analiza este terreno y sus pendientes vecinas", period: "7d", terrain }));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.total).toBe(1); expect(body.terrainContext.count).toBe(1);
    expect(body.terrainContext.faultName).toContain("Pedro");
    const call = fetch.mock.calls.find(([url]) => url.includes("nvidia"))!;
    const point = JSON.parse(JSON.parse(call[1].body as string).messages[1].content).authoritativeData.terrainPoint;
    expect(point.serverComputed.count).toBe(1);
    expect(point.regionalGround.units[0].formation).toBe("Panamá (f. volc.)");
    expect(point.regionalGround.geotechnicalVerified).toBe(false);
    expect(point.regionalGround.source).toBe(GROUND_SOURCE);
    expect(point.constructionProject.kind).toBe("building");
    expect(point.constructionPath.project).toBe("Edificio de 4 a 10 plantas");
    expect(point.constructionPath.steps.find((step: { id: string }) => step.id === "environment").rule).toContain("2026");
    expect(point.constructionPath.jurisdiction).toContain("no está verificado");
    expect(point.serverComputed.strongestEvent.depthKm).toBe(10);
    expect(point.serverComputed.nearbyFaults).toHaveLength(3);
    expect(point.faultResearch.faultId).toBe("pm");
    expect(point.faultResearch.sources).toHaveLength(2);
    expect(point.faultResearch.uncertainty).toContain("fuente alternativa");
    expect(point.faultResearch.forecast).toContain("No hay fecha pronosticable");
    expect(point.browserReported.surroundings.maxSlope).toBe(25);
    expect(point.browserReported.provenance).toContain("no recalculadas");
    expect(assistantInput.safeParse({ question: "terreno", period: "7d", terrain: { ...terrain, latitude: 60, apiKey: "override" } }).success).toBe(false);
  });

  it("queries yesterday as a complete Panama calendar day", async () => {
    configure(JSON.stringify({ answer: "La tabla muestra los registros de ayer.", inScope: true }));
    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-11-24T16:00:00Z"));
    const response = await handleAssistant(request({ question: "que ultimos sismos ubieron ayer?", period: "7d" }));
    expect(response.status).toBe(200);
    expect(getSeismicData).toHaveBeenCalledWith({ data: { start: "2026-11-23T05:00:00.000Z", end: "2026-11-24T05:00:00.000Z" } });
    const body = await response.json();
    expect(body.range).toEqual({ start: "2026-11-23T05:00:00.000Z", end: "2026-11-24T05:00:00.000Z" });
    expect(body.presentation.views).toContain("table");
    expect(body.periodLabel).toContain("23 de noviembre de 2026");
    expect(body.mode).toBe("ai");
  });

  it("answers terrain questions with explicit methodological sources", async () => {
    configure(JSON.stringify({ answer: "La aptitud constructiva sigue sin determinarse. Solicita geotecnia y revisión de estabilidad y drenaje.", inScope: true }));
    const response = await handleAssistant(request({ question: "¿Qué estudios necesita mi terreno en Panamá antes de construir?", period: "7d" }));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.mode).toBe("ai");
    expect(body.sources.some((source: { name: string }) => source.name.includes("USGS · susceptibilidad"))).toBe(true);
    expect(body.answer).toContain("geotecnia");
  });

  it("never shows unstructured, unsafe or invented provider output; falls back to verified data", async () => {
    const cases = [
      [JSON.stringify({ answer: "Sin datos", inScope: true, tool: "execute" }), "Sin datos"],
      [JSON.stringify({ answer: "Hay 5 boletines y no hay peligro para Panamá.", inScope: true }), "boletines"],
      [JSON.stringify({ answer: "El terreno es seguro para construir.", inScope: true }), "seguro"],
      [JSON.stringify({ answer: "Este terreno tiene un riesgo alto por los sismos cercanos.", inScope: true }), "riesgo alto"],
      [JSON.stringify({ answer: "Se registraron 999999 sismos.", inScope: true }), "999999"],
    ] as const;
    for (const [content, forbidden] of cases) {
      const run = configure(content);
      const response = await handleAssistant(run.r);
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.mode).toBe("catalog");
      expect(body.answer).not.toContain(forbidden);
      expect(body.facts.length).toBeGreaterThan(0);
      expect(run.fetch.mock.calls.filter(([url]) => url.includes("nvidia"))).toHaveLength(2);
    }
    const unrelated = configure(JSON.stringify({ answer: "Tema ajeno", inScope: false }));
    expect((await handleAssistant(unrelated.r)).status).toBe(422);
  });
});
