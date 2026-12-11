import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { FAULTS } from "@/data/tectonics";
import { TECTONIC_EVIDENCE } from "@/data/tectonic-media";
import { FaultMedia, MotionDemo } from "@/components/tectonics/TectonicVisuals";
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
it("has a trace-specific reference for every land fault and never invents a field photo", () => {
  for (const fault of FAULTS.filter(item => item.k === "cortical")) {
    const evidence = TECTONIC_EVIDENCE[fault.id];
    expect(evidence).toBeDefined(); expect(new URL(evidence!.studyUrl).protocol).toBe("https:");
    if (evidence!.photo) expect(new URL(evidence!.photo.sourceUrl).protocol).toBe("https:");
  }
  expect(Object.entries(TECTONIC_EVIDENCE).filter(([, item]) => item.photo).map(([id]) => id).sort()).toEqual(["as", "pm"]);
});
it("falls back to a labeled schematic when a publisher image fails", () => {
  const fault = FAULTS.find(item => item.id === "pm")!;
  render(<FaultMedia fault={fault} />);
  expect(screen.getByRole("link", { name: /Eldon Gath/ })).toHaveAttribute("href", TECTONIC_EVIDENCE["pm"]!.photo!.sourceUrl);
  fireEvent.error(screen.getByRole("img", { name: /Elise Weldon/ }));
  expect(screen.queryByRole("img", { name: /Elise Weldon/ })).toBeNull();
  expect(screen.getByRole("img", { name: /no es una fotografía/ })).toBeVisible();
  expect(screen.getByText(/La foto no está disponible/)).toBeVisible();
});
it("shows an honest schematic for a fault without a verified field image", () => {
  render(<FaultMedia fault={FAULTS.find(item => item.id === "sambu")!} />);
  expect(screen.getByRole("img", { name: /Sambú.*no es una fotografía/ })).toBeVisible();
  expect(document.querySelector("img")).toBeNull();
});
it("starts stationary and allows a user to start, pause and change the simulation", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal("IntersectionObserver", class { constructor(private callback: (entries: { isIntersecting: boolean }[]) => void) {} observe() { this.callback([{ isIntersecting: true }]); } disconnect() {} });
  render(<MotionDemo />);
  const figure = document.querySelector("figure")!;
  expect(figure).toHaveAttribute("data-playing", "false");
  fireEvent.click(screen.getByRole("button", { name: "Simular sismo y réplicas" }));
  expect(figure).toHaveAttribute("data-playing", "true");
  fireEvent.click(screen.getByRole("button", { name: "Pausar simulación" }));
  expect(figure).toHaveAttribute("data-playing", "false");
  fireEvent.click(screen.getByRole("button", { name: "Compresión" }));
  expect(figure).toHaveAttribute("data-mode", "compression");
  expect(figure).toHaveAttribute("data-playing", "false");
});
it("offers readable manual stages instead of shaking for reduced motion", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  render(<MotionDemo />);
  fireEvent.click(screen.getByRole("button", { name: "Ver secuencia por pasos" }));
  fireEvent.click(screen.getByRole("button", { name: "Siguiente etapa" }));
  expect(screen.getByRole("status")).toHaveTextContent(/Se supera la resistencia/);
  expect(document.querySelector("figure")).toHaveAttribute("data-playing", "false");
});

it("recovers images that already failed before hydration attaches handlers", () => {
  vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
  vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(0);
  render(<FaultMedia fault={FAULTS.find(item => item.id === "pm")!} />);
  expect(document.querySelector("img")).toBeNull();
  expect(screen.getByText(/La foto no está disponible/)).toBeVisible();
});
