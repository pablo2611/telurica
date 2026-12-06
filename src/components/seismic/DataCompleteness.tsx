import { AlertTriangle, Clock, Loader2 } from "lucide-react";
import type { SeismicPayload } from "@/features/seismic/types";
import { missingSources, staleSources } from "@/features/seismic/completeness";
import { cn } from "@/lib/utils";
import { fmtRelative } from "@/features/seismic/format";

/**
 * Aviso de completitud del catálogo: evita presentar como definitivas cifras parciales
 * (p. ej. solo USGS cuando EMSC no respondió) y explica cuándo se usan datos de respaldo.
 */
export function DataCompleteness({ data, loading, className }: { data: SeismicPayload | undefined; loading?: boolean; className?: string }) {
  if (loading && !data) {
    return (
      <p role="status" className={cn("flex items-center gap-2 rounded-lg border border-hairline bg-surface/80 px-3 py-2 text-sm text-muted-foreground", className)}>
        <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" /> Consultando USGS y EMSC… las cifras aparecen cuando responden ambas agencias.
      </p>
    );
  }
  const missing = missingSources(data), stale = staleSources(data);
  if (!missing.length && !stale.length) return null;
  // Una agencia lenta con datos recientes de respaldo no es una falla: aviso discreto.
  if (!missing.length) return (
    <p role="status" className={cn("flex items-start gap-2 text-xs text-muted-foreground", className)}>
      <Clock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
      <span>{stale.map((s) => `${s.name} no responde; se usan sus datos de ${s.since ? fmtRelative(s.since) : "hace unos minutos"}`).join(" · ")}. Se reintenta solo.</span>
    </p>
  );
  return (
    <p role="status" className={cn("flex items-start gap-2 rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-sm text-foreground", className)}>
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden="true" />
      <span>
        {missing.length > 0 && <><strong>Datos parciales:</strong> {missing.join(" y ")} no responde y no hay una copia reciente guardada; las cifras serán menores que las reales. Se reintenta solo. </>}
        {stale.map((s) => <span key={s.name} className="block text-muted-foreground">{s.name}: {s.note}</span>)}
      </span>
    </p>
  );
}
