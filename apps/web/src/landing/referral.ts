/**
 * Counts visits that arrive from an AI assistant (own cookieless analytics, ADR 0021): only the assistant's
 * name and our own path are sent, never the full referrer or the question. Assistants that hide where the
 * visit comes from cannot be counted.
 */
const ASSISTANTS: Array<[RegExp, string]> = [
  [/(^|\.)(chatgpt|openai)\.com$/, "chatgpt"],
  [/(^|\.)perplexity\.ai$/, "perplexity"],
  [/^(gemini|bard)\.google\.com$/, "gemini"],
  [/^copilot\.microsoft\.com$/, "copilot"],
  [/(^|\.)claude\.ai$/, "claude"],
  [/(^|\.)(grok\.com|x\.ai)$/, "grok"],
  [/(^|\.)meta\.ai$/, "meta"],
  [/(^|\.)(phind|you|mistral|deepseek)\.(com|ai)$/, "otro"],
];

export function assistantFrom(referrer: string, search: string): string | null {
  let host = "";
  try {
    host = referrer ? new URL(referrer).hostname : "";
  } catch {
    /* unusable referrer */
  }
  const utm = (new URLSearchParams(search).get("utm_source") ?? "").toLowerCase();
  for (const candidate of [host, utm]) for (const [re, name] of ASSISTANTS) if (candidate && re.test(candidate)) return name;
  return null;
}

try {
  const assistant = assistantFrom(document.referrer, location.search);
  if (assistant) {
    const body = JSON.stringify({ event: "ai_referral", path: location.pathname, props: { assistant } });
    if (!navigator.sendBeacon?.("/api/v1/public/events", new Blob([body], { type: "application/json" }))) {
      void fetch("/api/v1/public/events", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => undefined);
    }
  }
} catch {
  /* analytics must never break the page */
}
