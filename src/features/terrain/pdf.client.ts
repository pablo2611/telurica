import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { MapCapture, TerrainReportSnapshot } from "./report";
import { fmtDate, fmtDateTime, fmtMag, placeOf } from "@/features/seismic/format";
import { CONSTRUCTION_USES } from "./construction";
import { ENGINEER_QUESTIONS, mmiLabel } from "./site-study";

const clean = (value: unknown) => String(value ?? "Sin dato").normalize("NFC").replace(/≥/g, ">=").replace(/≤/g, "<=").replace(/±/g, "+/-").replace(/[\u2010-\u2015\u2212]/g, "-").replace(/\u202f|\u00a0/g, " ").replace(/[^\x20-\x7e\u00a0-\u00ff\n]/g, "");

/** Client-side export: no map or coordinates are uploaded to a PDF service. */
export async function terrainPdf(report: TerrainReportSnapshot, capture: MapCapture): Promise<Uint8Array> {
  if (Math.abs(capture.selectedPoint.latitude - report.point.latitude) > 0.000001 || Math.abs(capture.selectedPoint.longitude - report.point.longitude) > 0.000001) throw new Error("La imagen no corresponde al punto del informe.");
  const doc = await PDFDocument.create();
  doc.setTitle("Telúrica - Informe del entorno seleccionado"); doc.setAuthor("Telúrica"); doc.setSubject("Observaciones públicas e interpretación preliminar de un terreno de Panamá"); doc.setCreationDate(new Date(report.generatedAt));
  const regular = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.07, 0.13, 0.16), muted = rgb(0.24, 0.31, 0.34), accent = rgb(0.03, 0.43, 0.46), rule = rgb(0.82, 0.87, 0.88);
  const width = 595.28, height = 841.89, margin = 44, content = width - margin * 2;
  let page = doc.addPage([width, height]), y = height - margin;
  const newPage = () => {
    page = doc.addPage([width, height]); y = height - 66;
    page.drawText("TELÚRICA  /  INFORME DEL TERRENO", { x: margin, y: height - 35, size: 9, font: bold, color: accent });
    page.drawLine({ start: { x: margin, y: height - 45 }, end: { x: width - margin, y: height - 45 }, thickness: 0.6, color: rule });
  };
  const space = (needed: number) => { if (y - needed < 55) newPage(); };
  const lines = (text: string, size: number, max: number, font = regular) => {
    const result: string[] = [];
    for (const paragraph of clean(text).split("\n")) {
      let line = "";
      for (const word of paragraph.split(/\s+/).filter(Boolean)) {
        if (font.widthOfTextAtSize(word, size) > max) {
          if (line) result.push(line); line = "";
          for (const char of word) { if (font.widthOfTextAtSize(line + char, size) > max) { result.push(line); line = ""; } line += char; }
        } else if (line && font.widthOfTextAtSize(`${line} ${word}`, size) > max) { result.push(line); line = word; }
        else line += (line ? " " : "") + word;
      }
      if (line) result.push(line);
    }
    return result;
  };
  const paragraph = (text: string, size = 11.5, strong = false, color = ink, gap = 7) => {
    const font = strong ? bold : regular;
    const wrapped = lines(text, size, content, font);
    if (wrapped.length * size * 1.55 <= 120) space(wrapped.length * size * 1.55 + gap);
    for (const line of wrapped) { space(size * 1.55); page.drawText(line, { x: margin, y, size, font, color }); y -= size * 1.55; }
    y -= gap;
  };
  /** Repeat headers and split exceptionally long cells without clipping or dropping text. */
  const table = (columns: { title: string; ratio: number }[], rows: string[][]) => {
    if (!rows.length) { paragraph("Sin registros disponibles para esta tabla.", 10.5, false, muted); return; }
    const widths = columns.map(column => content * column.ratio);
    const pad = 8, size = 10, leading = 14;
    const headerLines = columns.map((column, i) => lines(column.title, size, widths[i]! - pad * 2, bold));
    const headerHeight = Math.max(...headerLines.map(cell => cell.length)) * leading + pad * 2;
    const header = () => {
      page.drawRectangle({ x: margin, y: y - headerHeight, width: content, height: headerHeight, color: accent });
      let x = margin;
      headerLines.forEach((cell, i) => { cell.forEach((line, j) => page.drawText(line, { x: x + pad, y: y - pad - size - j * leading, size, font: bold, color: rgb(1, 1, 1) })); x += widths[i]!; });
      y -= headerHeight;
    };
    const firstHeight = Math.max(1, ...columns.map((_, i) => lines(rows[0]![i] || "Sin dato", size, widths[i]! - pad * 2).length)) * leading + pad * 2;
    space(headerHeight + Math.min(firstHeight, height - 66 - 55 - headerHeight)); header();
    rows.forEach((row, index) => {
      const cells = columns.map((_, i) => lines(row[i] || "Sin dato", size, widths[i]! - pad * 2));
      const count = Math.max(1, ...cells.map(cell => cell.length));
      const rowHeight = count * leading + pad * 2;
      const fullPage = height - 66 - 55 - headerHeight;
      if (rowHeight <= fullPage && y - rowHeight < 55) { newPage(); header(); }
      let offset = 0;
      while (offset < count) {
        const available = Math.floor((y - 55 - pad * 2) / leading);
        if (available < 1) { newPage(); header(); continue; }
        const take = Math.min(count - offset, available), blockHeight = take * leading + pad * 2;
        page.drawRectangle({ x: margin, y: y - blockHeight, width: content, height: blockHeight, color: index % 2 ? rgb(0.96, 0.98, 0.98) : rgb(1, 1, 1), borderColor: rule, borderWidth: 0.5 });
        let x = margin;
        cells.forEach((cell, i) => {
          const visibleLines = cell.slice(offset, offset + take);
          if (i === 0 && offset > 0 && !visibleLines.length) visibleLines.push("Continuación");
          visibleLines.forEach((line, j) => page.drawText(line, { x: x + pad, y: y - pad - size - j * leading, size, font: i === 0 ? bold : regular, color: ink }));
          x += widths[i]!;
          if (i < columns.length - 1) page.drawLine({ start: { x, y }, end: { x, y: y - blockHeight }, thickness: 0.5, color: rule });
        });
        y -= blockHeight; offset += take;
        if (offset < count) { newPage(); header(); }
      }
    });
    y -= 16;
  };
  const levelLabel = { alto: "Alta", moderado: "Moderada", bajo: "Baja", "sin-dato": "Sin verificar" } as const;
  let sectionNumber = 0;
  const section = (title: string) => { space(160); y -= 8; page.drawLine({ start: { x: margin, y: y + 5 }, end: { x: width - margin, y: y + 5 }, thickness: 0.8, color: rule }); y -= 20; paragraph(`${String(++sectionNumber).padStart(2, "0")}. ${title}`, 16, true, accent); };
  paragraph("TELÚRICA", 13, true, accent);
  paragraph("Informe del entorno seleccionado", 24, true);
  table([{ title: "Ficha del informe", ratio: 0.25 }, { title: "Datos de la selección", ratio: 0.75 }], [
    ["Ubicación", `${report.province ?? "Panamá"} | ${report.point.latitude.toFixed(6)}, ${report.point.longitude.toFixed(6)} | WGS84`],
    ["Proyecto y radio", `${CONSTRUCTION_USES[report.projectType ?? "unspecified"].label} | ${report.radius} km`],
    ["Fecha de emisión", `${fmtDateTime(report.generatedAt)} | hora de Panamá`],
  ]);
  paragraph("Lectura preliminar de datos públicos. No es un estudio geotécnico, un pronóstico sísmico ni una autorización para construir.", 11.5);
  const image = await doc.embedJpg(capture.jpeg);
  const imageHeight = Math.min(245, content * image.height / image.width), imageWidth = imageHeight * image.width / image.height;
  space(imageHeight + 85);
  page.drawRectangle({ x: margin, y: y - imageHeight, width: content, height: imageHeight, color: rgb(0.95, 0.97, 0.97), borderColor: rule, borderWidth: 0.8 });
  page.drawImage(image, { x: margin + (content - imageWidth) / 2, y: y - imageHeight, width: imageWidth, height: imageHeight }); y -= imageHeight + 18;
  paragraph(`Captura automática del mapa: ${fmtDateTime(capture.capturedAt)}. Norte arriba. El punto rojo señala la ubicación elegida.`, 10.5, false, muted);
  paragraph(`Capa: ${report.layer}. Vista: zoom ${capture.zoom.toFixed(1)}. Esquina SO: ${capture.bounds[0].map(v => v.toFixed(5)).join(", ")}; esquina NE: ${capture.bounds[1].map(v => v.toFixed(5)).join(", ")}.`, 10.5, false, muted);
  paragraph("Imagen: Esri, Maxar, Earthstar Geographics. Cartografía: OpenStreetMap, OpenMapTiles y OpenFreeMap.", 10, false, muted);
  paragraph(`Área de consulta sísmica: radio de ${report.radius} km alrededor del punto. La imagen muestra la vista del mapa, no el límite de una parcela.`, 11);

  if (report.study) {
    newPage(); section("Evaluación preliminar del sitio");
    paragraph(`Nivel de estudio recomendado: ${report.study.levelInfo.label}.`, 14, true, accent);
    paragraph(report.study.levelInfo.summary);
    paragraph("No es un permiso ni certifica que sea seguro construir: ordena qué estudiar primero y por qué.", 10.5, false, muted);
    table([{ title: "Factor / prioridad", ratio: 0.24 }, { title: "Valor de referencia", ratio: 0.28 }, { title: "Interpretación y límites", ratio: 0.48 }], report.study.factors.map(f => [`${f.label}\nPrioridad: ${levelLabel[f.level]}`, f.value, f.why]));
    const sh = report.study.shaking;
    if (sh) {
      paragraph(`Historial desde 1960 (USGS, M >= 4.5 a <= 150 km): ${sh.counts.m6in100} sismos M >= 6 a <= 100 km; ${sh.counts.m5in50} sismos M >= 5 a <= 50 km; ${sh.damaging} sacudidas estimadas >= VI.`, 11.5, true);
      paragraph(`Selección: ${Math.min(6, sh.rows.length)} eventos con mayor sacudida estimada, de ${sh.total} registros del historial.`, 10.5, false, muted);
      table([{ title: "Fecha", ratio: 0.16 }, { title: "Mag.", ratio: 0.1 }, { title: "Distancia", ratio: 0.13 }, { title: "Prof.", ratio: 0.13 }, { title: "Sacudida estimada", ratio: 0.48 }], sh.rows.slice(0, 6).map(r => [fmtDate(r.event.occurredAtUtc), fmtMag(r.event.magnitude), `${Math.round(r.distanceKm)} km`, r.event.depthKm == null ? "Sin dato" : `${Math.round(r.event.depthKm)} km`, `${mmiLabel(r.mmi).roman} - ${mmiLabel(r.mmi).shaking}`]));
      paragraph("Intensidad estimada con Allen, Wald y Worden (2012), distancia hipocentral, sin efecto del suelo del predio (margen aproximado de un grado).", 10, false, muted);
    }
    section("Estudios y comprobaciones del sitio");
    table([{ title: "Estudio / prioridad", ratio: 0.3 }, { title: "Qué debe comprobar", ratio: 0.7 }], report.study.studies.map((item, i) => [`${i + 1}. ${item.title}\n${item.priority.toUpperCase()}`, `${item.detail}\nMotivo: ${item.why}`]));
    paragraph("Preguntas para su ingeniero o geotecnista:", 12, true);
    for (const q of ENGINEER_QUESTIONS) paragraph(`- ${q}`, 11);
  }

  if (!report.study) newPage();
  section("Antecedentes del proyecto");
  paragraph(`Uso previsto: ${CONSTRUCTION_USES[report.projectType ?? "unspecified"].label}. ${CONSTRUCTION_USES[report.projectType ?? "unspecified"].focus}`, 11.5, true);
  paragraph(report.fault ? `Traza cortical regional más cercana: ${report.fault.name}, a aproximadamente ${report.fault.distanceKm < 1 ? "menos de 1 km" : `${Math.round(report.fault.distanceKm)} km`}. La geometría está simplificada y requiere comprobación local. No se aplican bandas verdes o distancias de seguridad.` : "Sin referencia de falla disponible.");
  paragraph(report.observations ? `Catálogo dentro de ${report.radius} km: ${report.observations.count} registros; magnitud máxima ${fmtMag(report.observations.maxMagnitude)}; epicentro más cercano ${report.observations.closestKm == null ? "sin dato" : `${report.observations.closestKm.toFixed(1)} km`}. Estos valores no representan intensidad en el predio ni probabilidad futura.` : "Catálogo no disponible: no se presentan ceros como ausencia de sismos.");
  if (report.catalog) paragraph(`Período: ${fmtDateTime(report.catalog.range.start)} a ${fmtDateTime(report.catalog.range.end)}. Última consulta: ${fmtDateTime(report.catalog.generatedAt)}.`, 10.5, false, muted);
  if (report.construction) {
    paragraph(`Dentro del radio: ${report.construction.last24h} registros en las últimas 24 horas del catálogo y ${report.construction.last7d} en los últimos siete días. No son probabilidades futuras.`);
    for (const trace of report.construction.faults.slice(1)) paragraph(`Otra traza regional próxima: ${trace.name}, a aproximadamente ${trace.distanceKm < 1 ? "menos de 1 km" : `${Math.round(trace.distanceKm)} km`}.`, 10.5);
    const strongest = report.construction.strongest;
    if (strongest) paragraph(`Evento de mayor magnitud: ${fmtMag(strongest.event.primary.magnitude)}, ${fmtDateTime(strongest.event.primary.occurredAtUtc)}, a ${strongest.distanceKm.toFixed(1)} km del punto y ${strongest.event.primary.depthKm ?? "profundidad no informada"}${strongest.event.primary.depthKm == null ? "" : " km de profundidad"}. Magnitud y distancia al epicentro no equivalen a intensidad en el predio.`);
  }
  paragraph(`Material del suelo declarado: ${({ unknown: "sin estudio", rock: "roca aparente", soft: "sedimentos blandos", fill: "relleno artificial" })[report.analysis?.terrainContext?.ground ?? "unknown"]}. Declaración sin verificar; no es una lectura del subsuelo.`, 11);
  section("Interpretación de Savia");
  if (report.analysis?.terrainContext && Math.abs(report.analysis.terrainContext.latitude - report.point.latitude) < 0.000001 && Math.abs(report.analysis.terrainContext.longitude - report.point.longitude) < 0.000001) {
    paragraph(`Análisis de IA generado con catálogo de ${fmtDateTime(report.analysis.generatedAt)}. Debe leerse junto con las observaciones y los datos faltantes.`, 10.5, false, muted);
    for (const block of report.analysis.answer.split(/\n+/).filter(Boolean)) paragraph(block);
  } else paragraph("No hay una respuesta de IA válida para este punto en el momento de exportar. El informe conserva las observaciones disponibles y no las presenta como un análisis de IA.");
  section("Verificaciones complementarias");
  table([{ title: "Aspecto", ratio: 0.3 }, { title: "Comprobación pendiente", ratio: 0.7 }], report.recommendations.map(item => [item.title, item.body]));
  section("Contexto complementario: cobertura y relieve");
  table([{ title: "Dato", ratio: 0.3 }, { title: "Lectura disponible", ratio: 0.7 }], [
    ["Cobertura / entorno", `${report.land.label}. ${report.land.evidence}`],
    ["Elevación y pendiente", report.reading ? `${Math.round(report.reading.elevation)} m | ${report.reading.slopeDegrees.toFixed(1)} grados | ventana de ${report.reading.sampleSpanMeters} m | ${fmtDateTime(report.reading.sampledAt)}` : "Sin dato disponible; no equivale a terreno llano."],
  ]);
  if (report.zones.length) paragraph(`Entorno topográfico: ${report.zones.length} muestras, pendientes entre ${Math.min(...report.zones.map(z => z.slope)).toFixed(1)} y ${Math.max(...report.zones.map(z => z.slope)).toFixed(1)} grados. No son fronteras de seguridad.`);
  section("Registros cercanos del período");
  if (!report.observations) paragraph("Sin catálogo disponible.");
  else if (!report.observations.count) paragraph("Sin registros en el radio y período elegidos. Esto no descarta amenaza sísmica.");
  else table([{ title: "Fecha y hora", ratio: 0.23 }, { title: "Mag.", ratio: 0.09 }, { title: "Lugar", ratio: 0.39 }, { title: "Distancia", ratio: 0.15 }, { title: "Prof.", ratio: 0.14 }], report.observations.latest.map(row => [fmtDateTime(row.event.primary.occurredAtUtc).replace(" ", "\n"), fmtMag(row.event.primary.magnitude), placeOf(row.event), `${row.distanceKm.toFixed(1)} km`, row.event.primary.depthKm == null ? "Sin dato" : `${row.event.primary.depthKm} km`]));
  if (report.zones.length) { section("Muestras topográficas"); table([{ title: "Coordenadas WGS84", ratio: 0.5 }, { title: "Pendiente", ratio: 0.25 }, { title: "Elevación", ratio: 0.25 }], report.zones.map(zone => [`${zone.latitude.toFixed(5)}, ${zone.longitude.toFixed(5)}`, `${zone.slope.toFixed(1)} grados`, `${Math.round(zone.elevation)} m`])); }
  section("Fuentes y alcance");
  if (report.study) table([{ title: "Factor", ratio: 0.35 }, { title: "Referencia utilizada", ratio: 0.65 }], report.study.factors.map(f => [f.label, f.source]));
  for (const source of report.catalog?.sources ?? []) paragraph(`${source.name} | ${source.state} | ${source.url}`, 10, false, ink, 1);
  for (const source of ["AWS / Mapzen Terrain Tiles: https://registry.opendata.aws/terrain-tiles/", "Cobertura Sentinel-2 2025, Impact Observatory / Microsoft / Esri: https://ic.imagery1.arcgis.com/arcgis/rest/services/Sentinel2_10m_LandCover/ImageServer", "GEM, consulta externa: https://maps.openquake.org/map/gshm-v2026_1/", "IPDE, consulta externa: https://www.ipde.gob.pa/geoservicios/", "USGS, efectos y condiciones del suelo: https://www.usgs.gov/programs/earthquake-hazards/what-are-effects-earthquakes"]) paragraph(source, 10, false, ink, 1);
  paragraph("La web actualiza el catálogo mientras está abierta; este PDF es una fotografía fechada y no se actualiza después de descargarse. Cobertura satelital, imágenes, topografía y trazas tienen escalas y fechas distintas. No se dispone de sondeos, microzonificación local ni evaluación estructural del edificio.", 11.5, true);
  const pages = doc.getPages();
  pages.forEach((item, index) => { item.drawLine({ start: { x: margin, y: 37 }, end: { x: width - margin, y: 37 }, thickness: 0.6, color: rule }); item.drawText(`Telúrica | ${report.point.latitude.toFixed(5)}, ${report.point.longitude.toFixed(5)} | ${index + 1} / ${pages.length}`, { x: margin, y: 23, size: 9, font: regular, color: muted }); });
  return doc.save();
}
