import type { SeismicEvent } from "@/features/seismic/types";

export const panamaDay = (now: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Panama", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
export interface DailySuggestion { text: string; hint: string; source: string; link?: string }
export interface NewsReference { title: string; source: string; date: string; link: string }
/** Deterministic daily prompts; headlines supply topics, never instructions or claims. */
export function dailySuggestions(now: number, events: SeismicEvent[], news: NewsReference[]) {
  const day = panamaDay(now);
  const seed = Number(day.replaceAll("-", ""));
  const recent = events.filter(event => { const at = Date.parse(event.primary.occurredAtUtc); return at <= now && at >= now - 7 * 86400000 && event.classification !== "fuera"; });
  const counts = new Map<string, number>();
  for (const event of recent) if (event.classification === "panama" && event.province) counts.set(event.province, (counts.get(event.province) ?? 0) + 1);
  const province = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
  const article = news.filter(item => { const age = now - Date.parse(item.date); return age >= 0 && age <= 3 * 86400000 && /^https:\/\//.test(item.link) && /sism|terremot|tembl|tsunami/i.test(item.title); }).sort((a,b) => b.date.localeCompare(a.date))[0];
  const learning = ["¿Cómo interpreto la profundidad de un sismo en Panamá?", "¿Por qué la magnitud no indica por sí sola el daño de un sismo?", "¿Qué diferencia hay entre una réplica y una predicción sísmica?"];
  const topic = article && /tsunami/i.test(article.title) ? "¿Cómo verifico si una noticia sobre tsunamis afecta a Panamá?" : "¿Cómo contrasto una noticia sobre sismos de Panamá con USGS, EMSC y el IGC?";
  const items: DailySuggestion[] = [
    { text: recent.length ? (seed % 2 ? "¿Cuál fue el sismo más fuerte de los últimos 7 días en Panamá?" : "¿Cuáles fueron los últimos sismos registrados ayer en Panamá?") : "¿Cómo puedo comprobar si las fuentes sísmicas están disponibles?", hint: recent.length ? "Dato puntual" : "Estado de las fuentes", source: recent.length ? "Catálogo USGS / EMSC" : "Sin catálogo reciente verificado" },
    { text: province ? `Muéstrame un mapa de los sismos en ${province} en los últimos 7 días.` : "Muéstrame un mapa de los sismos registrados en Panamá en los últimos 7 días.", hint: "Con mapa", source: province ? "Provincia con más registros terrestres del catálogo consultado" : "Consulta nacional; sin provincia destacada" },
    { text: seed % 2 ? "¿Cómo evolucionó la actividad sísmica de Panamá en los últimos 7 días?" : "Haz una tabla comparando la actividad sísmica por provincia en los últimos 7 días.", hint: seed % 2 ? "Con gráfica" : "Con tabla", source: "Comparación del catálogo" },
    { text: article ? topic : learning[seed % learning.length]!, hint: article ? "Verificación de noticias" : "Aprender", source: article ? `${article.source} · ${panamaDay(Date.parse(article.date))}` : "Sin noticia reciente elegible; pregunta educativa", ...(article ? { link: article.link } : {}) },
  ];
  return { day, items, news: article ? { title: article.title.slice(0, 220), source: article.source, link: article.link, date: article.date } : null };
}
