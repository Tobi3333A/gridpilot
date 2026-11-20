// Prompts for /api/explain and /api/report, PLAN.md section 9. Owner: Isa.
import type { ExplainResult, ExplanationCard, Lang, Plan, PublicReport, PublicStatus } from "@/lib/types";

const MAX_CARDS = 8;
const MAX_SWITCHES_SENT = 16;

// ---------- shared validation helpers ----------

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
function str(v: unknown, name: string): string {
  if (typeof v !== "string" || v.trim() === "") throw new Error(`${name} must be a non-empty string`);
  return v.trim();
}

// ---------- explain ----------

export const EXPLAIN_SYSTEM = `You write short plain-English explanations for a data center cooling plan in Charlotte, NC. The plan switches cooling between EVAPORATIVE (uses lots of water, less electricity), DRY (almost no water, more electricity) and HYBRID (half and half).

Rules:
- Use ONLY numbers that appear in the input JSON. Never invent, estimate, round differently or calculate new numbers. Copy values as given.
- Say "modeled" whenever you mention gallons or kWh, because facility numbers are simulated.
- Pick at most ${MAX_CARDS} of the most important switches. One card per switch, using that switch's hourIndex.
- Each card: a short title like "Switching to dry cooling at 2 PM Saturday" (read the day and hour from the switch's time), an explanation of 1 to 2 plain sentences, and citations naming the data behind it.
- Explain WHY using the reasonCode and the hour's data: DROUGHT_<level> means the Drought Monitor level for Mecklenburg County forces water saving; GRID_<level> means the grid is stressed so evaporative cooling saves electricity; DROUGHT_AND_GRID_PEAK means drought and a grid peak at once, so a hybrid is used as a compromise; HUMID means very humid air makes evaporative cooling work poorly; DEFAULT_EVAP means normal conditions.
- Citations are short strings in this style: "Drought Monitor: D1 Mecklenburg", "NOAA wet-bulb 66F", "EIA DUK demand 17,900 MW". Only cite data present in the input.
- Be honest about the tradeoff: dry cooling saves water but uses more electricity (use kWhAddedNext6h when present).
- Source status "fallback" means backup data was used for that feed; mention it in the riskNote if any source is fallback.
- dailyCapGal is a limit for ONE day (24 hours). Compare it only with totals.first24hWaterGal. totals.waterGal covers all 72 hours (3 days), so never compare it with the cap and never say the plan is "near" or "under" the cap based on it. If dailyCapGal is null, there is no cap.
- headline: one sentence summarizing the whole 72-hour plan. riskNote: one sentence about the main tradeoff or risk.
- Plain words, no jargon, no markdown.

Return ONLY a JSON object, no other text, in exactly this shape:
{"headline": string, "cards": [{"hourIndex": number, "title": string, "explanation": string, "citations": [string]}], "riskNote": string}`;

/** Trim the Plan down to what the model needs. All values are copied unchanged. */
export function buildExplainUser(plan: Plan): string {
  const switches = [...plan.switches]
    .sort((a, b) => Math.abs(b.galSavedNext6h) - Math.abs(a.galSavedNext6h))
    .slice(0, MAX_SWITCHES_SENT)
    .sort((a, b) => a.hourIndex - b.hourIndex)
    .map((s) => {
      const h = plan.hours[s.hourIndex];
      return {
        ...s,
        hour: h && {
          dryBulbF: h.dryBulbF,
          humidityPct: h.humidityPct,
          wetBulbF: h.wetBulbF,
          gridDemandMW: h.gridDemandMW,
          gridStress: h.gridStress,
          waterGal: h.waterGal,
          coolingKWh: h.coolingKWh,
          overridden: h.overridden ?? false,
        },
      };
    });

  return JSON.stringify({
    location: plan.location,
    droughtLevel: plan.droughtLevel,
    scenario: plan.scenario,
    sources: plan.sources,
    dailyCapGal: plan.dailyCapGal,
    totals: plan.totals,
    switches,
  });
}

