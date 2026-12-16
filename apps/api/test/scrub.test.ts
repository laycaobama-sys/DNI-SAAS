import { describe, expect, it } from "vitest";
import { scrubAi, scrubText, TECHNICAL_PATHS } from "../src/lib/scrub";

describe("«IA DNI Growth» response scrub", () => {
  it("removes AI providers, model ids and internal costs, keeps business fields", () => {
    const out = scrubAi({
      message: { content: "Hola", provider: "openrouter", model: "vendor/model-x:free", servedModel: "x", costUsd: 0, credits: 1 },
      attempts: ["workers_ai:fail"],
      job: { attempts: 2 },
      attribution: { model: "last_touch" },
      events: [{ message: "Respondido por @cf/google/gemma-4-26b-a4b-it vía Cloudflare Workers AI" }],
      audit: { after_redacted: JSON.stringify({ provider: "groq", model: "openai/gpt-oss-20b", note: "Gemini falló" }) },
    }) as any;
    expect(out.message).toEqual({ content: "Hola", provider: "dni_ai", credits: 1 });
    expect(out.attempts).toBeUndefined();
    expect(out.job.attempts).toBe(2);
    expect(out.attribution.model).toBe("last_touch");
    expect(out.events[0].message).toBe("Respondido por IA DNI Growth vía IA DNI Growth");
    expect(JSON.parse(out.audit.after_redacted)).toEqual({ provider: "dni_ai", note: "IA DNI Growth falló" });
    expect(JSON.stringify(out)).not.toMatch(/openrouter|groq|gemma|gemini|workers|gpt-oss|@cf/i);
  });

  it("collapses repeated brand mentions", () => {
    expect(scrubText("Gemini (gemini-3.8-flash)")).toBe("IA DNI Growth");
  });
});

describe("GEO keeps the measured engine but never its model id", () => {
  it("rewrites model ids only", async () => {
    const { scrubAi: s } = await import("../src/lib/scrub");
    const out = s({ engine: "Gemini (API)", note: "Basado en 1 respuesta observada (gemini-3.5-flash-lite, 2026-11-20).", model: "gemini-3.8-flash" }, "", { keepEngineNames: true }) as any;
    expect(out).toEqual({ engine: "Gemini (API)", note: "Basado en 1 respuesta observada (Gemini, 2026-11-20)." });
  });
});

describe("the scrub never rewrites ordinary words or the customer's own text", () => {
  it("keeps «llamada», «llamar», names and public assistants in customer content", () => {
    for (const t of ["llamada a la acción", "Llamar en la próxima hora", "Llama ahora", "Gemma García", "influxo y flux"]) expect(scrubText(t)).toBe(t);
    const body = { body_md: "Cómo aparecer en Gemini y ChatGPT. Llama ahora.", keyword: "aparecer en gemini" };
    expect(scrubAi(body, "", { keepEngineNames: true })).toEqual(body);
  });
  it("still hides versioned model ids and the Claude provider", () => {
    expect(scrubText("llama-3.1-8b-instant · Llama 3 · gemma-4-26b · claude-sonnet-5-5 · flux-2-klein")).not.toMatch(/llama|gemma|claude|flux/i);
    expect(scrubAi({ provider: "claude", model: "claude-sonnet-5-5" })).toEqual({ provider: "dni_ai" });
  });
  it("is complete only on the technical routes", () => {
    for (const p of ["jobs/x", "audit-logs", "ai/usage", "usage"]) expect(TECHNICAL_PATHS.test(`/api/v1/orgs/1/${p}`), p).toBe(true);
    for (const p of ["content/x", "keywords", "advisor", "audits/x", "brands/1/geo/prompts"]) expect(TECHNICAL_PATHS.test(`/api/v1/orgs/1/${p}`), p).toBe(false);
  });
});
