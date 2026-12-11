import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { EChart } from "@/components/charts/EChart";
const deferred = vi.hoisted(() => {
 let ready!: () => void;
 const gate = new Promise<void>(resolve => { ready = resolve; });
 const chart = { setOption: vi.fn(), on: vi.fn(), resize: vi.fn(), dispose: vi.fn() };
 return { gate, ready, chart, init: vi.fn(() => chart) };
});
vi.mock("echarts", async () => { await deferred.gate; return { init: deferred.init }; });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it("uses data arriving during library download and keeps updating after initialization", async () => {
 vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
 const initial = { series: [{ type: "bar" as const, data: [0] }] };
 const current = { series: [{ type: "bar" as const, data: [4] }] };
 const next = { series: [{ type: "bar" as const, data: [5] }] };
 const view = render(<EChart option={initial} ariaLabel="Actividad del punto" />);
 view.rerender(<EChart option={current} ariaLabel="Actividad del punto" />);
 await act(async () => { deferred.ready(); await deferred.gate; });
 expect(deferred.init).toHaveBeenCalledTimes(1);
 expect(deferred.chart.setOption).toHaveBeenCalledWith(current);
 view.rerender(<EChart option={next} ariaLabel="Actividad del punto" />);
 expect(deferred.chart.setOption).toHaveBeenLastCalledWith(next, true);
 view.unmount(); expect(deferred.chart.dispose).toHaveBeenCalledTimes(1);
});