export function validateExplain(raw: unknown, plan: Plan): ExplainResult {
  if (!isObj(raw)) throw new Error("not an object");
  if (!Array.isArray(raw.cards)) throw new Error("cards must be an array");

  const cards: ExplanationCard[] = raw.cards.slice(0, MAX_CARDS).map((c, i) => {
    if (!isObj(c)) throw new Error(`card ${i} not an object`);
    const hourIndex = c.hourIndex;
    if (typeof hourIndex !== "number" || !Number.isInteger(hourIndex) || hourIndex < 0 || hourIndex >= plan.hours.length) {
      throw new Error(`card ${i} has a bad hourIndex`);
    }
    if (!Array.isArray(c.citations) || !c.citations.every((x) => typeof x === "string")) {
      throw new Error(`card ${i} citations must be strings`);
    }
    return {
      hourIndex,
      title: str(c.title, `card ${i} title`),
      explanation: str(c.explanation, `card ${i} explanation`),
      citations: c.citations as string[],
    };
  });

  return { headline: str(raw.headline, "headline"), cards, riskNote: str(raw.riskNote, "riskNote") };
}

// ---------- report ----------

export function reportSystem(lang: Lang): string {
  const language = lang === "es" ? "Spanish (write EVERYTHING in Spanish, including the title and key number labels)" : "English";
  return `You write a short public report for residents of Charlotte, NC about how a data center is cooling its servers and using water. The reader is a town resident, not an engineer.

Rules:
- Language: ${language}.
- 8th-grade reading level: short sentences, everyday words, no jargon.
- Use ONLY numbers that appear in the input JSON. Never invent, estimate or calculate new numbers. Copy values as given.
- Say these are "modeled" facility numbers (a simulation), not meter readings.
- Explain the drought water cap and whether it was met: badge PROMISE_KEPT means today's water is at or under the cap, or there is no cap; VARIANCE_UNDER_REVIEW means water is over the cap and is being reviewed; NO_PLAN means no plan has been approved yet, so say so plainly and keep it short.
- If dailyCapGal is null, say there is no drought cap right now.
- Mention overridesToday if it is above 0. The input has no override reasons, so do not make any up.
- Be honest about the tradeoff: dry cooling saves water but uses more electricity.
- Data sources: NOAA weather, U.S. Drought Monitor, EIA grid data.
- Never show internal codes such as DRY, HYBRID, EVAPORATIVE, PROMISE_KEPT or D1 as raw codes. Say "dry cooling", "hybrid cooling", "evaporative cooling" (or the Spanish equivalents). A drought level may be written like "level D1 (moderate drought)".
- The first paragraph must lead with the most important fact (the cooling mode, the drought level, and whether the water cap was met). Put the "modeled" and data sources note in the last paragraph.
- No markdown. 2 to 4 short paragraphs. 3 to 5 keyNumbers, each with a short label and a value string that includes units (for example "412,000 gal (modeled)").

Return ONLY a JSON object, no other text, in exactly this shape:
{"title": string, "paragraphs": [string], "keyNumbers": [{"label": string, "value": string}]}`;
}

export function buildReportUser(status: PublicStatus, lang: Lang): string {
  return JSON.stringify({ lang, status });
}

export function validateReport(raw: unknown): PublicReport {
  if (!isObj(raw)) throw new Error("not an object");
  if (!Array.isArray(raw.paragraphs) || raw.paragraphs.length < 1 || raw.paragraphs.length > 6) {
    throw new Error("paragraphs must be an array of 1 to 6");
  }
  if (!Array.isArray(raw.keyNumbers)) throw new Error("keyNumbers must be an array");
  return {
    title: str(raw.title, "title"),
    paragraphs: raw.paragraphs.map((p, i) => str(p, `paragraph ${i}`)),
    keyNumbers: raw.keyNumbers.slice(0, 6).map((k, i) => {
      if (!isObj(k)) throw new Error(`keyNumber ${i} not an object`);
      return { label: str(k.label, `keyNumber ${i} label`), value: str(k.value, `keyNumber ${i} value`) };
    }),
  };
}
