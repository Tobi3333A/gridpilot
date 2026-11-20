"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { DroughtLevel, Lang, PublicReport, PublicStatus } from "@/lib/types";
import { getLedger, getLedgerVerification, getPublicReport, getPublicStatus } from "./api";
import { downloadDemoCsv, downloadLiveCsv, publicDemoSnapshot, readDemoRecords, verifyDemo, type VerifyResult } from "./history";
import { Footer, Icon, localTime, ModePill, modeNames, number, SiteHeader, workspaceHref } from "./site";
import { WaterChart } from "./chart";

const copy = {
  en: {
    location: "Mecklenburg County · Charlotte, NC", title: "Community water outlook",
    subtitle: "Projected cooling water use and the facility’s record of operating decisions.",
    simulation: "Simulation workspace", simulationNote: "This outlook uses simulated inputs and approvals saved in this browser.",
    live: "Open live outlook", openSimulation: "Open simulation",
    promise: "Promise Kept", variance: "Variance Under Review", noForecast: "No published forecast",
    loading: "Loading the water outlook", statusError: "Water outlook unavailable",
    staleStatus: "Water outlook updates are unavailable. Showing the last successful result from",
    statusUnavailable: "The water outlook service is unavailable. Check again shortly.",
    simUnavailable: "The browser’s simulation history could not be read.",
    empty: "The latest cooling forecast will appear here when an operator approves it.",
    emptySimulation: "Approve a cooling schedule in this workspace to see its projected water use.",
    operator: "Open simulation controls", retry: "Retry", retrying: "Checking…",
    water: "Projected cooling water", first24: "First 24 hours of the forecast", modeled: "Modeled",
    cap: "Drought cap", noCap: "No modeled drought cap", capUsed: "of cap used", approved: "Approved",
    mode: "Current cooling mode", firstMode: "First scheduled mode", drought: "Drought level",
    ratio: "Evaporative cooling trade-off", ratioDetail: "Additional water per kWh saved versus dry cooling",
    electricity: "Cooling electricity", overrides: "Operator overrides",
    newerOverride: "The outlook includes an operator override. The hourly chart shows the last approved schedule.",
    forecast: "Published 72-hour forecast", hour: "Hour", perHour: "Water (gal)", scheduledMode: "Scheduled cooling mode",
    awaitingForecast: "Loading the approved forecast details…",
    noForecastDetails: "Hourly detail is unavailable for this approval.",
    forecastData: "View hourly forecast data", reportType: "Community summary", generated: "AI-assisted",
    reportTitle: "Cooling water and drought limits",
    ledger: "Decision log", ledgerSubtitle: "Operator approvals and overrides, with verifiable hash records.",
    loadingLog: "Loading audit records…", emptyLedger: "No decisions have been recorded yet.",
    logUnavailable: "The decision log is unavailable.", staleLog: "Updates to the decision log are unavailable. Showing the last successful result.",
    verify: "Verify ledger", verifying: "Verifying…", csv: "Download CSV", exporting: "Preparing CSV…",
    exported: "CSV download started.", csvError: "The CSV could not be downloaded. Try again.",
    time: "Recorded", event: "Decision", reason: "Reason", hash: "Record hash",
    good: "Ledger verified", count: "entries", bad: "Verification failed at entry",
    verifyError: "The ledger could not be verified. Try again.",
    kinds: { PLAN_APPROVED: "Schedule approved", OVERRIDE: "Operator override", METER_CHECK: "Meter check" },
    droughts: { NONE: "None", D0: "D0 Abnormally dry", D1: "D1 Moderate drought", D2: "D2 Severe drought", D3: "D3 Extreme drought", D4: "D4 Exceptional drought" },
  },
  es: {
    location: "Condado de Mecklenburg · Charlotte, NC", title: "Pronóstico de agua para la comunidad",
    subtitle: "Consumo previsto de agua para refrigeración y registro de decisiones operativas de la instalación.",
    simulation: "Espacio de simulación", simulationNote: "Este pronóstico utiliza datos simulados y aprobaciones guardadas en este navegador.",
    live: "Abrir pronóstico operativo", openSimulation: "Abrir simulación",
    promise: "Promesa cumplida", variance: "Desviación en revisión", noForecast: "Sin pronóstico publicado",
    loading: "Cargando el pronóstico de agua", statusError: "Pronóstico de agua no disponible",
    staleStatus: "No se pudo actualizar el pronóstico. Se muestran los últimos datos recibidos el",
    statusUnavailable: "El servicio de pronóstico de agua no está disponible. Inténtalo de nuevo en breve.",
    simUnavailable: "No se pudo leer el historial de simulación del navegador.",
    empty: "El pronóstico de refrigeración aparecerá aquí cuando el operador lo apruebe.",
    emptySimulation: "Aprueba un programa de refrigeración en este espacio para ver el consumo previsto de agua.",
    operator: "Abrir controles de simulación", retry: "Reintentar", retrying: "Comprobando…",
    water: "Agua prevista para refrigeración", first24: "Primeras 24 horas del pronóstico", modeled: "Estimado",
    cap: "Límite por sequía", noCap: "Sin límite por sequía en el modelo", capUsed: "del límite utilizado", approved: "Aprobado",
    mode: "Modo actual de refrigeración", firstMode: "Primer modo programado", drought: "Nivel de sequía",
    ratio: "Consumo en modo evaporativo", ratioDetail: "Agua adicional por kWh ahorrado frente al modo seco",
    electricity: "Electricidad para refrigeración", overrides: "Cambios del operador",
    newerOverride: "El pronóstico incluye un cambio del operador. El gráfico por hora muestra el último programa aprobado.",
    forecast: "Pronóstico publicado de 72 horas", hour: "Hora", perHour: "Agua (gal)", scheduledMode: "Modo de refrigeración programado",
    awaitingForecast: "Cargando los detalles del pronóstico aprobado…",
    noForecastDetails: "No están disponibles los datos por hora para esta aprobación.",
    forecastData: "Ver datos por hora", reportType: "Resumen para la comunidad", generated: "Con asistencia de IA",
    reportTitle: "Agua para refrigeración y límites por sequía",
    ledger: "Registro de decisiones", ledgerSubtitle: "Aprobaciones y cambios del operador con huellas digitales verificables.",
    loadingLog: "Cargando registros…", emptyLedger: "Todavía no se han registrado decisiones.",
    logUnavailable: "El registro de decisiones no está disponible.",
    staleLog: "No se pudo actualizar el registro. Se muestran los últimos datos recibidos.",
    verify: "Verificar registro", verifying: "Verificando…", csv: "Descargar CSV", exporting: "Preparando CSV…",
    exported: "Se inició la descarga del CSV.", csvError: "No se pudo descargar el CSV. Inténtalo de nuevo.",
    time: "Fecha y hora", event: "Decisión", reason: "Motivo", hash: "Huella del registro",
    good: "Registro verificado", count: "entradas", bad: "La verificación falló en la entrada",
    verifyError: "No se pudo verificar el registro. Inténtalo de nuevo.",
    kinds: { PLAN_APPROVED: "Programa aprobado", OVERRIDE: "Cambio del operador", METER_CHECK: "Lectura del medidor" },
    droughts: { NONE: "Ninguno", D0: "D0 Anormalmente seco", D1: "D1 Sequía moderada", D2: "D2 Sequía severa", D3: "D3 Sequía extrema", D4: "D4 Sequía excepcional" },
  },
} satisfies Record<Lang, { droughts: Record<DroughtLevel, string> } & Record<string, unknown>>;

