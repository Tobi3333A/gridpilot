# Team rules for Claude Code (Water Watch)

Read PLAN.md before doing anything. PLAN.md is the source of truth.

Repo: https://github.com/Tobi3333A/gridpilot (local folder `gridpilot`). The product name is Water Watch. All paths in PLAN.md are relative to the `gridpilot` repo root. Branches: isa-backend, emanuel-frontend, lonzo-engine, brandon-ledger.

## Stack
Next.js 16 App Router with React 19, TypeScript and Tailwind 4, pnpm (never npm), Recharts, Claude API via @anthropic-ai/sdk (model claude-sonnet-5-5), Supabase (one table: ledger), Node crypto for SHA-256, deployed on Vercel.

## File ownership (only edit files your person owns)
- Isa: lib/types.ts, lib/sources/*, lib/claude.ts, lib/prompts.ts, app/api/plan, app/api/explain, app/api/report, app/api/meter-check (stretch), README.md
- Emanuel: app/page.tsx, app/operator/, app/public/, app/layout.tsx, app/globals.css, components/
- Lonzo: lib/constants.ts, lib/model.ts, lib/engine.ts, lib/mock-data.ts, scripts/check-engine.ts, app/demo-meter/ (stretch)
- Brandon: supabase/schema.sql, lib/supabase.ts, lib/ledger.ts, app/api/ledger, app/api/status

If a change is needed in someone else's file, stop and tell the user instead of editing it.

## Rules
- This is Next.js 16, which has breaking changes. Before writing Next.js code, read AGENTS.md and the relevant guide in node_modules/next/dist/docs/.
- Use pnpm for everything (pnpm dev, pnpm tsx, pnpm tsc --noEmit). Never run npm install. Only Isa adds packages.
- Follow the types in lib/types.ts and the API contracts in PLAN.md section 9 exactly. Do not change shared types without the whole team agreeing.
- Never work directly on main. Work on your own branch.
- Never read, print or commit .env.local or any key. ANTHROPIC_API_KEY and EIA_API_KEY are server-only and must never use the NEXT_PUBLIC_ prefix.
- External data calls must time out (8 seconds) and fall back to mock data with status "fallback". Never let a failed feed crash a route.
- AI prompts must only use numbers that are in the input. Never invent numbers. Return JSON only and retry once if parsing fails.
- Label modeled facility numbers as "modeled" in the UI.
- Keep it simple: no logins, no extra features outside PLAN.md unless the user asks.
- When working with Brandon or Lonzo, explain each step in simple, beginner-friendly language.
