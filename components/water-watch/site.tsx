import Link from "next/link";
import type { CoolingMode, Lang } from "@/lib/types";

const paths = {
  drop: "M12 3c2 3.7 6 7.4 6 11a6 6 0 0 1-12 0c0-3.6 4-7.3 6-11ZM9 15c.2 1.3 1.2 2.3 2.5 2.5",
  bolt: "m13 2-8 12h6l-1 8 9-12h-6l1-8Z",
  sliders: "M4 7h16M4 17h16M9 4v6m6 4v6",
  pin: "M19 10c0 5-7 10-7 10s-7-5-7-10a7 7 0 1 1 14 0ZM12 10h.01",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2",
  server: "M5 4h14v16H5zM5 9h14M5 14h14M8 6.5h.01M8 11.5h.01M8 17h.01",
  layers: "m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5",
  sun: "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
  check: "m5 12 4 4L19 6",
  download: "M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4",
  shield: "M12 22s7-3.6 7-10V5l-7-3-7 3v7c0 6.4 7 10 7 10Zm-3-10 2 2 4-4",
  wave: "M2 8c3 0 3-3 5-3s3 3 5 3 3-3 5-3 2 3 5 3M2 14c3 0 3-3 5-3s3 3 5 3 3-3 5-3 2 3 5 3M2 20c3 0 3-3 5-3s3 3 5 3 3-3 5-3 2 3 5 3",
  edit: "m15 5 4 4M4 20l4-.8L20 7a2.8 2.8 0 0 0-4-4L4 15l0 5Z",
  sparkle: "m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z",
} as const;

export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

export const modeNames = {
  en: { EVAPORATIVE: "Evaporative", DRY: "Dry", HYBRID: "Hybrid" },
  es: { EVAPORATIVE: "Evaporativo", DRY: "Seco", HYBRID: "Híbrido" },
};
export const modes: CoolingMode[] = ["EVAPORATIVE", "DRY", "HYBRID"];
export const charlotte = "America/New_York";
const dateFormats = new Map<string, Intl.DateTimeFormat>();

export function number(value: number, digits = 0, lang: Lang = "en") {
  return new Intl.NumberFormat(lang === "es" ? "es-US" : "en-US", { maximumFractionDigits: digits }).format(value);
}

export function localTime(value: string, options: Intl.DateTimeFormatOptions, lang: Lang = "en") {
  const key = JSON.stringify([lang, options]);
  let formatter = dateFormats.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(lang === "es" ? "es-US" : "en-US", { ...options, timeZone: charlotte });
    dateFormats.set(key, formatter);
  }
  return formatter.format(new Date(value));
}

export function ModePill({ mode, lang = "en" }: { mode: CoolingMode; lang?: Lang }) {
  return <span className={`mode-pill mode-${mode.toLowerCase()}`}><i />{modeNames[lang][mode]}</span>;
}

type WorkspaceView = "operator" | "public";

export function workspaceHref(view: WorkspaceView, simulation: boolean, scenario?: "july") {
  if (!simulation) return `/${view}`;
  return `/${view}?workspace=simulation${scenario ? `&scenario=${scenario}` : ""}`;
}

export function SiteHeader({ active, lang = "en", simulation = false, onNavigate }: {
  active: "home" | WorkspaceView;
  lang?: Lang;
  simulation?: boolean;
  onNavigate?: (href: string) => boolean;
}) {
  const landing = active === "home";
  const tabs = landing
    ? [["how", "#how-it-works", "How it works"], ["scenario", "#drought-scenario", "Drought scenario"], ["public", "/public", "Community water"]]
    : lang === "es"
    ? [["home", "/", "Inicio"], ["operator", workspaceHref("operator", simulation), simulation ? "Simulador" : "Operaciones"],
      ["public", workspaceHref("public", simulation), simulation ? "Informe simulado" : "Vista pública"]]
    : [["home", "/", "Overview"], ["operator", workspaceHref("operator", simulation), simulation ? "Simulator" : "Operations"],
      ["public", workspaceHref("public", simulation), simulation ? "Simulation report" : "Community water"]];
  const guard = onNavigate
    ? (href: string) => (event: { preventDefault: () => void }) => { if (!onNavigate(href)) event.preventDefault(); }
    : undefined;
  return (
    <header className={landing ? "site-header landing-header" : "site-header"}>
      <a className="skip-link" href="#main">{lang === "es" ? "Ir al contenido" : "Skip to content"}</a>
      <div className="site-width site-header-inner">
        <Link href="/" onNavigate={guard?.("/")} aria-label="Water Watch" className="brand"><span className="brand-mark"><Icon name="drop" /></span><span>Water<strong>Watch</strong></span></Link>
        <nav aria-label={lang === "es" ? "Navegación principal" : "Main navigation"}>
          {tabs.map(([id, url, label]) => <Link key={id} href={url} onNavigate={guard?.(url)} aria-current={active === id ? "page" : undefined}>{label}</Link>)}
        </nav>
        {landing
          ? <Link href={workspaceHref("operator", true, "july")} className="button button-dark landing-launch"><Icon name="sliders" /> Open simulator</Link>
          : <span className="header-location"><Icon name="pin" /> Charlotte, NC</span>}
      </div>
    </header>
  );
}

export function Footer({ lang = "en", simulation = false }: { lang?: Lang; simulation?: boolean }) {
  const description = simulation
    ? { en: "Simulated conditions and modeled facility estimates. Simulation records stay in this browser.",
      es: "Condiciones simuladas y datos estimados de la instalación. Los registros de simulación se guardan en este navegador." }
    : { en: "Forecast inputs include NOAA, the U.S. Drought Monitor, and EIA-930. Facility water and energy figures are modeled.",
      es: "El pronóstico usa datos de NOAA, U.S. Drought Monitor y EIA-930. Las cifras de agua y energía de la instalación son estimaciones." };
  return <footer className="site-width site-footer">
    <span className="footer-brand"><Icon name="wave" /> Water Watch</span>
    <p>{description[lang]}</p>
  </footer>;
}