type Resource<T> = {
  phase: "loading" | "ready" | "stale" | "unavailable";
  value: T | null;
  receivedAt: string;
};

const dateAndTime: Intl.DateTimeFormatOptions = {
  month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short",
};

async function loadSimulation() {
  return publicDemoSnapshot(readDemoRecords());
}

function sameStatus(left: PublicStatus, right: PublicStatus) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function useResource<T>(
  load: (signal: AbortSignal) => Promise<T>,
  enabled: boolean,
  local = false,
  equal?: (previous: T, next: T) => boolean,
) {
  const [resource, setResource] = useState<Resource<T>>({ phase: "loading", value: null, receivedAt: "" });
  const [attempt, setAttempt] = useState(0);
  const [retrying, setRetrying] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let active: AbortController | undefined;
    let stopped = false;
    const refresh = async () => {
      if (stopped || active) return;
      const controller = new AbortController();
      active = controller;
      const timeout = window.setTimeout(() => controller.abort(), 12_000);
      try {
        const next = await load(controller.signal);
        const receivedAt = new Date().toISOString();
        if (!stopped) setResource((previous) => ({
          phase: "ready",
          value: previous.value !== null && equal?.(previous.value, next) ? previous.value : next,
          receivedAt,
        }));
      } catch {
        if (!stopped) setResource((previous) => ({
          ...previous, phase: previous.value === null ? "unavailable" : "stale",
        }));
      } finally {
        window.clearTimeout(timeout);
        active = undefined;
        if (!stopped) setRetrying(false);
      }
    };
    void refresh();
    const refreshWhenVisible = () => { if (!document.hidden) void refresh(); };
    const timer = local ? undefined : window.setInterval(refreshWhenVisible, 10_000);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    if (local) window.addEventListener("storage", refreshWhenVisible);
    return () => {
      stopped = true;
      active?.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      if (local) window.removeEventListener("storage", refreshWhenVisible);
    };
  }, [attempt, enabled, equal, load, local]);
  const retry = () => {
    setRetrying(true);
    setAttempt((value) => value + 1);
  };
  return { ...resource, retry, retrying };
}

