import { AlertTriangle, ClipboardCheck, ExternalLink, History, Loader2, MessageCircleQuestion, ShieldCheck } from "lucide-react";
import { ENGINEER_QUESTIONS, mmiLabel, type FactorLevel, type SiteStudy } from "@/features/terrain/site-study";
import { fmtNum } from "@/features/seismic/format";
import { cn } from "@/lib/utils";

const LEVEL_STYLE: Record<FactorLevel, { label: string; chip: string; bar: string }> = {
  alto: { label: "Alto", chip: "bg-[#f0614f]/15 text-[#ff8a7a] border-[#f0614f]/40", bar: "bg-[#f0614f]" },
  moderado: { label: "Moderado", chip: "bg-warn/15 text-warn border-warn/40", bar: "bg-warn" },
  bajo: { label: "Bajo", chip: "bg-ok/15 text-ok border-ok/40", bar: "bg-ok" },
  "sin-dato": { label: "Sin dato", chip: "bg-muted/40 text-muted-foreground border-border", bar: "bg-muted-foreground/40" },
};
const PRIORITY_STYLE = {
  prioritario: "bg-[#f0614f]/15 text-[#ff8a7a] border-[#f0614f]/40",
  requerido: "bg-primary/15 text-primary border-primary/40",
  recomendado: "bg-muted/40 text-muted-foreground border-border",
} as const;
const LEVEL_TONE = { ampliado: "text-[#ff8a7a]", reforzado: "text-warn", estandar: "text-ok", incompleto: "text-muted-foreground" } as const;

const year = (iso: string) => new Date(iso).getUTCFullYear();

/** Resumen compacto para la cabecera de Terrenos. */
export function TerrainStudyBanner({ study, loading, onOpen }: { study: SiteStudy | null; loading: boolean; onOpen: () => void }) {
  const max = study?.shaking?.max;
  const fault = study?.factors.find((f) => f.id === "fault");
  return (
    <section className="terrain-construction-answer" aria-labelledby="terrain-answer-title" aria-busy={loading}>
      <div className="min-w-0">
        <span className="terrain-answer-status">Pre-diagnóstico del sitio</span>
        <h2 id="terrain-answer-title">
          {study ? <>Nivel de estudio: <strong className={LEVEL_TONE[study.level]}>{study.levelInfo.label}</strong></> : "Preparando el pre-diagnóstico…"}
        </h2>
        <p>{study ? study.levelInfo.summary : "Consultando el historial sísmico desde 1960 y la topografía del punto."}</p>
        {study && (
          <ul className="mt-3 flex flex-wrap gap-2 text-sm" aria-label="Datos clave">
            <li className="rounded-full border border-hairline bg-background/60 px-3 py-1">Sacudida máx. estimada: <strong>{max ? `${mmiLabel(max.mmi).roman} · ${mmiLabel(max.mmi).shaking}` : loading ? "consultando…" : "sin dato"}</strong></li>
            <li className="rounded-full border border-hairline bg-background/60 px-3 py-1">Falla regional: <strong>{fault?.value.split(" · ")[0] ?? "sin dato"}</strong></li>
            <li className="rounded-full border border-hairline bg-background/60 px-3 py-1">Estudios prioritarios: <strong>{study.studies.filter((s) => s.priority === "prioritario").length}</strong></li>
          </ul>
        )}
        <p className="mt-3 text-xs text-muted-foreground">No es un permiso ni certifica que sea seguro construir: ordena qué estudiar primero y por qué.</p>
      </div>
      <button type="button" onClick={onOpen}>Ver estudio completo</button>
    </section>
  );
}

