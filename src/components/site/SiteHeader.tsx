import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronDown, MoreHorizontal } from "lucide-react";
import { motion } from "motion/react";
import { DESKTOP_MORE, DESKTOP_NAV, NAV, PRIMARY_NAV, SECONDARY_NAV } from "./nav-items";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useSeismicPeriod } from "@/features/seismic/queries";
import { fmtTime } from "@/features/seismic/format";
import { Drawer, DrawerClose, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";
import { LiveBadge } from "@/components/seismic/live";
import { Magnet } from "@/components/reactbits";
import { Logo as BrandLogo } from "@/components/brand/Logo";
import { cn } from "@/lib/utils";

function SyncStatus() {
  const { data, isFetching, isError } = useSeismicPeriod("7d");
  const failing = data?.sources.filter((s) => (s.id === "usgs" || s.id === "emsc") && s.state !== "operativa" && s.state !== "con_retraso").length ?? 0;
  const tone = isError || failing === 2 ? "bg-destructive" : failing ? "bg-warn" : data ? "bg-ok" : "bg-muted-foreground";
  const text = isError
    ? "Error de sincronización"
    : !data
      ? "Consultando fuentes…"
      : `${failing ? `${2 - failing}/2 fuentes` : "Fuentes al día"} · ${fmtTime(data.generatedAt)}`;
  return (
    <Link to="/fuentes" className="group hidden items-center gap-2 meta hover:text-foreground 2xl:flex" title="Ver estado de las fuentes">
      <span className="relative flex size-2">
        {isFetching && <span className={cn("absolute inline-flex size-full rounded-full animate-blip", tone)} />}
        <span className={cn("relative inline-flex size-2 rounded-full", tone)} />
      </span>
      <span>{text}</span>
    </Link>
  );
}

export function Logo() {
  return (
    <Link to="/resumen" className="group shrink-0 transition-opacity hover:opacity-90" aria-label="Telúrica — inicio">
      <BrandLogo />
    </Link>
  );
}

const navLink = "group relative block whitespace-nowrap rounded-full px-3 py-1.5 text-[0.95rem] text-foreground/85 transition-colors hover:text-foreground data-[status=active]:text-primary-foreground";

/** Menú "Más" del escritorio: secciones secundarias en un desplegable accesible. */
function DesktopMore() {
  const path = useRouterState({ select: (st) => st.location.pathname });
  const active = DESKTOP_MORE.some((n) => path.startsWith(n.to));
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={cn("flex items-center gap-1 rounded-full px-3 py-1.5 text-[0.95rem] transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary", active ? "bg-primary text-primary-foreground" : "text-foreground/85")}>
        Más <ChevronDown className="size-4" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-64 border-hairline bg-background/95 p-1.5 backdrop-blur">
        {DESKTOP_MORE.map((n) => (
          <DropdownMenuItem key={n.to} asChild className="cursor-pointer rounded-lg px-3 py-2.5">
            <Link to={n.to} className="flex items-start gap-3 data-[status=active]:text-primary">
              <n.icon className="mt-0.5 size-4 text-primary" aria-hidden="true" />
              <span className="flex flex-col"><span>{n.label}</span><span className="meta">{n.hint}</span></span>
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur-md supports-[backdrop-filter]:bg-background/88">
      <div className="mx-auto flex min-h-16 max-w-[1800px] items-center gap-3 px-4 py-2 lg:gap-5 lg:px-8">
        <Logo />
        <nav aria-label="Principal" className="hidden min-w-0 lg:block">
          <ul className="flex items-center gap-0.5 rounded-full border border-hairline bg-surface/60 p-1">
            {DESKTOP_NAV.map((n) => (
              <li key={n.to}>
                <Link to={n.to} className={navLink}>
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-primary" transition={{ type: "spring", bounce: 0.2, duration: 0.45 }} />
                      )}
                      <span className="relative">{n.label}</span>
                    </>
                  )}
                </Link>
              </li>
            ))}
            <li><DesktopMore /></li>
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-4">
          <SyncStatus />
          <Magnet strength={0.2}>
            <Link to="/alertas" aria-label="Estado en vivo y alertas" className="inline-flex min-h-10 items-center">
              <span className="min-[30rem]:hidden"><LiveBadge compact /></span><span className="hidden min-[30rem]:inline"><LiveBadge /></span>
            </Link>
          </Magnet>
        </div>
      </div>
    </header>
  );
}

