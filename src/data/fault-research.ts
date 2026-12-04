/** Curated literature, not an earthquake forecast or a live fault-state feed. */
export const FAULT_RESEARCH_REVIEWED = "2026-12-04";
export const IGC_REPORTS_URL = "https://sismosgeociencias.up.ac.pa/";
export const FAULT_STUDIES = {
  up2024: { title: "Sismos por fallas locales reportados como fuertes en Panamá Central", authors: "Camacho y Alvarado · Universidad de Panamá", date: "2024", kind: "Artículo científico · REICIT", url: "https://revistas.up.ac.pa/index.php/REICIT/article/view/4679" },
  azuero2025: { title: "Mecanismos focales del sistema Azuero–Soná", authors: "Sanjur, Tapia y Luque · IGC-UP", date: "2025", kind: "Artículo científico · Tecnociencia", url: "https://revistas.up.ac.pa/index.php/tecnociencia/article/view/6649" },
  egu2026: { title: "Revisión arqueosísmica del terremoto de Panamá Viejo de 1621", authors: "Silva Barroso y colaboradores", date: "2026", kind: "Resumen de congreso · EGU · resultado preliminar", url: "https://meetingorganizer.copernicus.org/EGU26/EGU26-5810.html" },
} as const;
type StudyId = keyof typeof FAULT_STUDIES;
export interface FaultResearch {
  faultId: string;
  status: string;
  lastMovement: string;
  recurrence: string;
  uncertainty: string;
  studies: StudyId[];
}
export const FAULT_RESEARCH: FaultResearch[] = [
  { faultId: "pm", status: "Antecedente histórico discutido", lastMovement: "La revisión de la UP de 2024 describe desplazamientos del Camino de Cruces posiblemente relacionados con el sismo de 1621. No establece una fecha inequívoca de la última ruptura.", recurrence: "La revisión recoge estimaciones de pocos cientos de años para las fallas del área del Canal, sin un intervalo único confirmado para este punto.", uncertainty: "Un resumen de congreso EGU de 2026 propone una fuente alternativa para 1621: Las Perlas. Es evidencia preliminar que cuestiona la atribución a Pedro Miguel; no demuestra que esta falla sea inactiva.", studies: ["up2024", "egu2026"] },
  { faultId: "limon", status: "Evidencia paleosísmica publicada", lastMovement: "La UP (2024), al revisar trabajos paleosísmicos anteriores, informa evidencia de una ruptura superficial posterior a 1680. Es un límite de datación, no la fecha exacta del último sismo.", recurrence: "No se adopta un intervalo único: el artículo advierte que las tasas de deslizamiento publicadas parecen elevadas y requieren reevaluación.", uncertainty: "Una datación abierta no permite contar años de inactividad ni afirmar que no hubo movimientos posteriores.", studies: ["up2024"] },
  { faultId: "gatun", status: "Estimación condicionada por el modelo", lastMovement: "La revisión de la UP (2024) cita evidencia de ruptura superficial desde aproximadamente 1670. No equivale a una fecha exacta y confirmada del último movimiento.", recurrence: "Cita un retorno medio aproximado de 225 años, condicionado a desplazamientos típicos de 0,7 m y una tasa de 3 mm/año. Es una estimación del modelo revisado, no una periodicidad comprobada ni una cuenta regresiva.", uncertainty: "No se suma ese intervalo a una fecha histórica para pronosticar el próximo sismo. La traza regional tampoco fija un retiro de construcción.", studies: ["up2024"] },
  { faultId: "as", status: "Investigación instrumental del IGC-UP", lastMovement: "El estudio del IGC-UP de 2025 analiza mecanismos focales de Coiba y Mariato y su relación con Azuero–Soná. No determina la fecha de la última ruptura de cada segmento.", recurrence: "Este estudio no proporciona un período de retorno aplicable a una parcela. Los eventos recientes se consultan aparte en el catálogo actualizado.", uncertainty: "Los mecanismos muestran cómo se libera esfuerzo en la región; no permiten atribuir automáticamente cada epicentro cercano a esta falla ni fechar una próxima ruptura.", studies: ["azuero2025"] },
  { faultId: "burica", status: "Historia de ruptura pendiente de verificar", lastMovement: "No se ha incorporado una datación verificada de la última ruptura de esta traza. La falta de un dato no demuestra inactividad.", recurrence: "Sin intervalo de recurrencia verificado para esta traza en las fuentes incorporadas.", uncertainty: "La actividad de la zona de fractura y los sismos próximos no identifican por sí solos la ruptura de este segmento cortical.", studies: [] },
  { faultId: "sambu", status: "Historia de ruptura pendiente de verificar", lastMovement: "No se ha incorporado una datación verificada de la última ruptura de esta traza. La falta de un dato no demuestra inactividad.", recurrence: "Sin intervalo de recurrencia verificado para esta traza en las fuentes incorporadas.", uncertainty: "Se necesita cartografía y evidencia paleosísmica local antes de asociar una fecha o un intervalo a esta falla.", studies: [] },
];
export function faultResearch(id: string): FaultResearch | null {
  return FAULT_RESEARCH.find(item => item.faultId === id) ?? null;
}
export function faultResearchContext(id: string) {
  const research = faultResearch(id);
  return research ? { ...research, reviewed: FAULT_RESEARCH_REVIEWED, sources: research.studies.map(key => FAULT_STUDIES[key]), forecast: "No hay fecha pronosticable ni años de inactividad verificados. Recurrencia media no equivale a predicción. La sismicidad próxima no prueba qué falla se movió." } : null;
}