/** Estudio completo: factores, historial de sacudidas, estudios a pedir y preguntas para el ingeniero. */
export function TerrainSiteStudy({ study, loading, error }: { study: SiteStudy | null; loading: boolean; error: string | null }) {
  if (!study) return null;
  const s = study.shaking;
  return (
    <section className="terrain-site-study space-y-8" aria-labelledby="site-study-title">
      <header className="space-y-2">
        <p className="terrain-kicker"><ClipboardCheck aria-hidden="true" /> Pre-diagnóstico con datos públicos</p>
        <h2 id="site-study-title" className="font-display text-3xl leading-tight sm:text-4xl">
          <span className={LEVEL_TONE[study.level]}>{study.levelInfo.label}</span>
        </h2>
        <p className="max-w-3xl text-base text-muted-foreground">{study.levelInfo.summary}</p>
      </header>

      {/* Factores */}
      <div>
        <h3 className="mb-3 text-lg font-semibold">Qué se observó en este punto</h3>
        <ul className="grid gap-3 md:grid-cols-2">
          {study.factors.map((f) => (
            <li key={f.id} className="relative overflow-hidden rounded-xl border border-hairline bg-surface/70 p-4 pl-5">
              <span className={cn("absolute inset-y-0 left-0 w-1.5", LEVEL_STYLE[f.level].bar)} aria-hidden="true" />
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-sm text-muted-foreground">{f.label}</p>
                <span className={cn("rounded-full border px-2 py-0.5 text-xs font-semibold", LEVEL_STYLE[f.level].chip)}>{LEVEL_STYLE[f.level].label}</span>
              </div>
              <p className="mt-1 text-lg font-semibold leading-snug">{f.value}</p>
              <p className="mt-2 text-sm leading-relaxed">{f.why}</p>
              <p className="mt-2 meta">{f.source}</p>
            </li>
          ))}
        </ul>
      </div>

      {/* Historial */}
      <div>
        <h3 className="mb-1 flex items-center gap-2 text-lg font-semibold"><History className="size-5 text-primary" aria-hidden="true" /> Cómo se ha sacudido este lugar desde 1960</h3>
        <p className="mb-4 text-sm text-muted-foreground">Sismos M ≥ 4.5 a ≤ 150 km (catálogo USGS). La intensidad es una estimación por distancia y magnitud, no una medición en el predio.</p>
        {loading && !s && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden="true" /> Consultando el historial de USGS…</p>}
        {error && !s && <p role="status" className="flex items-start gap-2 text-sm"><AlertTriangle className="mt-0.5 size-4 text-warn" aria-hidden="true" /> {error}. Sin este historial, el nivel de estudio queda incompleto; no significa que no haya sismos.</p>}
        {s && (
          <>
            <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {([
                ["Sismos M ≥ 6 a ≤ 100 km", fmtNum(s.counts.m6in100)],
                ["Sismos M ≥ 5 a ≤ 50 km", fmtNum(s.counts.m5in50)],
                ["Sacudidas estimadas ≥ VI", fmtNum(s.damaging)],
                ["Mayor magnitud a ≤ 150 km", s.strongest ? `M ${s.strongest.event.magnitude.toFixed(1)} · ${year(s.strongest.event.occurredAtUtc)}` : "—"],
              ] as [string, string][]).map(([k, v]) => (
                <div key={k} className="rounded-xl border border-hairline bg-surface/70 p-3">
                  <dt className="text-xs text-muted-foreground">{k}</dt>
                  <dd className="mt-1 font-display text-2xl">{v}</dd>
                </div>
              ))}
            </dl>
            {s.rows.length > 0 ? (
              <div className="savia-table-scroll mt-4" tabIndex={0} role="region" aria-label="Sismos que más sacudieron este punto">
                <table className="savia-table">
                  <caption>Los sismos que más sacudieron este punto (estimación)</caption>
                  <thead><tr><th scope="col">Año</th><th scope="col">Magnitud</th><th scope="col">Distancia</th><th scope="col">Profundidad</th><th scope="col">Intensidad estimada</th><th scope="col">Ficha</th></tr></thead>
                  <tbody>
                    {s.rows.slice(0, 8).map((r) => {
                      const l = mmiLabel(r.mmi);
                      return (
                        <tr key={r.event.id}>
                          <th scope="row">{year(r.event.occurredAtUtc)}</th>
                          <td>M {r.event.magnitude.toFixed(1)}</td>
                          <td>{Math.round(r.distanceKm)} km</td>
                          <td>{r.event.depthKm == null ? "s/d" : `${Math.round(r.event.depthKm)} km`}</td>
                          <td><strong>{l.roman}</strong> · {l.shaking}</td>
                          <td><a href={r.event.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary underline-offset-2 hover:underline">USGS <ExternalLink className="size-3" aria-hidden="true" /></a></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : <p className="mt-4 text-sm text-muted-foreground">Sin sismos M ≥ 4.5 a ≤ 150 km en el catálogo desde 1960. Esto no descarta amenaza: el registro instrumental es corto frente a los ciclos sísmicos.</p>}
            {study.history?.truncated && <p className="mt-2 meta">El catálogo devolvió el máximo de registros; se priorizaron los de mayor magnitud.</p>}
          </>
        )}
      </div>

      {/* Estudios */}
      <div>
        <h3 className="mb-3 flex items-center gap-2 text-lg font-semibold"><ShieldCheck className="size-5 text-primary" aria-hidden="true" /> Estudios que debes pedir</h3>
        <ol className="space-y-3">
          {study.studies.map((item, i) => (
            <li key={item.id} className="rounded-xl border border-hairline bg-surface/70 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                <h4 className="font-semibold">{item.title}</h4>
                <span className={cn("rounded-full border px-2 py-0.5 text-xs font-semibold capitalize", PRIORITY_STYLE[item.priority])}>{item.priority}</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed">{item.detail}</p>
              <p className="mt-1 text-sm text-muted-foreground"><strong className="font-medium text-foreground/80">Por qué aquí:</strong> {item.why}</p>
            </li>
          ))}
        </ol>
      </div>

      {/* Preguntas */}
      <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
        <h3 className="mb-2 flex items-center gap-2 text-lg font-semibold"><MessageCircleQuestion className="size-5 text-primary" aria-hidden="true" /> Preguntas para tu ingeniero o geotecnista</h3>
        <ul className="list-disc space-y-1.5 pl-5 text-sm">{ENGINEER_QUESTIONS.map((q) => <li key={q}>{q}</li>)}</ul>
      </div>

      <details className="terrain-secondary-details">
        <summary>Cómo se calculó y sus límites</summary>
        <div className="space-y-2 pt-2 text-sm leading-relaxed text-muted-foreground">
          <p><strong className="text-foreground">Intensidad estimada:</strong> ecuación de predicción de intensidad de Allen, Wald y Worden (2012) para regiones corticales activas, con distancia hipocentral. No incluye el efecto del suelo del predio, que puede sumar alrededor de 1 grado en suelos blandos. Margen típico: ±1 grado.</p>
          <p><strong className="text-foreground">Historial:</strong> catálogo USGS ComCat desde 1960, M ≥ 4.5, a ≤ 150 km. Los catálogos antiguos tienen ubicaciones menos precisas y pueden faltar sismos moderados.</p>
          <p><strong className="text-foreground">Niveles:</strong> «alto» en sacudida ≥ VIII, tres o más sacudidas ≥ VI, falla regional a menos de 5 km, pendiente ≥ 15° o zona costera baja y plana. Son criterios para ordenar estudios, no umbrales normativos.</p>
          <p><strong className="text-foreground">Lo que no sustituye:</strong> los parámetros sísmicos del REP-2021 para el distrito, el estudio geotécnico, la microzonificación ni el diseño estructural firmado.</p>
          <p><a className="text-primary underline underline-offset-2" href="https://link.springer.com/article/10.1007/s10950-012-9278-7" target="_blank" rel="noopener noreferrer">Allen, Wald y Worden (2012), Journal of Seismology</a> · <a className="text-primary underline underline-offset-2" href="https://earthquake.usgs.gov/data/comcat/" target="_blank" rel="noopener noreferrer">USGS ComCat</a></p>
        </div>
      </details>
    </section>
  );
}
