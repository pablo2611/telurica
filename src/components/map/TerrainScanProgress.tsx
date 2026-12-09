import { useEffect, useState } from "react";

export interface ScanStages { relief: boolean; history: boolean; catalog: boolean; failed: boolean }
/** Four completed stages, not elapsed time or a percentage of construction safety. */
export function TerrainScanProgress({ relief, history, catalog, failed }: ScanStages) {
  const [value, setValue] = useState(0);
  const target = 25 + 25 * Number(relief) + 25 * Number(history) + 25 * Number(catalog);
  useEffect(() => {
    let second = 0;
    const first = requestAnimationFrame(() => { second = requestAnimationFrame(() => setValue(current => Math.max(current, target))); });
    return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); };
  }, [target]);
  const status = value === 100 ? failed ? "Consulta terminada con datos faltantes" : "Consulta terminada" : !relief ? "Consultando relieve…" : !history ? "Consultando historial sísmico…" : "Consultando catálogo reciente…";
  return <div className="terrain-scan">
    <div className="terrain-scan-heading"><span>Consulta del punto</span><strong className="num">{value} %</strong></div>
    <progress max={100} value={value} aria-label="Progreso de consulta del terreno" />
    <p role="status">{status}</p>
    <small>Avance de las consultas, no seguridad del terreno. El suelo requiere un estudio local.</small>
  </div>;
}
