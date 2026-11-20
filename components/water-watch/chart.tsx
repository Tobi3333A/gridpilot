"use client";

import { useId } from "react";
import {
  Area, CartesianGrid, ComposedChart, Line, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import type { HourPlan, Lang, LedgerEntry } from "@/lib/types";
import { localTime, number } from "./site";

type ChartHour = LedgerEntry["payload"]["hours"][number] & Partial<Pick<HourPlan, "dryBulbF" | "gridStress">>;

export function WaterChart({ hours, lang = "en", selected, onSelect }: {
  hours: ChartHour[];
  lang?: Lang;
  selected?: number;
  onSelect?: (hourIndex: number) => void;
}) {
  const id = useId();
  const trace = id.replace(/[^a-zA-Z0-9_-]/g, "");
  const data = hours.map((hour, index) => ({ ...hour, index, waterGal: Math.round(hour.waterGal) }));
  const hasTemperature = data.some((hour) => hour.dryBulbF !== undefined);
  const water = lang === "es" ? "Agua estimada" : "Modeled water";
  const temperature = lang === "es" ? "Temperatura" : "Temperature";
  const slots = hours.length - 1;
  const tickLabel = (index: number) => data[index] ? localTime(data[index].time, { weekday: "short", hour: "numeric" }, lang) : "";
  return (
    <div className="water-chart" role="region" aria-label={lang === "es" ? "Pronóstico de agua por hora" : "Hourly cooling water forecast"}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 600, height: 225 }}>
        <ComposedChart data={data} margin={{ top: 9, left: 0, right: 0, bottom: 2 }} onClick={onSelect ? (event) => {
          const active = event?.activeTooltipIndex;
          if (active === null || active === undefined || active === "") return;
          const index = Number(active);
          if (Number.isInteger(index) && index >= 0 && index <= slots) onSelect(index);
        } : undefined}>
          <defs>
            <linearGradient id={trace} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#35aaae" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#35aaae" stopOpacity={0.025} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#e2eae5" strokeDasharray="4 5" />
          <XAxis type="number" dataKey="index" height={34} domain={[0, slots]} ticks={[0, 12, 24, 36, 48, 60].filter((tick) => tick <= slots)}
            tickFormatter={tickLabel} tick={{ fontSize: 11, fill: "#516e6a" }} tickLine={false} axisLine={false} tickMargin={10} minTickGap={28} />
          <YAxis yAxisId="water" width={45} domain={[0, "auto"]} tick={{ fontSize: 11, fill: "#516e6a" }}
            tickFormatter={(value) => value >= 1000 ? `${number(value / 1000, 1, lang)}k` : number(value, 0, lang)}
            tickLine={false} axisLine={false} />
          {hasTemperature && <YAxis yAxisId="temperature" orientation="right" domain={["dataMin - 8", "dataMax + 8"]} width={37}
            tick={{ fontSize: 11, fill: "#80684b" }} tickFormatter={(value) => `${value}°`} tickLine={false} axisLine={false} />}
          <Tooltip labelFormatter={(index) => tickLabel(Number(index))}
            formatter={(value, label) => [`${number(Number(value), 0, lang)} ${label === water ? "gal" : "°F"}`, label]}
            contentStyle={{ borderRadius: 12, borderColor: "#dce7e1", color: "#15312c", boxShadow: "0 5px 12px #15312c12" }} />
          {data.filter((hour) => hour.gridStress === "PEAK").map(({ index }) =>
            <ReferenceArea key={index} yAxisId="water" x1={Math.max(0, index - 0.5)} x2={Math.min(slots, index + 0.5)} fill="#f4b778" fillOpacity={0.20} strokeOpacity={0} />)}
          <Area yAxisId="water" type="stepAfter" dataKey="waterGal" name={water} stroke="#128685" strokeWidth={2.6}
            fill={`url(#${trace})`} isAnimationActive={false} />
          {hasTemperature && <Line yAxisId="temperature" type="monotone" dataKey="dryBulbF" name={temperature} stroke="#ac6534"
            strokeWidth={1.8} strokeDasharray="5 4" dot={false} isAnimationActive={false} />}
          {selected !== undefined && <ReferenceLine yAxisId="water" x={selected} stroke="#183f39" strokeDasharray="3 4" />}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
