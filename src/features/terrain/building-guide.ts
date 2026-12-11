import { CONSTRUCTION_USES, type ConstructionUse } from "./construction";
export const BUILDING_GUIDE_REVIEWED = "2026-12-11";
export const BUILDING_REFERENCES = [
  { title: "Evaluación ambiental · Decreto Ejecutivo 4 de 28 de mayo de 2026", url: "https://infojuridica.procuraduria-admon.gob.pa/norma_screen.php?numsec=67528", scope: "Nacional. Reglamenta el proceso de evaluación de impacto ambiental de la Ley 41 de 1998; deroga los decretos 1 de 2023 y 2 de 2024. No se asigna categoría ambiental con el mapa." },
  { title: "MiAmbiente · divulgación del reglamento ambiental de 2026", url: "https://miambiente.gob.pa/miambiente-realiza-jornada-de-divulgacion-del-nuevo-reglamento-para-evaluacion-de-impacto-ambiental-ante-el-conep/", scope: "Confirma el marco ambiental actualizado. La aplicación concreta depende de actividad, alcance y ubicación del proyecto." },
  { title: "Diseño estructural · REP-2021", url: "https://www.gacetaoficial.gob.pa/documento/76239", scope: "Resolución JTIA-020-2022. Marco de diseño estructural; no acredita un suelo ni autoriza una obra por sí mismo." },
  { title: "Municipio de Panamá · permiso de construcción", url: "https://atencion.mupa.gob.pa/permiso-de-construccion-planos-aprobados/", scope: "Referencia para el distrito de Panamá, no lista nacional uniforme. Consultar el municipio competente para cada lote." },
  { title: "Municipio de Panamá · permiso de ocupación", url: "https://atencion.mupa.gob.pa/permiso-de-ocupacion/", scope: "Trámite del distrito de Panamá al terminar la obra. No sustituye verificaciones locales de otros municipios." },
  { title: "Bomberos · procedimientos DINASEPI", url: "https://www.bomberos.gob.pa/2026/09/30/manuales-de-procedimientos/", scope: "Revisión de planos y certificaciones de construcción y ocupación según el trámite y el uso. No equivale a evaluación estructural." },
] as const;
const FOCUS: Record<ConstructionUse, string> = {
  unspecified: "Define qué quieres construir para adaptar la guía.",
  home: "Para tu casa: prioriza el suelo, la cimentación y la continuidad de muros y conexiones.",
  home2: "Para tu casa de varias plantas: revisa cargas entre pisos, cimentación y continuidad de la estructura.",
  business: "Para tu local o bodega: define la actividad, las cargas, los equipos y las salidas de emergencia.",
  building: "Para tu edificio: revisa la respuesta del suelo, la cimentación, las cargas y la evacuación.",
  tower: "Para tu torre: un equipo especializado debe estudiar suelo, respuesta sísmica y comportamiento estructural.",
  essential: "Para tu escuela o centro de salud: define el uso exacto, los ocupantes y la continuidad del servicio.",
};
export function buildingGuide(project: ConstructionUse) {
  return { project: CONSTRUCTION_USES[project].label, focus: FOCUS[project], reviewedAt: BUILDING_GUIDE_REVIEWED,
    jurisdiction: "El municipio competente del lote todavía no está verificado. Las coordenadas y la provincia no identifican por sí solas la normativa municipal aplicable.",
    steps: [
      { id: "location", title: "Confirma qué puedes hacer en el lote", tag: "Primero", short: "Revisa el uso permitido, los retiros y las restricciones del lugar con tu municipio.", action: "Lleva los datos de la finca, ubicación y una descripción de la obra. Pide que confirmen la autoridad y las reglas aplicables al predio.", rule: "Normas municipales y de ordenamiento aplicables al lote; aún por verificar." },
      { id: "design", title: "Estudia el suelo y diseña la obra", tag: "Antes de diseñar", short: FOCUS[project], action: "Un profesional idóneo debe definir los sondeos y el diseño de cimentación y estructura. La lectura del mapa no sustituye el estudio del predio.", rule: "REP-2021 · diseño estructural. La solución se define con los estudios y el proyecto." },
      { id: "environment", title: "Aclara la revisión ambiental", tag: "Según alcance", short: "Consulta si tu actividad y sus dimensiones requieren evaluación ambiental u otras autorizaciones.", action: "Presenta ubicación, área, uso y trabajos previstos. Si intervienes árboles, agua o zonas sensibles, pide que revisen sus restricciones. No se asigna un estudio ni una categoría por el número de plantas.", rule: "Ley 41 de 1998 y Decreto Ejecutivo 4 de 2026. Aplicación al proyecto: por confirmar con MiAmbiente." },
      { id: "permit", title: "Tramita los planos y el permiso", tag: "Antes de iniciar", short: "Reúne los planos y las revisiones que correspondan; solicita el permiso en el municipio competente.", action: "Coordina con el profesional las revisiones de seguridad contra incendios y sanitarias cuando correspondan. Tener el terreno o una explicación de IA no permite comenzar la obra.", rule: "Procedimiento municipal; revisiones de DINASEPI y otras entidades según el proyecto." },
      { id: "occupancy", title: "Verifica la entrega y la ocupación", tag: "Al terminar", short: "Antes de habitar o abrir el local, confirma las inspecciones y autorizaciones finales que apliquen.", action: "El responsable debe verificar que lo construido corresponda a los planos y tramitar las aprobaciones de ocupación y seguridad exigibles.", rule: "Trámite de ocupación y seguridad según municipio, actividad y uso final." },
    ],
    limits: "Guía de preparación, no expediente aprobado ni inventario exhaustivo de trámites. No se calculan categorías ambientales, tasas, plazos o permisos concedidos. La aplicación depende de autoridad, actividad, dimensiones y restricciones verificadas." };
}
