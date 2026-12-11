import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { buildingGuide, BUILDING_REFERENCES } from "@/features/terrain/building-guide";
import { CONSTRUCTION_USE_IDS } from "@/features/terrain/construction";
import { TerrainBuildPlan } from "@/components/map/TerrainBuildPlan";
afterEach(cleanup);
describe("building preparation guide without invented approvals", () => {
  it("keeps environmental applicability and local jurisdiction unresolved for every project", () => {
    for (const project of CONSTRUCTION_USE_IDS) {
      const guide = buildingGuide(project);
      expect(guide.steps).toHaveLength(5);
      expect(guide.jurisdiction).toContain("no está verificado");
      expect(guide.steps.find(step => step.id === "environment")?.rule).toContain("por confirmar");
      expect(guide.limits).toContain("No se calculan categorías ambientales");
    }
    expect(buildingGuide("home").focus).not.toBe(buildingGuide("business").focus);
    expect(BUILDING_REFERENCES.some(reference => reference.title.includes("4 de 28 de mayo de 2026"))).toBe(true);
  });
  it("shows five visual steps, hides the detail initially and leaves references on the documentation page", () => {
    render(<TerrainBuildPlan project="home" />);
    expect(screen.getAllByRole("listitem")).toHaveLength(5);
    expect(screen.queryByRole("link")).toBeNull();
    const button = screen.getByRole("button", { name: /Revisión ambiental/ });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("region", { name: "Aclara la revisión ambiental" })).toBeNull();
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    const region = screen.getByRole("region", { name: "Aclara la revisión ambiental" });
    expect(region.textContent).toContain("Decreto Ejecutivo 4 de 2026");
    expect(region.textContent).toContain("No se asigna un estudio ni una categoría");
  });
});
