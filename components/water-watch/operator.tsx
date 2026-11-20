"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { CoolingMode, ExplainResult, Plan, Scenario } from "@/lib/types";
import { getExplanation, getPlan } from "./api";
import { WaterChart } from "./chart";
import {
  baseline, demoPlan, droughtLevels, droughtNames, gridNames, isSimulation, julyHeat, overridePlan, sampleExplain, scenarioKey,
} from "./demo";
import { submitPlan } from "./history";
import { Footer, Icon, localTime, ModePill, modeNames, modes, number, SiteHeader, workspaceHref } from "./site";

const feedNames = { noaa: "NOAA weather", drought: "U.S. Drought Monitor", eia: "EIA-930 grid demand" } as const;
const feeds = Object.keys(feedNames) as (keyof typeof feedNames)[];
const dateAndHour: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", hour: "numeric" };
const clock: Intl.DateTimeFormatOptions = { weekday: "short", hour: "numeric" };
const windowStarts = [0, 24, 48];
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const delta = new Intl.NumberFormat("en-US", { signDisplay: "exceptZero", maximumFractionDigits: 0 });

function forecastEnd(plan: Plan) {
  return Date.parse(plan.hours[71].time) + 3_600_000;
}

type Forecast =
  | { phase: "loading"; previous?: Plan }
  | { phase: "unavailable"; previous?: Plan; problem?: "expired" }
  | { phase: "ready"; plan: Plan };
type Mutation = "override" | "publish";
type Notice = { type: "error" | "saved" | "published"; text: string };
type Change =
  | { type: "scenario"; scenario: Scenario }
  | { type: "refresh" }
  | { type: "navigate"; href: string }
  | { type: "hour"; index?: number; focusEditor?: boolean };

