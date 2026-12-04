import { describe, expect, it } from "vitest";
import { FAULTS } from "@/data/tectonics";
import { FAULT_RESEARCH, FAULT_STUDIES, faultResearchContext } from "@/data/fault-research";
import { nearestRegionalFault } from "@/features/terrain/assessment";

describe("fault research provenance", () => {
  it("covers every mapped cortical fault without inventing a last-rupture date", () => {
    expect(FAULT_RESEARCH.map(item => item.faultId).sort()).toEqual(FAULTS.filter(item => item.k === "cortical").map(item => item.id).sort());
    expect(faultResearchContext("not-a-fault")).toBeNull();
    for (const id of ["burica", "sambu"]) {
      const context = faultResearchContext(id)!;
      expect(context.studies).toEqual([]);
      expect(context.lastMovement).toContain("No se ha incorporado una datación verificada");
    }
  });
  it("retains conflicting evidence and conditional recurrence instead of a countdown", () => {
    const nearest = nearestRegionalFault({ latitude: 9.03, longitude: -79.6 })!;
    const pm = faultResearchContext(nearest.id)!;
    expect(pm.faultId).toBe("pm");
    expect(pm.sources).toContainEqual(FAULT_STUDIES.egu2026);
    expect(pm.uncertainty).toContain("cuestiona");
    const gatun = faultResearchContext("gatun")!;
    expect(gatun.recurrence).toContain("225");
    expect(gatun.recurrence).toContain("condicionado");
    expect(gatun.uncertainty).toContain("No se suma");
    for (const item of FAULT_RESEARCH) {
      expect(faultResearchContext(item.faultId)!.forecast).toContain("No hay fecha pronosticable");
    }
  });
});
