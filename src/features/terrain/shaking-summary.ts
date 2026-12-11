import type { ShakingRow } from "./site-study";

/** Keep the current decade, empty periods and each event exactly once. */
export function shakingDecades(rows: readonly ShakingRow[], endYear: number) {
  const buckets = Array.from({ length: Math.max(0, Math.floor((endYear - 1960) / 10) + 1) }, (_, i) => ({ start: 1960 + i * 10, end: Math.min(1969 + i * 10, endYear), count: 0, strongest: null as ShakingRow | null }));
  for (const row of rows) {
    const year = new Date(row.event.occurredAtUtc).getUTCFullYear();
    if (!Number.isFinite(year) || year < 1960 || year > endYear || !Number.isFinite(row.mmi)) continue;
    const bucket = buckets[Math.floor((year - 1960) / 10)]!;
    bucket.count++;
    if (!bucket.strongest || row.mmi > bucket.strongest.mmi || (row.mmi === bucket.strongest.mmi && row.event.occurredAtUtc > bucket.strongest.event.occurredAtUtc)) bucket.strongest = row;
  }
  return buckets;
}
