import { it, expect } from "vitest";
import { fmtTime, fmtDateTime, dayKey } from "@/features/seismic/format";
it("formats midnight, noon and afternoon in Panama without changing internal dates", () => {
  expect(fmtTime("2026-12-09T05:00:00Z")).toBe("12:00 a. m.");
  expect(fmtTime("2026-12-09T17:00:00Z")).toBe("12:00 p. m.");
  expect(fmtTime("2026-12-09T22:49:05Z", true)).toBe("5:49:05 p. m.");
  expect(fmtDateTime("2026-12-10T02:00:00Z")).toBe("09/12/2026 9:00 p. m.");
  expect(dayKey("2026-12-10T02:00:00Z")).toBe("2026-12-09");
});