export function OperatorView({ simulation, startJuly }: { simulation: boolean; startJuly: boolean }) {
  const router = useRouter();
  const [scenario, setScenario] = useState<Scenario>(startJuly ? julyHeat : baseline);
  const [forecast, setForecast] = useState<Forecast>({ phase: "loading" });
  const [request, setRequest] = useState(0);
  const [draft, setDraft] = useState<{ base: Plan; plan: Plan }>();
  const [receipt, setReceipt] = useState<{ plan: Plan; hash: string; time: string }>();
  const [selected, setSelected] = useState<number>();
  const [mode, setMode] = useState<CoolingMode>("EVAPORATIVE");
  const [reason, setReason] = useState("");
  const [writing, setWriting] = useState<Mutation>();
  const [notice, setNotice] = useState<Notice>();
  const [ai, setAi] = useState<{ plan: Plan; result: ExplainResult | null }>();
  const [confirmation, setConfirmation] = useState<Change>();
  const mutation = useRef<Mutation | undefined>(undefined);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const hourRef = useRef<HTMLHeadingElement>(null);
  const pickerRef = useRef<HTMLSelectElement>(null);
  const focusEditor = useRef(false);

  const simulated = useMemo(() => simulation ? demoPlan(scenario) : undefined, [simulation, scenario]);
  const base = simulation ? simulated : forecast.phase === "ready" ? forecast.plan : forecast.previous;
  const activeDraft = draft && draft.base === base ? draft.plan : undefined;
  const plan = activeDraft ?? base;
  const liveReady = !simulation && forecast.phase === "ready";
  const fallback = !simulation && base ? feeds.filter((feed) => base.sources[feed] === "fallback") : [];
  const writeLocked = !plan || (!simulation && (!liveReady || fallback.length > 0));
  const publication = receipt?.plan === plan ? receipt : undefined;
  const selectedHour = selected === undefined ? undefined : plan?.hours[selected];
  const overridePreview = useMemo(() => {
    if (!plan || !selectedHour || selected === undefined || selectedHour.mode === mode) return;
    const updated = overridePlan(plan, selected, mode);
    const hour = updated.hours[selected];
    return {
      schedule: updated,
      hour,
      waterChange: hour.waterGal - selectedHour.waterGal,
      electricityChange: hour.coolingKWh - selectedHour.coolingKWh,
    };
  }, [mode, plan, selected, selectedHour]);
  const overrideDirty = Boolean(selectedHour && (selectedHour.mode !== mode || reason.length > 0));
  const unpublished = Boolean(activeDraft && !publication);
  const cap = plan?.dailyCapGal ?? null;
  const usedPercentage = plan && cap !== null ? plan.totals.first24hWaterGal / cap * 100 : null;
  const explanations = plan && ai?.plan === plan ? ai.result : undefined;
  const usableAnalysis = explanations && (explanations.cards.length > 0 || plan?.switches.length === 0) ? explanations : null;
  const waitingNotes = liveReady && explanations === undefined;
  const displayNotes = plan && (usableAnalysis ?? sampleExplain(plan, simulation));
  const workspaceLabel = simulation ? "Scenario simulator" : "Cooling operations";
  const publishLabel = simulation ? "Save simulation" : "Publish schedule";
  const operationsHref = workspaceHref("operator", false);
  const simulationHref = workspaceHref("operator", true);
  const reportHref = workspaceHref("public", simulation);

  useEffect(() => {
    if (simulation) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(22_000)]);
    const url = "/api/plan?" + scenarioKey(baseline);
    void getPlan(url, signal).then((result) => {
      if (controller.signal.aborted) return;
      if (isSimulation(result.scenario) || forecastEnd(result) <= Date.now()) {
        throw new Error("The service did not return a current operational forecast.");
      }
      setForecast({ phase: "ready", plan: result });
    }).catch(() => {
      if (!controller.signal.aborted) {
        setForecast((current) => ({ phase: "unavailable", previous: current.phase === "ready" ? current.plan : current.previous }));
      }
    });
    return () => controller.abort();
  }, [simulation, request]);

  // Keep the last successful schedule visible while explanation generation runs independently.
  useEffect(() => {
    if (!liveReady || !plan) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(22_000)]);
    void getExplanation(plan, signal).then(
      (result) => { if (!controller.signal.aborted) setAi({ plan, result }); },
      () => { if (!controller.signal.aborted) setAi({ plan, result: null }); },
    );
    return () => controller.abort();
  }, [liveReady, plan]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (confirmation && !dialog.open) dialog.showModal();
    else if (!confirmation && dialog.open) dialog.close();
  }, [confirmation]);

  useEffect(() => {
    if (selected === undefined || !focusEditor.current) return;
    focusEditor.current = false;
    hourRef.current?.focus();
  }, [selected]);

  useEffect(() => {
    if (!overrideDirty && !unpublished) return;
    function beforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [overrideDirty, unpublished]);

  function applyChange(change: Change) {
    if (change.type === "navigate") {
      router.push(change.href);
      return;
    }
    if (change.type === "hour") {
      setSelected(change.index);
      const hour = change.index === undefined ? undefined : plan?.hours[change.index];
      if (hour) setMode(hour.mode);
      setReason("");
      focusEditor.current = Boolean(change.focusEditor);
      if (change.index === undefined) pickerRef.current?.focus();
      return;
    }

    setSelected(undefined);
    setReason("");
    setDraft(undefined);
    setNotice(undefined);
    if (change.type === "scenario") {
      setScenario(change.scenario);
      return;
    }
    setForecast({ phase: "loading", previous: base });
    setRequest((value) => value + 1);
  }

  function requestChange(change: Change) {
    if (mutation.current) return;
    if (change.type === "hour" && change.index === selected) {
      if (change.focusEditor) hourRef.current?.focus();
      return;
    }
    if (overrideDirty || (change.type !== "hour" && unpublished)) {
      setConfirmation(change);
      return;
    }
    applyChange(change);
  }

  function allowNavigation(href: string) {
    if (href === window.location.pathname + window.location.search) return true;
    if (mutation.current) return false;
    if (!overrideDirty && !unpublished) return true;
    setConfirmation({ type: "navigate", href });
    return false;
  }

  function guardLink(href: string, event: { preventDefault(): void }) {
    if (!allowNavigation(href)) event.preventDefault();
  }

  function requireCurrentForecast(current: Plan) {
    if (simulation || forecastEnd(current) > Date.now()) return true;
    setForecast({ phase: "unavailable", previous: base, problem: "expired" });
    return false;
  }

  async function saveOverride(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!plan || !base || !overridePreview || writeLocked || mutation.current || selected === undefined || reason.trim().length < 10) return;
    if (!requireCurrentForecast(plan)) return;
    const updated = overridePreview.schedule;
    mutation.current = "override";
    setWriting("override");
    setNotice(undefined);
    try {
      await submitPlan({ kind: "OVERRIDE", plan: updated, reason: reason.trim(), overrideHourIndex: selected, overrideMode: mode }, simulation);
      setDraft({ base, plan: updated });
      setReason("");
      setNotice({ type: "saved", text: simulation
        ? "Override recorded. Save the simulation to update its water report."
        : "Override recorded in the public activity log. Publish to approve the revised schedule." });
    } catch {
      setNotice({ type: "error", text: "The override could not be confirmed. Check the activity log before retrying." });
    } finally {
      mutation.current = undefined;
      setWriting(undefined);
    }
  }

  async function publish() {
    if (!plan || writeLocked || mutation.current || overrideDirty || publication) return;
    if (!requireCurrentForecast(plan)) return;
    mutation.current = "publish";
    setWriting("publish");
    setNotice(undefined);
    try {
      const entry = await submitPlan({ kind: "PLAN_APPROVED", plan }, simulation);
      setReceipt({ plan, hash: entry.hash, time: entry.created_at });
      setNotice({ type: "published", text: simulation ? "Simulation saved to this browser." : "Cooling schedule published." });
    } catch {
      setNotice({ type: "error", text: simulation
        ? "The simulation could not be saved. Check your browser’s storage access and try again."
        : "Publication could not be confirmed. Check the activity log before retrying." });
    } finally {
      mutation.current = undefined;
      setWriting(undefined);
    }
  }

  const stats = plan ? [
    { icon: "drop", title: "Cooling water", value: number(plan.totals.waterGal), unit: "gal", detail: "Estimated over 72 hours" },
    { icon: "bolt", title: "Cooling electricity", value: number(plan.totals.coolingMWh, 1), unit: "MWh", detail: "Estimated over 72 hours" },
    { icon: "layers", title: "Combined cooling cost", value: currency.format(plan.totals.costUSD), unit: "", detail: "Estimated water and electricity cost" },
    { icon: "wave", title: "Additional water per kWh saved", value: number(plan.totals.avgRatioGalPerKWh, 1), unit: "gal/kWh", detail: "Modeled evaporative cooling compared with dry cooling" },
  ] as const : [];
  const publishDetail = overrideDirty ? "Save or discard the current override edit before continuing."
    : writeLocked ? "Publication resumes when a forecast is available from all three feeds."
      : simulation ? "Update this browser’s simulation report."
        : "Make the reviewed schedule and water outlook available on the public dashboard.";
  const selectionNotice = confirmation?.type === "hour"
    ? "Changes to the selected hour will be discarded."
    : "Unpublished edits will be discarded. Recorded overrides stay in the activity log.";

  return (
    <>
      <SiteHeader active="operator" simulation={simulation} onNavigate={allowNavigation} />
      <main id="main" className="site-width dashboard" tabIndex={-1}>
        <header className="dashboard-banner">
          <div>
            <p className="eyebrow"><Icon name="pin" /> Charlotte, NC · Mecklenburg County</p>
            <h1>{workspaceLabel}</h1>
            <p>{simulation ? "Test how drought, temperature, and grid demand change the cooling schedule." : "Review and publish your facility’s 72-hour cooling schedule."}</p>
          </div>
          <div className="dashboard-banner-side">
            <span>Duke Energy Carolinas</span>
            {simulation
              ? <Link className="button button-glass" href={operationsHref} onNavigate={(event) => guardLink(operationsHref, event)}>Open cooling operations</Link>
              : <Link className="button button-glass" href={simulationHref} onNavigate={(event) => guardLink(simulationHref, event)}>Open scenario simulator</Link>}
          </div>
        </header>

        {simulation ? (
          <div className="notice operator-notice-actions">
            <span className="tag tag-amber">Simulation</span>
            <span>Inputs and results are illustrative. Saved scenarios are stored in this browser.</span>
            <Link className="text-link" href={reportHref} onNavigate={(event) => guardLink(reportHref, event)}>View simulation report</Link>
          </div>
        ) : (
          <div className="feed-bar">
            <div className="feeds" aria-label="Forecast sources">
              {feeds.map((feed) => (
                <span className="feed" key={feed}>
                  <i className={liveReady && base?.sources[feed] === "live" ? "dot dot-live" : "dot"} />
                  {feedNames[feed]} <small>{!base
                    ? forecast.phase === "loading" ? "Checking" : "Unavailable"
                    : !liveReady ? "Last available" : base.sources[feed] === "live" ? "Connected" : "Backup data"}</small>
                </span>
              ))}
            </div>
            <button className="text-link" type="button" disabled={forecast.phase === "loading" || Boolean(writing)}
              onClick={() => requestChange({ type: "refresh" })}>Refresh forecast</button>
          </div>
        )}

        {!simulation && fallback.length > 0 && (
          <div className="notice notice-amber" role="status">
            Backup inputs from {fallback.map((feed) => feedNames[feed]).join(", ")} are in use. Overrides and publication are paused.
          </div>
        )}
        {!simulation && base && forecast.phase !== "ready" && (
          <div className={"notice " + (forecast.phase === "unavailable" ? "notice-amber" : "")} role="status">
            {forecast.phase === "loading" ? "Refreshing forecast. Showing the previous schedule."
              : forecast.problem === "expired" ? "This forecast window ended. Refresh the forecast to continue."
                : "Refresh failed. Showing the last available schedule. Publication is paused."}
          </div>
        )}

        {!plan ? (
          <section className="panel forecast-state" aria-labelledby="forecast-state-title" aria-busy={forecast.phase === "loading"}>
            <span className="fact-icon"><Icon name="layers" /></span>
            <h2 id="forecast-state-title">{forecast.phase === "loading" ? "Loading cooling forecast" : "Forecast service unavailable"}</h2>
            <p>{forecast.phase === "loading"
              ? "Retrieving the latest schedule and checking its inputs."
              : "A current schedule could not be verified. Refresh to try again, or open the simulator to evaluate a scenario."}</p>
            {forecast.phase !== "loading" && <div className="forecast-state-actions">
              <button className="button button-dark" type="button" onClick={() => requestChange({ type: "refresh" })}>Try again</button>
              <Link className="button button-outline" href={simulationHref} onNavigate={(event) => guardLink(simulationHref, event)}>Open scenario simulator</Link>
            </div>}
          </section>
        ) : <>
          <div className="operator-context">
            <span><Icon name="clock" /> Forecast window {localTime(plan.hours[0].time, dateAndHour)} – {localTime(new Date(forecastEnd(plan)).toISOString(), dateAndHour)} · Charlotte time</span>
            {!simulation && <span>Generated {localTime(plan.generatedAt, { ...dateAndHour, minute: "2-digit" })}</span>}
          </div>
          <div className="metrics-grid" aria-label="Modeled 72-hour totals">
            {stats.map((stat) => <div className="metric" key={stat.title}>
              <span className="metric-name"><Icon name={stat.icon} /> {stat.title}</span>
              <div><strong>{stat.value}</strong> <span>{stat.unit}</span></div>
              <small>{stat.detail}</small>
            </div>)}
          </div>

          <div className="operator-grid">
            <aside className="panel scenario-panel">
              <div className="panel-heading"><h2>{simulation ? "Scenario inputs" : "Water limits"}</h2></div>
              {simulation && <>
                <button type="button" className="heat-preset" aria-pressed={scenarioKey(scenario) === scenarioKey(julyHeat)}
                  disabled={Boolean(writing) || scenarioKey(scenario) === scenarioKey(julyHeat)}
                  onClick={() => requestChange({ type: "scenario", scenario: julyHeat })}>
                  <span><Icon name="sun" /></span><span><strong>July heat wave</strong><small>+30°F · D1 · Peak afternoons</small></span>
                </button>
                <fieldset className="scenario-fields" disabled={Boolean(writing)}>
                  <legend className="sr-only">Scenario inputs</legend>
                  <label className="field">Drought severity
                    <select value={scenario.drought} onChange={(event) =>
                      requestChange({ type: "scenario", scenario: { ...scenario, drought: event.target.value as Scenario["drought"] } })}>
                      <option value="LIVE">Baseline drought</option>
                      {droughtLevels.map((level) => <option key={level} value={level}>{droughtNames[level]}</option>)}
                    </select>
                  </label>
                  <label className="field"><span className="range-label">Temperature adjustment <output>+{scenario.heatOffsetF}°F</output></span>
                    <input type="range" min="0" max="30" value={scenario.heatOffsetF}
                      aria-valuetext={"+" + scenario.heatOffsetF + " degrees Fahrenheit"}
                      onChange={(event) => requestChange({ type: "scenario", scenario: { ...scenario, heatOffsetF: event.target.valueAsNumber } })} />
                    <span aria-hidden="true" className="range-ends"><span>0°F</span><span>+30°F</span></span>
                  </label>
                  <label className="field">Grid stress
                    <select value={scenario.gridStress} onChange={(event) =>
                      requestChange({ type: "scenario", scenario: { ...scenario, gridStress: event.target.value as Scenario["gridStress"] } })}>
                      {(Object.keys(gridNames) as Scenario["gridStress"][]).map((stress) => (
                        <option key={stress} value={stress}>{stress === "LIVE" ? "Baseline stress" : gridNames[stress]}</option>
                      ))}
                    </select>
                  </label>
                </fieldset>
                <button type="button" className="text-link" disabled={Boolean(writing) || !isSimulation(scenario)}
                  onClick={() => requestChange({ type: "scenario", scenario: baseline })}>Reset inputs</button>
              </>}
              <div className="mini-water">
                <span><Icon name="drop" /> Estimated water in first 24 hours</span>
                <strong>{number(plan.totals.first24hWaterGal)} <small>gal</small></strong>
                {cap === null || usedPercentage === null ? <p>No drought limit applied in this schedule.</p> : <>
                  <div className="usage-track" role="meter" aria-label="Modeled drought limit used" aria-valuemin={0} aria-valuemax={100}
                    aria-valuenow={Math.min(100, usedPercentage)} aria-valuetext={number(usedPercentage, 1) + "% of limit"}>
                    <i style={{ width: Math.min(100, usedPercentage) + "%" }} data-exceeded={usedPercentage > 100} />
                  </div>
                  <p>{number(usedPercentage, 1)}% of {number(cap)} gal modeled drought limit</p>
                  {usedPercentage > 100 && <p><strong className="override-hint">Above the forecast’s drought limit</strong></p>}
                </>}
              </div>
            </aside>

            <section className="panel forecast-panel" aria-labelledby="forecast-title">
              <div className="panel-heading forecast-heading">
                <h2 id="forecast-title">Hourly cooling schedule</h2>
                <span className={"tag " + (cap === null ? "tag-pale" : "tag-amber")}>
                  {plan.droughtLevel === "NONE" ? "No drought designation" : droughtNames[plan.droughtLevel]}
                </span>
              </div>
              <div className="chart-key"><span><i /> Estimated water (gal)</span><span><i /> Temperature (°F)</span><span><i /> Peak grid demand</span></div>
              <WaterChart hours={plan.hours} selected={selected}
                onSelect={(index) => requestChange({ type: "hour", index, focusEditor: true })} />
              <div className="timeline-title"><strong>Cooling mode by hour</strong><span>Select an hour to inspect the schedule</span></div>
              <div className="timeline" role="group" aria-label="Hourly cooling modes, grouped into 24-hour windows">
                {windowStarts.map((start) => (
                  <div className="timeline-row" key={start}>
                    <span className="timeline-window">
                      {localTime(plan.hours[start].time, clock)} – {localTime(plan.hours[start + 23].time, clock)}
                    </span>
                    <div>
                      {plan.hours.slice(start, start + 24).map((hour, offset) => {
                        const index = start + offset;
                        const label = localTime(hour.time, dateAndHour) + ", " + modeNames.en[hour.mode] + (hour.overridden ? ", operator override" : "");
                        return <button type="button" key={hour.time} tabIndex={-1} aria-pressed={selected === index} title={label} aria-label={label}
                          data-peak={hour.gridStress === "PEAK"} data-override={Boolean(hour.overridden)} disabled={Boolean(writing)}
                          className={"mode-" + hour.mode.toLowerCase()}
                          onClick={() => requestChange({ type: "hour", index, focusEditor: true })} />;
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <div className="legend">{modes.map((value) => <ModePill key={value} mode={value} />)}</div>
              <label className="field hour-picker">Inspect a forecast hour
                <select ref={pickerRef} value={selected ?? ""} disabled={Boolean(writing)} onChange={(event) => {
                  const index = event.target.value === "" ? undefined : Number(event.target.value);
                  requestChange({ type: "hour", index });
                }}>
                  <option value="">Select an hour</option>
                  {plan.hours.map((hour, index) => (
                    <option key={hour.time} value={index}>{localTime(hour.time, dateAndHour)} · {modeNames.en[hour.mode]}</option>
                  ))}
                </select>
              </label>

              {selectedHour && <form className="override-form" onSubmit={(event) => void saveOverride(event)}>
                <div className="override-heading">
                  <div><h3 ref={hourRef} tabIndex={-1}><Icon name="clock" /> {localTime(selectedHour.time, { ...dateAndHour, weekday: "long" })}</h3>
                    <p>{number(selectedHour.waterGal)} gal estimated water · {number(selectedHour.coolingKWh)} kWh estimated electricity</p>
                  </div>
                  <ModePill mode={selectedHour.mode} />
                </div>
                <dl className="hour-conditions">
                  <div><dt>Air temperature</dt><dd>{number(selectedHour.dryBulbF, 1)}°F</dd></div>
                  <div><dt>Relative humidity</dt><dd>{number(selectedHour.humidityPct, 1)}%</dd></div>
                  <div><dt>Grid demand</dt><dd>{number(selectedHour.gridDemandMW)} MW · {gridNames[selectedHour.gridStress]}</dd></div>
                </dl>
                {writeLocked ? <p className="override-hint">This schedule is available for review. Overrides resume when forecast inputs are current.</p> : <>
                  <div className="override-fields">
                    <label className="field">Override cooling mode
                      <select value={mode} disabled={Boolean(writing)} onChange={(event) => setMode(event.target.value as CoolingMode)}>
                        {modes.map((value) => <option key={value} value={value}>{modeNames.en[value]}</option>)}
                      </select>
                    </label>
                    <label className="field">Reason for the override
                      <input required minLength={10} aria-describedby="override-reason-help" value={reason} disabled={Boolean(writing)}
                        onChange={(event) => setReason(event.target.value)} />
                      <span id="override-reason-help" className="override-hint">At least 10 characters. The reason appears in the activity log.</span>
                    </label>
                  </div>
                  <div aria-live="polite">{overridePreview && <div className="override-impact">
                    <strong>Estimated effect for this hour</strong>
                    <span>Water {number(overridePreview.hour.waterGal)} gal ({delta.format(overridePreview.waterChange)} gal)</span>
                    <span>Electricity {number(overridePreview.hour.coolingKWh)} kWh ({delta.format(overridePreview.electricityChange)} kWh)</span>
                  </div>}</div>
                  <button type="submit" className="button button-outline" disabled={Boolean(writing) || reason.trim().length < 10 || !overridePreview}>
                    {writing === "override" ? "Saving override…" : "Save override"}
                  </button>
                </>}
                <button type="button" className="text-link" onClick={() => requestChange({ type: "hour" })} disabled={Boolean(writing)}>
                  {overrideDirty ? "Discard edit" : "Close inspection"}
                </button>
              </form>}

              <div className="approval-bar">
                <div>
                  <strong>{publication ? simulation ? "Simulation saved" : "Schedule published" : simulation ? "Simulation report" : "Public water outlook"}</strong>
                  <span>{publication
                    ? <>{localTime(publication.time, { ...dateAndHour, minute: "2-digit" })} · Record <code>{publication.hash.slice(0, 10)}</code></>
                    : publishDetail}</span>
                </div>
                <button className="button button-dark" type="button" onClick={() => void publish()}
                  disabled={Boolean(writing) || Boolean(publication) || writeLocked || overrideDirty}>
                  <Icon name="check" /> {writing === "publish" ? (simulation ? "Saving…" : "Publishing…") : publication ? (simulation ? "Saved" : "Published") : publishLabel}
                </button>
              </div>
              <div aria-live="polite">{notice && <div className={"notice " + (notice.type === "error" ? "notice-amber" : "notice-green")}>
                {notice.text}
                {notice.type !== "saved" && <Link href={reportHref} className="text-link" onNavigate={(event) => guardLink(reportHref, event)}>
                  {simulation ? "View simulation report" : "Open public dashboard"}
                </Link>}
              </div>}</div>
            </section>
          </div>

          <section className="panel notes-panel" aria-labelledby="notes-title" aria-busy={waitingNotes}>
            <div className="panel-heading">
              <h2 id="notes-title">Cooling recommendations</h2>
              <p>{waitingNotes ? "Analyzing changes to the cooling schedule" : usableAnalysis ? "AI-generated analysis" : "Forecast rules and modeled tradeoffs"}</p>
            </div>
            {waitingNotes ? <div className="notes-loading" role="status"><span /><span /><span /><p className="sr-only">Loading analysis</p></div>
              : displayNotes && <>
                <p className="notes-headline">{displayNotes.headline}{plan.switches.length === 0 && " The cooling mode is unchanged across the forecast window."}</p>
                {displayNotes.cards.length > 0 && <div className="explanation-grid">
                  {displayNotes.cards.map((card) => (
                    <article key={card.hourIndex}>
                      <ModePill mode={plan.hours[card.hourIndex]?.mode ?? plan.hours[0].mode} />
                      <h3>{card.title}</h3><p>{card.explanation}</p>
                      <ul>{card.citations.map((cite) => <li key={cite}>{cite}</li>)}</ul>
                    </article>
                  ))}
                </div>}
                <p className="notes-risk"><Icon name="bolt" /> {displayNotes.riskNote}</p>
              </>}
          </section>
        </>}
        <dialog ref={dialogRef} className="operator-decision" aria-labelledby="change-title"
          onCancel={(event) => { event.preventDefault(); setConfirmation(undefined); }}>
          <h2 id="change-title">{confirmation?.type === "navigate" ? "Leave with unpublished edits?" : "Discard unpublished edits?"}</h2>
          <p>{selectionNotice}</p>
          <div className="forecast-state-actions">
            <button className="button button-outline" type="button" autoFocus onClick={() => setConfirmation(undefined)}>Keep editing</button>
            <button className="button button-dark" type="button" onClick={() => {
              if (confirmation) applyChange(confirmation);
              setConfirmation(undefined);
            }}>Discard and continue</button>
          </div>
        </dialog>
      </main>
      <Footer simulation={simulation} />
    </>
  );
}
