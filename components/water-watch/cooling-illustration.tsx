"use client";

import { useState } from "react";
import { hourUsage, wetBulbF } from "@/lib/model";
import type { CoolingMode } from "@/lib/types";
import { Icon, modeNames, modes, number } from "./site";

const details: Record<CoolingMode, string> = {
  EVAPORATIVE: "Evaporating water carries heat away and reduces electricity needed for cooling.",
  DRY: "Fans reject heat to the outdoor air. This uses less water and draws more electricity.",
  HYBRID: "Evaporative and dry equipment share the cooling load.",
};
const temperature = 90;
const humidity = 50;
const wetBulb = wetBulbF(temperature, humidity);
const waterReference = hourUsage("EVAPORATIVE", temperature, wetBulb).waterGal;
const powerReference = hourUsage("DRY", temperature, wetBulb).coolingKWh;

export function CoolingIllustration() {
  const [mode, setMode] = useState<CoolingMode>("EVAPORATIVE");
  const choice = hourUsage(mode, temperature, wetBulb);
  const waterShare = choice.waterGal / waterReference;
  const powerShare = choice.coolingKWh / powerReference;

  return (
    <div className={`cooling-illustration mode-${mode.toLowerCase()}`}>
      <div className="mode-tabs" aria-label="Cooling mode">
        {modes.map((value) => <button key={value} type="button" onClick={() => setMode(value)} aria-pressed={mode === value} className={`mode-${value.toLowerCase()}`}><i />{modeNames.en[value]}</button>)}
      </div>
      <p className="comparison-conditions">Modeled hour at {temperature}°F and {humidity}% humidity</p>
      <div className="cooling-scene" aria-hidden="true">
        <div className="scene-reservoir"><Icon name="drop" /><div className="scene-water" style={{ height: `${waterShare * 100}%` }} /></div>
        <span className="scene-pipe scene-pipe-water" style={{ opacity: Math.max(0.2, waterShare) }} />
        <div className="scene-server"><span /><span /><span /><span /></div>
        <span className="scene-pipe scene-pipe-power" style={{ opacity: powerShare }} />
        <div className="scene-electric"><Icon name="bolt" /></div>
      </div>
      <div className="scene-usage" aria-live="polite" aria-atomic="true">
        <div><span>Cooling water</span><strong>{number(choice.waterGal)} gal</strong><div className="usage-track"><i style={{ width: `${waterShare * 100}%` }} /></div></div>
        <span>Data center</span>
        <div><span>Cooling electricity</span><strong>{number(choice.coolingKWh / 1000, 2)} MWh</strong><div className="usage-track usage-power"><i style={{ width: `${powerShare * 100}%` }} /></div></div>
      </div>
      <p className="comparison-description">{details[mode]}</p>
    </div>
  );
}