const dockItem =
  "flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[0.8rem] font-medium text-muted-foreground transition-colors data-[status=active]:bg-primary/12 data-[status=active]:text-primary";

/** Navegación inferior en móvil: 4 secciones principales + menú "Más" (drawer). */
export function MobileDock() {
  return (
    <nav aria-label="Principal (móvil)" className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-background/95 px-2 pt-1.5 backdrop-blur-md supports-[backdrop-filter]:bg-background/90 lg:hidden">
      <ul className="mx-auto grid max-w-md grid-cols-5 gap-1">
        {PRIMARY_NAV.map((n) => (
          <li key={n.to}>
            <Link to={n.to} className={dockItem}>
              <n.icon className="size-5" aria-hidden="true" />
              {n.label}
            </Link>
          </li>
        ))}
        <li>
          <Drawer shouldScaleBackground={false}>
            <DrawerTrigger className={cn(dockItem, "w-full")}>
              <MoreHorizontal className="size-5" aria-hidden="true" />
              Más
            </DrawerTrigger>
            <DrawerContent className="pb-safe max-h-[90dvh] overflow-y-auto">
              <DrawerHeader>
                <DrawerTitle className="font-display text-xl">Más secciones</DrawerTitle>
              </DrawerHeader>
              <ul className="grid gap-2 px-4 pb-6">
                {SECONDARY_NAV.map((n) => (
                  <li key={n.to}>
                    <DrawerClose asChild>
                    <Link
                      to={n.to}
                      className="flex items-center gap-4 rounded-xl border border-hairline bg-surface px-4 py-3.5 text-base data-[status=active]:border-primary/50 data-[status=active]:text-primary"
                    >
                      <n.icon className="size-5 text-primary" aria-hidden="true" />
                      <span className="flex flex-col">
                        {n.label}
                        <span className="meta">{n.hint}</span>
                      </span>
                    </Link>
                    </DrawerClose>
                  </li>
                ))}
              </ul>
            </DrawerContent>
          </Drawer>
        </li>
      </ul>
    </nav>
  );
}

export function SiteFooter() {
  const path = useRouterState({ select: state => state.location.pathname });
  if (path === "/terrenos") return <footer className="terrain-compact-footer"><p>Telúrica · Información orientativa, sin predicción ni certificación del terreno.</p><div><Link to="/fuentes">Fuentes y precisión</Link><span>Emergencias: 911</span></div></footer>;
  return (
    <footer className="border-t border-hairline pb-28 lg:pb-0">
      <div className="mx-auto grid max-w-[1600px] gap-8 px-4 py-10 text-sm text-muted-foreground md:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
        <div className="space-y-3">
          <Logo />
          <p className="max-w-md">
            Plataforma informativa. No predice terremotos ni reemplaza los avisos de SINAPROC ni de los sistemas oficiales de alerta.
          </p>
        </div>
        <div>
          <h2 className="meta mb-3 uppercase">Secciones</h2>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5">
            {NAV.map((n) => (
              <li key={n.to}>
                <Link to={n.to} className="hover:text-foreground">{n.label}</Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-2">
          <h2 className="meta mb-3 uppercase">Datos abiertos</h2>
          <p>USGS · EMSC (WebSocket en vivo) · NOAA</p>
          <a href="https://gh.ali360.cloudns.ch/pablo2611/telurica" target="_blank" rel="noreferrer" className="meta inline-block hover:text-foreground">GitHub · pablo2611/telurica ↗</a>
          <p className="meta">Límites: geoBoundaries (CC BY 4.0) · Mapa: OpenFreeMap / OSM</p>
          <p className="meta">Emergencias: SINAPROC · 911</p>
        </div>
      </div>
    </footer>
  );
}
