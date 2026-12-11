import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ShakingHistoryChart } from "@/components/map/TerrainVisuals";
import { TerrainVerdict } from "@/components/map/TerrainVerdict";
import { siteStudy } from "@/features/terrain/site-study";
import { constructionVerdict } from "@/features/terrain/verdict";
import { shakingDecades } from "@/features/terrain/shaking-summary";
import { SITE_HISTORY, type SiteHistoryPayload } from "@/features/terrain/site-history.functions";
const point = { latitude: 8.636826, longitude: -79.715282 };
const history: SiteHistoryPayload = { generatedAt: "2026-12-11T08:00:00Z", truncated: false, query: { ...SITE_HISTORY, ...point, url: "https://earthquake.usgs.gov/" }, events: [
  { id: "old", magnitude: 5, magnitudeType: null, occurredAtUtc: "1965-01-01T12:00:00Z", ...point, depthKm: 10, place: null, url: "https://earthquake.usgs.gov/" },
  { id: "recent", magnitude: 7, magnitudeType: null, occurredAtUtc: "2026-12-10T12:00:00Z", ...point, depthKm: 10, place: null, url: "https://earthquake.usgs.gov/" },
] };
const study = siteStudy(point, null, history, "essential");
afterEach(cleanup);
it("shows readable periods, intensity names and the current year without overlapping dots", () => {
  render(<ShakingHistoryChart study={study} loading={false} />);
  expect(screen.getByRole("table")).toBeVisible();
  expect(screen.getByRole("rowheader", { name: /2020–26/ })).toBeVisible();
  expect(screen.getByText(/10.12.2026/)).toBeVisible();
  expect(screen.getByText(/no daños medidos/)).toBeVisible();
  expect(document.querySelector("canvas")).toBeNull();
  const periods = shakingDecades(study.shaking!.rows, 2026);
  expect(periods.reduce((sum, decade) => sum + decade.count, 0)).toBe(2);
  expect(periods[1]!.strongest).toBeNull();
  expect(periods.at(-1)!.strongest?.event.id).toBe("recent");
});
it("keeps unavailable history distinct from an empty catalog", () => {
  const view = render(<ShakingHistoryChart study={null} loading={false} />);
  expect(screen.getByText(/Histórico no disponible/)).toBeVisible();
  expect(screen.queryByRole("table")).toBeNull();
  view.rerender(<ShakingHistoryChart study={siteStudy(point, null, { ...history, events: [] }, "home")} loading={false} />);
  expect(screen.getByText(/no contiene eventos/)).toBeVisible();
});
it("keeps conditions permanently visible even with incomplete measurements and compact layout", () => {
  render(<TerrainVerdict verdict={constructionVerdict(study, "essential")} project="essential" onProject={vi.fn()} onReview={vi.fn()} compact />);
  const heading = screen.getByRole("heading", { name: "Condiciones y próximos estudios", exact: true });
  expect(heading.closest("details")).toBeNull();
  fireEvent.click(heading);
  expect(screen.getByRole("heading", { name: "Qué debes hacer, en orden" })).toBeVisible();
  expect(screen.getByText(/Verificar el perfil de suelo/)).toBeVisible();
});
