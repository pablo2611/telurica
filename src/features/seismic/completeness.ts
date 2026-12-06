import type { SeismicPayload } from "./types";

const PRIMARY = ["usgs", "emsc"] as const;
const LABEL: Record<(typeof PRIMARY)[number], string> = { usgs: "USGS", emsc: "EMSC" };

/** Agencias principales sin datos en esta respuesta (ni actuales ni de respaldo). */
export function missingSources(data: SeismicPayload | undefined): string[] {
  if (!data) return [];
  return PRIMARY.filter((id) => {
    const s = data.sources.find((x) => x.id === id);
    return !s || (s.state !== "operativa" && s.state !== "con_retraso");
  }).map((id) => LABEL[id]);
}

/** Agencias que respondieron con datos de respaldo (respuesta anterior por demora). */
export function staleSources(data: SeismicPayload | undefined): { name: string; note: string; since: string | null }[] {
  if (!data) return [];
  return PRIMARY.flatMap((id) => {
    const s = data.sources.find((x) => x.id === id);
    return s?.note ? [{ name: LABEL[id], note: s.note, since: s.staleSince ?? null }] : [];
  });
}

export const isPartial = (data: SeismicPayload | undefined) => missingSources(data).length > 0;
