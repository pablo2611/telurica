import { createServerFn } from "@tanstack/react-start";
import { getSeismicData } from "@/features/seismic/seismic.functions";
import { getHeadlines } from "@/features/seismic/news.functions";
import { dailySuggestions, panamaDay } from "./suggestions";

let cached: { day: string; until: number; promise: Promise<ReturnType<typeof dailySuggestions>> } | undefined;
export const getDailySuggestions = createServerFn({ method: "GET" }).handler(() => {
  const now = Date.now(), day = panamaDay(now);
  if (cached?.day === day && cached.until > now) return cached.promise;
  const promise = Promise.allSettled([
    getSeismicData({ data: { start: new Date(now - 7 * 86400000).toISOString(), end: new Date(now).toISOString() } }),
    getHeadlines(),
  ]).then(([catalog, news]) => {
    const valid = catalog.status === "fulfilled" && now - Date.parse(catalog.value.generatedAt) <= 20 * 60000 && catalog.value.sources.some(source => ["usgs", "emsc"].includes(source.id) && ["operativa", "con_retraso"].includes(source.state));
    if (!valid || news.status === "rejected") { if (cached?.promise === promise) cached.until = now + 15 * 60000; }
    return dailySuggestions(now, valid && catalog.status === "fulfilled" ? catalog.value.events : [], news.status === "fulfilled" ? news.value : []);
  });
  cached = { day, until: now + 24 * 3600000, promise };
  return promise;
});
