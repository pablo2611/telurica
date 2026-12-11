import { expect, it } from "vitest";
import { elasticResponse, rockFrame, waveFrame } from "@/components/tectonics/rock-physics";

it("holds before rupture and retains a permanent offset after elastic settling", () => {
  expect(elasticResponse(-1)).toBe(0);
  expect(elasticResponse(0)).toBe(0);
  expect(elasticResponse(8)).toBeCloseTo(1, 6);
  expect(rockFrame(1.4, "slip").shift).toBeCloseTo(2);
  const final = rockFrame(8, "slip");
  expect(final.shift).toBeGreaterThan(10);
  expect(final.a[1]).toBeCloseTo(-final.b[1]!);
  expect(final.stage).toBe(4);
});
it("is deterministic at a given time and stable across input extremes", () => {
  for (const mode of ["slip", "compression", "extension"] as const) {
    for (const t of [-1, 0, 1.4, 1.8, 4, 6.2, 8, 10000]) {
      const frame = rockFrame(t, mode);
      expect(frame).toEqual(rockFrame(t, mode));
      expect([...frame.a, ...frame.b].every(Number.isFinite)).toBe(true);
    }
  }
});
it("propagates P faster than S and attenuates waves without a flashing source", () => {
  expect(waveFrame(1, 1.4, "P", 1).opacity).toBe(0);
  expect(waveFrame(2, 1.4, "P", 1).scale).toBeGreaterThan(waveFrame(2, 1.4, "S", 1).scale);
  expect(waveFrame(3, 1.4, "P", 1).opacity).toBeLessThan(waveFrame(2, 1.4, "P", 1).opacity);
  expect(waveFrame(8, 1.4, "P", 1).opacity).toBe(0);
  expect(waveFrame(8, 6.2, "S", .22).opacity).toBe(0);
});
