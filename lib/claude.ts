// Claude client. Owner: Isa. Server-only: ANTHROPIC_API_KEY must never reach the browser.
import Anthropic from "@anthropic-ai/sdk";

export const CLAUDE_MODEL = "claude-sonnet-5-5";

let client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set");
  client ??= new Anthropic({ timeout: 45_000 });
  return client;
}

/** Pull a JSON object out of the reply, tolerating ```json fences or a short lead-in. */
function parseJson(text: string): unknown {
  const stripped = text.replace(/```(?:json)?/gi, "").trim();
  try {
    return JSON.parse(stripped);
  } catch {
    const start = stripped.indexOf("{");
    const end = stripped.lastIndexOf("}");
    if (start === -1 || end <= start) throw new Error("No JSON object in reply");
    return JSON.parse(stripped.slice(start, end + 1));
  }
}

/**
 * Ask Claude for a JSON object and check its shape with `validate` (which throws on a
 * bad shape). If the reply can't be parsed or validated, retry once, then throw.
 */
export async function askClaudeJson<T>(
  system: string,
  user: string,
  validate: (value: unknown) => T,
  maxTokens = 4000,
): Promise<T> {
  const anthropic = getClient();
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await anthropic.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: maxTokens,
      output_config: { effort: "low" },
      system,
      messages: [{ role: "user", content: user }],
    });
    if (res.stop_reason === "refusal") throw new Error("Claude declined the request");

    const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    try {
      return validate(parseJson(text));
    } catch (err) {
      lastError = err; // retry once
    }
  }
  throw new Error(`Claude returned invalid JSON twice: ${lastError instanceof Error ? lastError.message : "unknown"}`);
}