function summary(status: PublicStatus, lang: Lang): PublicReport {
  const gallons = number(status.todayWaterGal, 0, lang);
  const cap = status.dailyCapGal === null ? null : number(status.dailyCapGal, 0, lang);
  const within = status.dailyCapGal !== null && status.todayWaterGal <= status.dailyCapGal;
  const paragraphs = lang === "es"
    ? [
      `Se prevé que la instalación use ${gallons} galones de agua para refrigeración durante las primeras 24 horas del pronóstico. ${cap === null ? "El modelo no aplica un límite por sequía." : within ? `El consumo previsto está dentro del límite de ${cap} galones.` : `El consumo previsto supera el límite de ${cap} galones.`}`,
      "La refrigeración seca reduce el consumo de agua y puede aumentar el consumo de electricidad. El programa de refrigeración tiene en cuenta la sequía y la demanda eléctrica.",
    ]
    : [
      `The facility is forecast to use ${gallons} gallons of cooling water in the first 24 hours. ${cap === null ? "No drought cap applies in the model." : within ? `Projected use is within the ${cap}-gallon drought cap.` : `Projected use exceeds the ${cap}-gallon drought cap.`}`,
      "Dry cooling uses less water and can require more electricity. The cooling schedule accounts for drought conditions and electricity demand.",
    ];
  return { title: copy[lang].reportTitle, paragraphs, keyNumbers: [] };
}

