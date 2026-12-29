/**
 * Counts visits that arrive from an AI assistant (own cookieless analytics, ADR 0021): only the assistant's
 * name and our own path are sent, never the full referrer or the question. Assistants that hide where the
 * visit comes from cannot be counted.
 *
 * It also counts visits from our own paid ads (?utm_source=anuncio-meta): only the ad's label is sent. The
 * sign-ups an ad brings are read later by matching the daily visitor hash the server already keeps.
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

/** Label of our own ad («meta», «google»…) or null. Anything that is not one of our labels is ignored. */
export function adFrom(search: string): string | null {
  const m = /^anuncio(?:-([a-z0-9-]{1,24}))?$/.exec((new URLSearchParams(search).get("utm_source") ?? "").toLowerCase());
  return m ? (m[1] ?? "otro") : null;
}

try {
  const ad = adFrom(location.search);
  const assistant = ad ? null : assistantFrom(document.referrer, location.search);
  if (ad || assistant) {
    const body = JSON.stringify(ad ? { event: "ad_referral", path: location.pathname, props: { ad } } : { event: "ai_referral", path: location.pathname, props: { assistant } });
    if (!navigator.sendBeacon?.("/api/v1/public/events", new Blob([body], { type: "application/json" }))) {
      void fetch("/api/v1/public/events", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => undefined);
    }
  }
} catch {
  /* analytics must never break the page */
}
