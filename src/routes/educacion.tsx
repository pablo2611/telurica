import { createFileRoute } from "@tanstack/react-router";
import { MotionConfig } from "motion/react";
import { ArrowDownToLine, Hand, ShieldHalf, Waves } from "lucide-react";
import { GuideChips, GuideNav } from "@/components/education/GuideNav";
import { CrossSection, Faq, KitChecklist, MagnitudeScale, OfficialLinks, PhaseTabs, SectionHeading } from "@/components/education/GuideBlocks";
import { SECTIONS } from "@/features/education/content";
import { useScrollSpy } from "@/hooks/use-scroll-spy";

export const Route = createFileRoute("/educacion")({
  head: () => ({
    meta: [
      { title: "Guía sísmica · Telúrica" },
      { name: "description", content: "Qué es un sismo, cómo leer magnitud y profundidad, y qué hacer antes, durante y después de un terremoto en Panamá." },
      { property: "og:title", content: "Guía para entender y prepararse ante sismos en Panamá" },
      { property: "og:description", content: "Conceptos básicos, preparación familiar y avisos de tsunami, con enlaces a fuentes oficiales." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Educacion,
});

const IDS = SECTIONS.map((s) => s.id);
const section = (id: string) => SECTIONS.find((s) => s.id === id)!;

const NOW = [
  { icon: ArrowDownToLine, title: "Agáchese", text: "Antes de que el movimiento lo tire." },
  { icon: ShieldHalf, title: "Cúbrase", text: "Bajo una mesa firme, protegiendo cabeza y cuello." },
  { icon: Hand, title: "Sujétese", text: "Hasta que deje de temblar." },
];

function Educacion() {
  const { active, progress } = useScrollSpy(IDS, "guia");
  return (
    <MotionConfig reducedMotion="user">
      <main className="education-page">
        <header className="guide-hero">
          <div>
            <p className="guide-kicker">Guía de 12 minutos</p>
            <h1>Entender un sismo y saber qué hacer cuando ocurre.</h1>
            <p className="guide-lead">
              Conceptos para leer los datos de Telúrica y recomendaciones de preparación basadas en SINAPROC, USGS y NOAA.
              Las órdenes de evacuación corresponden siempre a las autoridades.
            </p>
          </div>
          <aside className="guide-now" aria-labelledby="guide-now-title">
            <h2 id="guide-now-title">Si está temblando ahora</h2>
            <ol>
              {NOW.map(({ icon: Icon, title, text }) => (
                <li key={title}>
                  <span className="guide-now-icon" aria-hidden="true"><Icon className="size-5" /></span>
                  <span><strong>{title}</strong><span>{text}</span></span>
                </li>
              ))}
            </ol>
            <a href="#tsunami" className="guide-now-coast"><Waves className="size-4" aria-hidden="true" />¿Está cerca de la costa? Lea esto</a>
          </aside>
        </header>

        <GuideChips sections={SECTIONS} active={active} />

        <div className="guide-layout">
          <GuideNav sections={SECTIONS} active={active} progress={progress} />

          <article id="guia" className="guide-article">
            <SectionHeading section={section("sismo")} />
            <p>Un sismo es la vibración del terreno producida por la liberación repentina de energía acumulada en las rocas, casi siempre por el desplazamiento de una falla geológica. Esa energía viaja en forma de ondas sísmicas que se registran en sismógrafos de todo el mundo.</p>
            <p>Las agencias calculan la ubicación, la hora, la profundidad y la magnitud a partir de esos registros. Por eso los primeros datos pueden cambiar durante las horas siguientes: se revisan con más estaciones.</p>

            <SectionHeading section={section("epicentro")} />
            <p>El <strong>hipocentro</strong> o foco es el punto bajo tierra donde comienza la ruptura. El <strong>epicentro</strong> es el punto de la superficie situado justo encima. La <strong>profundidad</strong> es la distancia entre ambos, en kilómetros.</p>
            <CrossSection />
            <p>Un sismo somero (menos de 70 km) de magnitud moderada puede sentirse con más fuerza que uno más profundo de magnitud similar. Cuando una agencia no determina la profundidad, Telúrica la muestra como «No determinada», nunca como cero.</p>

            <SectionHeading section={section("magnitud")} />
            <p>La <strong>magnitud</strong> mide la energía liberada en el origen y es un solo número por sismo. Existen varios tipos (Mw, mb, ML, Md) según el método; cada agencia indica cuál utilizó, por eso dos agencias pueden publicar valores algo distintos.</p>
            <MagnitudeScale />
            <p>La <strong>intensidad</strong> describe lo que se siente y los daños en un lugar concreto (escala de Mercalli Modificada). Un mismo sismo tiene una magnitud pero muchas intensidades: mayor cerca del epicentro y menor a medida que nos alejamos.</p>

            <SectionHeading section={section("panama")} />
            <p>El istmo está rodeado por la interacción de las placas de Cocos, Nazca, Caribe y el bloque de Panamá. La Zona de Fractura de Panamá, al sur de Chiriquí, y el Cinturón Deformado del Norte de Panamá, en el Caribe, concentran buena parte de la actividad. Por eso muchos sismos ocurren en el mar, frente a Chiriquí, Veraguas, Darién o Bocas del Toro, y Telúrica los muestra en la zona marítima próxima.</p>

            <SectionHeading section={section("fases")} />
            <PhaseTabs />

            <SectionHeading section={section("kit")}>Kit de emergencia familiar</SectionHeading>
            <KitChecklist />

            <SectionHeading section={section("tsunami")}>Si está cerca de la costa</SectionHeading>
            <div className="guide-callout">
              <p>Un sismo fuerte o largo, que dificulte mantenerse en pie, puede ser una señal natural de tsunami, igual que un retiro repentino del mar o un ruido fuerte desde el océano. <strong>Aléjese de la playa hacia zonas altas o tierra adentro sin esperar un aviso</strong>, y siga las instrucciones de SINAPROC.</p>
            </div>
            <p>Los centros de NOAA emiten boletines con niveles distintos: <em>mensaje informativo</em> (no se espera amenaza), <em>vigilancia</em> (posible amenaza en evaluación), <em>aviso</em> (posibles corrientes peligrosas) y <em>alerta</em> (tsunami peligroso posible o confirmado). La magnitud de un sismo, por sí sola, no indica si habrá tsunami; Telúrica nunca lo deduce.</p>

            <SectionHeading section={section("oficial")}>Dónde consultar información oficial</SectionHeading>
            <OfficialLinks />

            <SectionHeading section={section("preguntas")} />
            <Faq />

            <p className="guide-disclaimer">
              Esta guía es informativa y general. Telúrica no predice terremotos ni reemplaza los sistemas oficiales de alerta y protección civil.
            </p>
          </article>
        </div>
      </main>
    </MotionConfig>
  );
}