export function PublicView({ simulation }: { simulation: boolean }) {
  const [lang, setLang] = useState<Lang>("en");
  const fixture = useResource(loadSimulation, simulation, true);
  const outlook = useResource(getPublicStatus, !simulation, false, sameStatus);
  const ledger = useResource(getLedger, !simulation);
  const outlookResource = simulation ? fixture : outlook;
  const ledgerResource = simulation ? fixture : ledger;
  const status = simulation ? fixture.value?.status : outlook.value;
  const entries = (simulation ? fixture.value?.entries : ledger.value) ?? [];
  const hasForecast = status != null && status.badge !== "NO_PLAN" && status.lastApprovedAt !== null;
  const [report, setReport] = useState<{ status: PublicStatus; lang: Lang; data: PublicReport }>();
  const [verified, setVerified] = useState<{ hash: string; result: VerifyResult | "pending" | "error" }>();
  const [csv, setCsv] = useState<"pending" | "ready" | "error">();
  const requestVerify = useRef<AbortController | null>(null);
  const requestCsv = useRef<AbortController | null>(null);
  const words = copy[lang];

  const approvedAt = status?.lastApprovedAt;
  const published = simulation ? fixture.value?.approved?.entry : entries.find(
    (entry) => entry.kind === "PLAN_APPROVED" && entry.created_at === approvedAt,
  );
  const currentDecision = !simulation && approvedAt ? entries.find((entry) => entry.hash === status?.latestEntryHash) : undefined;
  const includesOverride = currentDecision?.kind === "OVERRIDE" && Date.parse(currentDecision.created_at) > Date.parse(approvedAt ?? "");
  const badge = status?.badge === "PROMISE_KEPT" ? words.promise : words.variance;
  const cap = status?.dailyCapGal ?? null;
  const capUsed = hasForecast && cap !== null && cap > 0 ? status.todayWaterGal / cap : null;
  const generated = report && report.status === status && report.lang === lang ? report.data : null;
  const displayReport = hasForecast ? generated ?? summary(status, lang) : null;
  const latestHash = entries[0]?.hash;
  const verification = verified && verified.hash === latestHash ? verified.result : undefined;
  const verifying = verified?.result === "pending";
  const logReady = ledgerResource.phase === "ready" && entries.length > 0;

  useEffect(() => {
    if (simulation || !hasForecast) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 20_000);
    void getPublicReport(status, lang, controller.signal).then((data) => {
      if (!controller.signal.aborted) setReport({ status, lang, data });
    }).catch(() => {
      // The deterministic summary remains available when the report service is unavailable.
    }).finally(() => window.clearTimeout(timer));
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [simulation, hasForecast, status, lang]);

  useEffect(() => () => {
    requestVerify.current?.abort();
    requestCsv.current?.abort();
  }, []);

  async function verify() {
    if (!latestHash || requestVerify.current) return;
    const hash = latestHash;
    const controller = new AbortController();
    requestVerify.current = controller;
    const timer = window.setTimeout(() => {
      if (controller.signal.aborted) return;
      controller.abort();
      setVerified({ hash, result: "error" });
    }, 12_000);
    setVerified({ hash, result: "pending" });
    try {
      const result = simulation ? await verifyDemo() : await getLedgerVerification(controller.signal);
      if (!controller.signal.aborted) setVerified({ hash, result });
    } catch {
      if (!controller.signal.aborted) setVerified({ hash, result: "error" });
    } finally {
      window.clearTimeout(timer);
      requestVerify.current = null;
    }
  }

  async function exportCsv() {
    if (requestCsv.current) return;
    const controller = new AbortController();
    requestCsv.current = controller;
    const timer = window.setTimeout(() => {
      if (controller.signal.aborted) return;
      controller.abort();
      setCsv("error");
    }, 15_000);
    setCsv("pending");
    try {
      if (simulation) downloadDemoCsv(entries);
      else await downloadLiveCsv(controller.signal);
      if (!controller.signal.aborted) setCsv("ready");
    } catch {
      if (!controller.signal.aborted) setCsv("error");
    } finally {
      window.clearTimeout(timer);
      requestCsv.current = null;
    }
  }

  const time = (value: string) => localTime(value, dateAndTime, lang);
  const staleOutlook = outlookResource.phase === "stale";

  return (
    <div lang={lang}>
      <SiteHeader active="public" lang={lang} simulation={simulation} />
      <main id="main" tabIndex={-1} className="site-width dashboard public-page">
        <div className="dashboard-banner public-banner">
          <div>
            <p className="eyebrow"><Icon name="pin" /> {words.location}</p>
            <h1>{words.title}</h1>
            <p>{words.subtitle}</p>
          </div>
          <div className="language-switch" role="group" aria-label={lang === "en" ? "Display language" : "Idioma de la página"}>
            <button lang="en" type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>English</button>
            <button lang="es" type="button" aria-pressed={lang === "es"} onClick={() => setLang("es")}>Español</button>
          </div>
        </div>
        {simulation && <div className="notice public-workspace">
          <span className="tag tag-amber">{words.simulation}</span>
          <span>{words.simulationNote}</span>
          <Link href={workspaceHref("public", false)} className="text-link">{words.live}</Link>
        </div>}
        {staleOutlook && <div className="notice notice-amber resource-notice" role="status">
          <span>{words.staleStatus} <time dateTime={outlookResource.receivedAt}>{time(outlookResource.receivedAt)}</time>.</span>
          <button type="button" className="button button-outline" onClick={outlookResource.retry} disabled={outlookResource.retrying}>{outlookResource.retrying ? words.retrying : words.retry}</button>
        </div>}
        <section className="panel reservoir-panel" aria-labelledby="water-outlook" aria-busy={outlookResource.phase === "loading" || outlookResource.retrying}>
          <div className="reservoir-info">
            {hasForecast ? <>
              <div className="tag-row">
                <span className={`promise-badge status-${status.badge.toLowerCase()}`}><Icon name={status.badge === "PROMISE_KEPT" ? "check" : "shield"} /> {badge}</span>
              </div>
              <h2 id="water-outlook" className="eyebrow public-water-heading"><Icon name="drop" /> {words.water}</h2>
              <div className="water-total"><strong>{number(status.todayWaterGal, 0, lang)}</strong> <span>gal</span></div>
              <p>{words.first24} · {words.modeled}</p>
              <p className="water-cap">{cap === null ? words.noCap : `${words.cap} · ${number(cap, 0, lang)} gal`}</p>
              {status.lastApprovedAt && <small>{words.approved} <time dateTime={status.lastApprovedAt}>{time(status.lastApprovedAt)}</time></small>}
            </> : outlookResource.phase === "loading" ? <>
              <h2 id="water-outlook" role="status">{words.loading}</h2>
            </> : outlookResource.phase === "unavailable" ? <>
              <h2 id="water-outlook">{words.statusError}</h2>
              <p role="status">{simulation ? words.simUnavailable : words.statusUnavailable}</p>
              <div className="ledger-actions">
                <button type="button" className="button button-dark" onClick={outlookResource.retry} disabled={outlookResource.retrying}>{outlookResource.retrying ? words.retrying : words.retry}</button>
                {!simulation && <Link href={workspaceHref("public", true)} className="button button-outline">{words.openSimulation}</Link>}
              </div>
            </> : <>
              <h2 id="water-outlook">{words.noForecast}</h2>
              <p>{simulation ? words.emptySimulation : words.empty}</p>
              {simulation && <Link href={workspaceHref("operator", true, "july")} className="button button-dark"><Icon name="sliders" /> {words.operator}</Link>}
            </>}
          </div>
          <div className="tank-visual" aria-hidden={capUsed === null || undefined} role={capUsed === null ? undefined : "meter"}
            aria-label={capUsed === null ? undefined : words.cap}
            aria-valuemin={capUsed === null ? undefined : 0}
            aria-valuemax={capUsed === null ? undefined : 100}
            aria-valuenow={capUsed === null ? undefined : Math.min(100, capUsed * 100)}
            aria-valuetext={capUsed === null ? undefined : `${number(capUsed * 100, 1, lang)}% ${words.capUsed}`}>
            <span className="tank-tick tank-tick-top">{capUsed === null ? "" : "100%"}</span>
            <div className="tank">
              <div className="tank-grid" />
              {capUsed !== null && <div className="tank-liquid" data-over={capUsed > 1} style={{ height: `${Math.min(1, capUsed) * 100}%` }} />}
              <div className="tank-label">
                <Icon name="drop" />
                {capUsed === null ? (hasForecast && <span>{words.noCap}</span>) : <><strong>{number(capUsed * 100, 1, lang)}%</strong><span>{words.capUsed}</span></>}
              </div>
            </div>
            <span className="tank-tick tank-tick-bottom">{capUsed === null ? "" : "0%"}</span>
          </div>
        </section>

        {hasForecast && <>
          {includesOverride && <div className="notice">{words.newerOverride}</div>}
          <div className="metrics-grid public-metrics">
            <div className="metric"><span className="metric-name"><Icon name="server" /> {simulation ? words.firstMode : words.mode}</span><div>{status.currentMode ? <ModePill mode={status.currentMode} lang={lang} /> : "—"}</div></div>
            <div className="metric"><span className="metric-name"><Icon name="sun" /> {words.drought}</span><div><strong>{status.droughtLevel ? words.droughts[status.droughtLevel] : "—"}</strong></div></div>
            <div className="metric"><span className="metric-name"><Icon name="wave" /> {words.ratio}</span><div><strong>{number(status.avgRatioGalPerKWh, 1, lang)}</strong> <span>gal/kWh</span></div><small>{words.ratioDetail} · {words.modeled}</small></div>
            <div className="metric"><span className="metric-name"><Icon name="bolt" /> {words.electricity}</span><div><strong>{number(status.todayCoolingMWh, 1, lang)}</strong> <span>MWh</span></div><small>{words.modeled}</small></div>
            <div className="metric"><span className="metric-name"><Icon name="edit" /> {words.overrides}</span><div><strong>{number(status.overridesToday, 0, lang)}</strong></div></div>
          </div>

          <div className="public-story">
            <section className="panel public-chart" aria-labelledby="public-forecast-heading" aria-busy={ledgerResource.phase === "loading"}>
              <div className="panel-heading">
                <h2 id="public-forecast-heading">{words.forecast}</h2>
                {published && <p className="forecast-meta">{words.approved} <time dateTime={published.created_at}>{time(published.created_at)}</time> · {words.modeled}</p>}
              </div>
              {published?.payload.hours.length ? <>
                <WaterChart hours={published.payload.hours} lang={lang} />
                <details className="forecast-data">
                  <summary>{words.forecastData}</summary>
                  <div className="table-scroll" role="region" aria-label={words.forecastData} tabIndex={0}>
                    <table>
                      <thead><tr><th scope="col">{words.hour}</th><th scope="col">{words.perHour}</th><th scope="col">{words.scheduledMode}</th></tr></thead>
                      <tbody>{published.payload.hours.map((hour) => <tr key={hour.time}>
                        <td><time dateTime={hour.time}>{time(hour.time)}</time></td>
                        <td>{number(hour.waterGal, 0, lang)}</td><td>{modeNames[lang][hour.mode]}</td>
                      </tr>)}</tbody>
                    </table>
                  </div>
                </details>
              </> : <p role="status">{ledgerResource.phase === "loading" ? words.awaitingForecast : words.noForecastDetails}</p>}
            </section>
            {displayReport && <section className="panel community-report" aria-labelledby="community-summary-heading">
              <div className="panel-heading"><p className="eyebrow">{words.reportType}{generated ? ` · ${words.generated}` : ""}</p><h2 id="community-summary-heading">{displayReport.title}</h2></div>
              {displayReport.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
              {displayReport.keyNumbers.length > 0 && <dl>{displayReport.keyNumbers.map(({ label, value }, index) => <div key={index}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
            </section>}
          </div>
        </>}

        <section className="panel ledger-panel" aria-labelledby="ledger-title" aria-busy={ledgerResource.phase === "loading" || ledgerResource.retrying}>
          <div className="ledger-heading">
            <div className="panel-heading"><h2 id="ledger-title">{words.ledger}</h2><p>{words.ledgerSubtitle}</p></div>
            {entries.length > 0 && <div className="ledger-actions">
              <button type="button" className="button button-outline" disabled={!logReady || verifying} onClick={() => void verify()}><Icon name="shield" /> {verifying ? words.verifying : words.verify}</button>
              <button type="button" className="button button-outline" disabled={!logReady || csv === "pending"} onClick={() => void exportCsv()}><Icon name="download" /> {csv === "pending" ? words.exporting : words.csv}</button>
            </div>}
          </div>
          {(ledgerResource.phase === "stale" || ledgerResource.phase === "unavailable") && <div className="notice notice-amber resource-notice" role="status">
            <span>{ledgerResource.phase === "stale" ? words.staleLog : words.logUnavailable}</span>
            <button type="button" className="button button-outline" onClick={ledgerResource.retry} disabled={ledgerResource.retrying}>{ledgerResource.retrying ? words.retrying : words.retry}</button>
          </div>}
          <div aria-live="polite">
            {verification === "error" && <div className="notice notice-amber">{words.verifyError}</div>}
            {typeof verification === "object" && (
              <div className={`notice ${verification.ok ? "notice-green" : "notice-amber"}`}>
                <Icon name={verification.ok ? "check" : "shield"} />
                {verification.ok ? `${words.good} · ${number(verification.count, 0, lang)} ${words.count}` : `${words.bad} #${verification.brokenAtId}`}
              </div>
            )}
            {(csv === "ready" || csv === "error") && <div className={`notice ${csv === "ready" ? "notice-green" : "notice-amber"}`}>{csv === "ready" ? words.exported : words.csvError}</div>}
          </div>
          {entries.length > 0 && <div className="table-scroll" role="region" aria-labelledby="ledger-title" tabIndex={0}><table>
            <thead><tr><th scope="col">{words.time}</th><th scope="col">{words.event}</th><th scope="col">{words.reason}</th><th scope="col">{words.hash}</th></tr></thead>
            <tbody>{entries.slice(0, 10).map((entry) => (
              <tr key={entry.id}>
                <td><time dateTime={entry.created_at}>{time(entry.created_at)}</time></td>
                <td><span className={`tag ${entry.kind === "OVERRIDE" ? "tag-amber" : "tag-pale"}`}>{words.kinds[entry.kind]}</span></td>
                <td>{entry.reason ?? "—"}</td><td><code title={entry.hash}>{entry.hash.slice(0, 10)}</code></td>
              </tr>
            ))}</tbody>
          </table></div>}
          {ledgerResource.phase === "loading" && <p className="empty-ledger" role="status">{words.loadingLog}</p>}
          {ledgerResource.phase === "ready" && entries.length === 0 && <p className="empty-ledger">{words.emptyLedger}</p>}
        </section>
      </main>
      <Footer lang={lang} simulation={simulation} />
    </div>
  );
}
