"use client";

import { useState } from "react";
import Link from "next/link";
import { buildPlanHours, summarize } from "@/lib/engine";
import { MOCK_PLAN_D1 } from "@/lib/mock-data";
import type { CoolingMode, Plan } from "@/lib/types";
import { julyForecastHref } from "./scenario";
import { Icon, modeNames, modes, number } from "./site";

const noDroughtHours = buildPlanHours(MOCK_PLAN_D1.hours, "NONE");
const noDrought = summarize(noDroughtHours, "NONE");

const choices = [
  { key: "NONE", label: "No drought limit", plan: { hours: noDroughtHours, ...noDrought } },
  { key: "D1", label: "D1 drought limit", plan: MOCK_PLAN_D1 },
] as const;

const baselineWater = choices[0].plan.totals.first24hWaterGal;
const cappedWater = choices[1].plan.totals.first24hWaterGal;
const modeledLimit = choices[1].plan.dailyCapGal ?? 0;
const barScale = Math.ceil(Math.max(baselineWater, cappedWater, modeledLimit, 100_000) / 100_000) * 100_000;
const scaleLabel = new Intl.NumberFormat("en-US", { notation: "compact" }).format(barScale);
const avoidedWater = 100 * (1 - cappedWater / baselineWater);

function firstDayElectricity(hours: Plan["hours"]) {
  return hours.slice(0, 24).reduce((total, hour) => total + hour.coolingKWh, 0) / 1000;
}

const addedMWh = firstDayElectricity(choices[1].plan.hours) - firstDayElectricity(choices[0].plan.hours);

export function LandingScenario() {
  const [index, setIndex] = useState(0);
  const active = choices[index];
  const water = active.plan.totals.first24hWaterGal;
  const droughtApplied = active.key === "D1";
  const counts = active.plan.hours.reduce<Record<CoolingMode, number>>((result, hour) => {
    result[hour.mode] += 1;
    return result;
  }, { EVAPORATIVE: 0, DRY: 0, HYBRID: 0 });

  return (
    <section className="landing-case" id="drought-scenario" aria-labelledby="case-title">
      <div className="landing-case-copy">
        <p className="landing-case-eyebrow"><Icon name="sun" /> July heat-wave simulation</p>
        <h2 id="case-title">What changes when water is capped?</h2>
        <p>Apply a modeled {number(modeledLimit)}-gallon limit to this example. Temperature and grid demand stay the same, so you can see the effect of the drought constraint.</p>
        <Link href={julyForecastHref} className="button button-mint"><Icon name="sliders" /> Open July What-If</Link>
      </div>
      <div className="landing-case-study">
        <div className="landing-case-toggle" role="group" aria-label="Drought scenario">
          {choices.map(({ key, label }, choice) => <button type="button" aria-pressed={index === choice} key={key} onClick={() => setIndex(choice)}>{label}</button>)}
        </div>
        <div className="landing-case-reading" aria-live="polite" aria-atomic="true">
          <span>Cooling water · First 24 hours</span>
          <p><strong>{number(water)}</strong><small> gal</small></p>
          <span className="landing-case-delta">{droughtApplied
            ? `${number(avoidedWater)}% less water and ${number(addedMWh)} MWh more electricity`
            : `${number(water - modeledLimit)} gallons above the D1 limit if the schedule stayed the same`}</span>
        </div>
        <div aria-hidden="true">
          <div className="landing-case-scale-track">
            <span className="landing-case-scale-fill" data-under={water <= modeledLimit} style={{ width: `${water / barScale * 100}%` }} />
            <span className="landing-case-cap-marker" style={{ left: `${modeledLimit / barScale * 100}%` }} />
          </div>
          <div className="landing-case-scale-labels"><span>0 gal</span><span>D1 limit · {number(modeledLimit)} gal</span><span>{scaleLabel} gal</span></div>
        </div>
        <div className="landing-case-schedule">
          <span>72-hour cooling schedule</span>
          <div className="landing-case-days" aria-hidden="true">
            {[0, 24, 48].map((start, day) => <div key={start}><span>Day {day + 1}</span><div>
              {active.plan.hours.slice(start, start + 24).map((hour) => <i key={hour.time} data-mode={hour.mode} />)}
            </div></div>)}
          </div>
          <div className="landing-case-legend">
            {modes.map((mode) => <span key={mode}><i data-mode={mode} />{modeNames.en[mode]} <strong>{counts[mode]}h</strong></span>)}
          </div>
        </div>
      </div>
    </section>
  );
}
