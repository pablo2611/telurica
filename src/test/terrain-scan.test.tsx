import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TerrainScanProgress } from "@/components/map/TerrainScanProgress";
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => setTimeout(() => callback(0), 16));
  vi.stubGlobal("cancelAnimationFrame", (id: number) => clearTimeout(id));
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });
const value = () => screen.getByRole("progressbar").getAttribute("value");
it("starts at zero, waits for actual stages, and resets for the next selection", () => {
  const { rerender } = render(<TerrainScanProgress key="a" relief={false} history={false} catalog={false} failed={false} />);
  expect(value()).toBe("0"); act(() => vi.advanceTimersByTime(40)); expect(value()).toBe("25");
  rerender(<TerrainScanProgress key="a" relief history={false} catalog failed={false} />);
  act(() => vi.advanceTimersByTime(40)); expect(value()).toBe("75");
  act(() => vi.advanceTimersByTime(10000)); expect(value()).toBe("75");
  rerender(<TerrainScanProgress key="a" relief history catalog failed={false} />);
  act(() => vi.advanceTimersByTime(40)); expect(value()).toBe("100");
  act(() => vi.advanceTimersByTime(80)); expect(screen.queryByRole("progressbar")).toBeNull();
  rerender(<TerrainScanProgress key="b" relief={false} history={false} catalog={false} failed={false} />);
  expect(value()).toBe("0");
});
it("distinguishes finished requests from missing data and safety", () => {
  render(<TerrainScanProgress relief history catalog failed />);
  act(() => vi.advanceTimersByTime(40));
  expect(value()).toBe("100");
  expect(screen.getByRole("status").textContent).toContain("datos faltantes");
  expect(screen.getByText(/no seguridad del terreno/)).toBeTruthy();
});

it("dismisses a cached complete scan promptly without waiting through artificial stages", () => {
  render(<TerrainScanProgress relief history catalog failed={false} />);
  act(() => vi.advanceTimersByTime(16)); expect(value()).toBe("100");
  act(() => vi.advanceTimersByTime(80)); expect(screen.queryByRole("progressbar")).toBeNull();
});
