/** Curated visual sources reviewed 2026-12-11. Photos stay on the publisher's host. */
export interface FaultEvidence {
  summary: string; studyTitle: string; studyUrl: string;
  photo?: { url: string; alt: string; caption: string; credit: string; sourceUrl: string };
}
const centralStudy = "https://revistas.up.ac.pa/index.php/REICIT/article/view/4679";
export const TECTONIC_EVIDENCE: Record<string, FaultEvidence> = {
  as: {
    summary: "Las mediciones de campo documentan desplazamientos del terreno; se contrastan con registros y modelos sísmicos.",
    studyTitle: "Mecanismos focales de Azuero–Soná · IGC-UP, 2025", studyUrl: "https://revistas.up.ac.pa/index.php/tecnociencia/article/view/6649",
    photo: { url: "https://www.laestrella.com.pa/binrepository/828x466/64c0/699d466/none/199516884/TBRJ/ctorado_181-14800743_20261022162926.jpg", alt: "Isaac Guerra Araúz realizando trabajo de campo en Búcaro, Azuero", caption: "Trabajo de campo en Búcaro tras el sismo de octubre de 2026.", credit: "La Estrella de Panamá · reportaje de Rella Rosenshain, 23/10/2026", sourceUrl: "https://www.laestrella.com.pa/vida-y-cultura/ciencia/cientifico-chiricano-estudia-las-rupturas-que-dejo-el-sismo-EA26736637" },
  },
  pm: {
    summary: "Las trincheras permiten leer sedimentos desplazados y reconstruir rupturas antiguas. Su interpretación continúa revisándose.",
    studyTitle: "Revisión de fallas locales · Camacho y Alvarado, UP, 2024", studyUrl: centralStudy,
    photo: { url: "https://news.uoregon.edu/sites/default/files/styles/landscape_xl/public/field/image/elise_weldon-panama_trench-2007.jpg?itok=9Ljyz299", alt: "Elise Weldon y el equipo de Earth Consultants International junto a una trinchera de la falla Pedro Miguel", caption: "Equipo de ECI en una trinchera de Pedro Miguel, 2007.", credit: "Foto: Eldon Gath · OregonNews, Universidad de Oregón", sourceUrl: "https://news.uoregon.edu/content/uo-geologists-get-close-view-panama-canal-expansion" },
  },
  limon: { summary: "La investigación paleosísmica estudia capas de suelo y deformaciones para reconocer rupturas anteriores.", studyTitle: "Revisión paleosísmica de Panamá Central · UP, 2024", studyUrl: centralStudy },
  gatun: { summary: "La evidencia geomorfológica y las excavaciones aportan información sobre el historial de ruptura del área del Canal.", studyTitle: "Historial y evidencias del área del Canal · UP, 2024", studyUrl: centralStudy },
  burica: { summary: "La zona de falla Media forma parte del contexto tectónico de la península de Burica, en la frontera con Costa Rica.", studyTitle: "Falla Golfito y zona de falla Media · Red Sismológica Nacional, UCR", studyUrl: "https://ns2.rsn.ucr.ac.cr/index.php/component/content/article/falla-golfito-zona-de-falla-media?catid=31" },
  sambu: { summary: "La zona de falla de Sambú aparece en la cartografía regional de fallas cuaternarias. No se presenta aquí una fecha de última ruptura.", studyTitle: "Cartografía regional de fallas cuaternarias · USGS, 1998", studyUrl: "https://pubs.usgs.gov/publication/ofr98779_1998" },
};
