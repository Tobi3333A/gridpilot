// Done check for the model and engine. Run: pnpm tsx scripts/check-engine.ts
import { buildPlanHours, summarize } from "../lib/engine";
import { ratioGalPerKWh, wetBulbF } from "../lib/model";
import type { GridStress, HourInput } from "../lib/types";

let failed = 0;
function check(label: string, ok: boolean) {
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}`);
  if (!ok) failed++;
}

// 1. Wet-bulb and ratio at 90F / 50%.
const wb = wetBulbF(90, 50);
const ratio = ratioGalPerKWh(90, wb);
console.log(`Wet-bulb at 90F, 50% humidity: ${wb.toFixed(1)} F (expect about 75.6)`);
console.log(`Ratio at 90F, 50% humidity: ${ratio.toFixed(1)} gal/kWh (expect between 8 and 56, about 27)\n`);
check("wet-bulb is about 75.6F", Math.abs(wb - 75.6) < 1);
check("ratio is between 8 and 56", ratio >= 8 && ratio <= 56);

// 2. Same 72 fake hours (a hot spell, grid peaks on afternoons) planned with drought NONE vs. D1.
const inputs: HourInput[] = Array.from({ length: 72 }, (_, i) => {
  const hour = i % 24;
  const wave = Math.sin(((hour - 9) / 24) * 2 * Math.PI); // peaks at 3 PM
  const dryBulbF = Math.round(84 + 10 * wave);
  const humidityPct = Math.round(58 - 12 * wave);
  const afternoon = hour >= 14 && hour <= 18;
  const gridStress: GridStress = afternoon ? "PEAK" : hour >= 12 ? "ELEVATED" : "NORMAL";
  return {
    time: `2026-07-0${1 + Math.floor(i / 24)}T${String(hour).padStart(2, "0")}:00:00-04:00`,
    dryBulbF,
    humidityPct,
    wetBulbF: wetBulbF(dryBulbF, humidityPct),
    gridDemandMW: afternoon ? 17_900 : 14_000,
    gridStress,
  };
});

function modeCounts(hours: ReturnType<typeof buildPlanHours>) {
  const counts = { EVAPORATIVE: 0, DRY: 0, HYBRID: 0 };
  for (const h of hours) counts[h.mode]++;
  return counts;
}

const results = (["NONE", "D1"] as const).map((drought) => {
  const hours = buildPlanHours(inputs, drought);
  const s = summarize(hours, drought);
  console.log(`\nDrought ${drought}:`);
  console.log("  modes:", modeCounts(hours));
  console.log("  totals:", s.totals);
  console.log("  daily cap:", s.dailyCapGal, " switches:", s.switches.length);
  return { hours, ...s };
});
const [none, d1] = results;

console.log("");
check("D1 uses far less water than NONE (under half)", d1.totals.waterGal < none.totals.waterGal * 0.5);
check("D1 plan is mostly DRY hours", modeCounts(d1.hours).DRY > 36);
check("D1 has HYBRID only in grid-peak hours", d1.hours.every((h) => h.mode !== "HYBRID" || h.gridStress === "PEAK"));
check("D1 daily cap is 500,000 gal and NONE has no cap", d1.dailyCapGal === 500_000 && none.dailyCapGal === null);

console.log(failed === 0 ? "\nAll checks passed." : `\n${failed} check(s) FAILED.`);
process.exit(failed === 0 ? 0 : 1);
