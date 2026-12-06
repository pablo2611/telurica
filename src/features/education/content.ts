import type { LucideIcon } from "lucide-react";
import { Activity, Backpack, CircleHelp, Crosshair, Gauge, Landmark, ListChecks, MapPinned, Waves } from "lucide-react";

export interface Section { id: string; label: string; icon: LucideIcon }

/** Índice de la guía. El orden es el de lectura; el icono identifica cada tema. */
export const SECTIONS: Section[] = [
  { id: "sismo", label: "Qué es un sismo", icon: Activity },
  { id: "epicentro", label: "Epicentro y profundidad", icon: Crosshair },
  { id: "magnitud", label: "Magnitud e intensidad", icon: Gauge },
  { id: "panama", label: "Por qué tiembla en Panamá", icon: MapPinned },
  { id: "fases", label: "Antes, durante y después", icon: ListChecks },
  { id: "kit", label: "Kit de emergencia", icon: Backpack },
  { id: "tsunami", label: "Costa y tsunamis", icon: Waves },
  { id: "oficial", label: "Información oficial", icon: Landmark },
  { id: "preguntas", label: "Preguntas frecuentes", icon: CircleHelp },
];

export const PHASES = [
  { id: "antes", title: "Antes", summary: "Prepare su casa y a su familia.", items: [
    "Identifique en casa, escuela y trabajo los lugares seguros: junto a muros de carga, lejos de ventanas y objetos que puedan caer.",
    "Fije a la pared estantes, televisores y calentadores.",
    "Acuerde con su familia un punto de reunión y un contacto fuera de la ciudad.",
    "Prepare un kit de emergencia y revíselo cada seis meses.",
  ] },
  { id: "durante", title: "Durante", summary: "Agáchese, cúbrase y sujétese.", items: [
    "Agáchese, cúbrase y sujétese: protéjase la cabeza y el cuello bajo una mesa firme.",
    "Si está en la calle, aléjese de edificios, postes y cables.",
    "Si conduce, deténgase en un lugar seguro y permanezca dentro del vehículo.",
    "No use ascensores ni corra hacia las escaleras mientras tiembla.",
  ] },
  { id: "despues", title: "Después", summary: "Revise, aléjese del peligro e infórmese.", items: [
    "Revise si hay personas heridas y preste primeros auxilios si sabe hacerlo.",
    "Si huele a gas, no encienda luces ni fósforos; cierre la llave y salga.",
    "Espere réplicas y salga con calma si el edificio presenta daños.",
    "Infórmese solo por canales oficiales y use el teléfono únicamente para emergencias.",
  ] },
] as const;

/** Contenido mínimo para 72 horas (recomendaciones generales de SINAPROC y Ready.gov). */
export const KIT = [
  { id: "agua", label: "Agua", detail: "Unos 4 litros por persona y día" },
  { id: "comida", label: "Alimentos no perecederos", detail: "Y abrelatas manual" },
  { id: "luz", label: "Linterna y radio de pilas", detail: "Con pilas de repuesto" },
  { id: "botiquin", label: "Botiquín", detail: "Y medicamentos habituales" },
  { id: "documentos", label: "Copias de documentos", detail: "En bolsa impermeable" },
  { id: "silbato", label: "Silbato", detail: "Para pedir ayuda si queda atrapado" },
  { id: "cargador", label: "Cargador portátil", detail: "Cargado" },
  { id: "efectivo", label: "Dinero en efectivo", detail: "En billetes pequeños" },
  { id: "higiene", label: "Artículos de higiene", detail: "Y mascarillas" },
  { id: "especiales", label: "Necesidades especiales", detail: "Niños, personas mayores y mascotas" },
] as const;

export const OFFICIAL_LINKS = [
  { name: "SINAPROC", full: "Sistema Nacional de Protección Civil", url: "https://www.sinaproc.gob.pa/alertas/", detail: "Alertas y órdenes oficiales en Panamá." },
  { name: "Instituto de Geociencias", full: "Universidad de Panamá", url: "https://sismosgeociencias.up.ac.pa/", detail: "Red sismológica nacional y reportes locales." },
  { name: "NOAA", full: "Centros de Alerta de Tsunami", url: "https://www.tsunami.gov/", detail: "Boletines de tsunami para el Pacífico y el Caribe." },
  { name: "USGS", full: "Programa de Riesgos Sísmicos", url: "https://earthquake.usgs.gov/", detail: "Catálogo mundial y explicación de magnitudes." },
] as const;

export const FAQ = [
  ["¿Se pueden predecir los terremotos?", "No. Ningún método científico permite predecir la fecha, el lugar y la magnitud de un sismo. Se pueden estimar probabilidades a largo plazo, pero no anticipar un evento concreto."],
  ["¿Por qué USGS y EMSC dan magnitudes distintas?", "Usan estaciones, métodos y tipos de magnitud diferentes. Telúrica agrupa los reportes del mismo sismo y muestra todas las mediciones sin sobrescribirlas."],
  ["¿Por qué un sismo aparece unos minutos después?", "Las agencias necesitan registrar las ondas en varias estaciones y calcular la solución. Los sismos pequeños pueden tardar más o no publicarse."],
  ["¿Qué significa «zona marítima próxima»?", "Epicentros en el mar a no más de 150 km del límite nacional de Panamá. Se muestran aparte porque no ocurrieron en territorio terrestre panameño."],
  ["¿Las alertas de esta plataforma son oficiales?", "No. Son notificaciones informativas basadas en reportes ya publicados. Las alertas oficiales las emite SINAPROC."],
] as const;
