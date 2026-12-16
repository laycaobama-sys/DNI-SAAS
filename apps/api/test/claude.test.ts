/** Claude as first AI engine: order, spending caps reserved before the call, privacy rules and fallback. */
import { describe, expect, it } from "vitest";
import { CLAUDE_MODELS } from "@dni/core";
import { claudeModel, reserveClaude, settleClaude } from "../src/lib/claude";
import { createHarness } from "./helpers";

type Reply = { status?: number; body?: unknown; throws?: boolean };
const answer = (text: string, over: Record<string, unknown> = {}) => ({
  id: "msg_1", type: "message", role: "assistant", model: "claude-sonnet-5-5", stop_reason: "end_turn", stop_sequence: null,
  content: [{ type: "thinking", thinking: "", signature: "x" }, { type: "text", text }],
  usage: { input_tokens: 1000, output_tokens: 500 }, ...over,
});

async function setup(env: Record<string, string> = {}) {
  const h = createHarness();
  Object.assign(h.env, {
    ANTHROPIC_API_KEY: "clave-de-prueba",
    PLATFORM_ADMIN_EMAILS: "owner@luna.es",
    AI: { run: async () => ({ choices: [{ message: { content: "Respuesta Workers AI." } }], usage: { prompt_tokens: 800, completion_tokens: 150 } }) },
    ...env,
  });
  const calls: Array<{ headers: Headers; body: any }> = [];
  let reply: Reply = { body: answer("Respuesta Claude.") };
  const real = h.deps.fetchImpl;
  h.deps.fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (!url.startsWith("https://api.anthropic.com/")) return real(input, init);
    calls.push({ headers: new Headers(init?.headers), body: JSON.parse(String(init?.body)) });
    if (reply.throws) throw new TypeError("network");
    return Response.json(reply.body ?? {}, { status: reply.status ?? 200, headers: { "x-should-retry": "false" } });
  }) as typeof fetch;
  const owner = await h.signup("owner@luna.es");
  const orgId = await h.createOrg(owner, "Panadería Luna");
  await h.db.prepare("UPDATE organizations SET plan_code = 'growth' WHERE id = ?").bind(orgId).run();
  const spent = async () => (await h.db.prepare("SELECT cost_usd, requests, failures FROM ai_usage_daily WHERE provider = 'claude'").first<{ cost_usd: number; requests: number; failures: number }>())!;
  const ask = (question = "¿Cómo mejoro el SEO local de mi panadería?") => owner.post(`/api/v1/orgs/${orgId}/advisor`, { question });
  return { h, owner, orgId, calls, spent, ask, set: (r: Reply) => void (reply = r) };
}

describe("Claude is the first AI engine when its key exists", () => {
  it("answers with Sonnet at medium effort and settles the real cost, not the reservation", async () => {
    const t = await setup();
    const r = await t.ask();
    expect(r.status).toBe(200);
    expect(r.json.message).toMatchObject({ provider: "claude", model: "claude-sonnet-5-5", content: "Respuesta Claude." });
    expect(t.calls).toHaveLength(1);
    expect(t.calls[0]!.body).toMatchObject({ model: "claude-sonnet-5-5", output_config: { effort: "medium" } });
    expect(t.calls[0]!.body.temperature).toBeUndefined();
    expect(t.calls[0]!.body.messages.every((m: { role: string }) => m.role !== "system")).toBe(true);
    const s = await t.spent();
    expect(s.cost_usd).toBeCloseTo((1000 * 2 + 500 * 10) / 1e6, 9);
    expect(s).toMatchObject({ requests: 1, failures: 0 });
  });

  it("never uses an Opus model, whatever the variable says", () => {
    expect(claudeModel({ CLAUDE_TEXT_MODEL: "claude-opus-5-5" } as never).model).toBe("claude-sonnet-5-5");
    expect(CLAUDE_MODELS.some((m) => /opus|fable/.test(m.model))).toBe(false);
  });

  it("falls back to the free engine when the cap is spent, without calling Anthropic", async () => {
    const t = await setup({ CLAUDE_DAILY_BUDGET_USD: "0.01" });
    const r = await t.ask();
    expect(r.json.message.provider).toBe("workers_ai");
    expect(t.calls).toHaveLength(0);
    expect((await t.spent()).cost_usd).toBe(0);
  });

  it.each([
    ["no credit", { status: 400, body: { type: "error", error: { type: "invalid_request_error", message: "Your credit balance is too low to access the Anthropic API." } } }],
    ["bad key", { status: 401, body: { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } } }],
    ["overloaded", { status: 529, body: { type: "error", error: { type: "overloaded_error", message: "Overloaded" } } }],
  ])("%s: the free engine answers and nothing is counted as spent", async (_n, reply) => {
    const t = await setup();
    t.set(reply);
    const r = await t.ask();
    expect(r.status).toBe(200);
    expect(r.json.message.provider).toBe("workers_ai");
    expect(await t.spent()).toMatchObject({ cost_usd: 0, failures: 1 });
  });

  it("a refusal falls back, and its tokens are counted", async () => {
    const t = await setup();
    t.set({ body: answer("", { stop_reason: "refusal", content: [] }) });
    expect((await t.ask()).json.message.provider).toBe("workers_ai");
    expect((await t.spent()).cost_usd).toBeCloseTo(0.007, 9);
  });

  it("no answer at all keeps the reservation: we cannot know what it cost", async () => {
    const t = await setup();
    t.set({ throws: true });
    expect((await t.ask()).json.message.provider).toBe("workers_ai");
    expect((await t.spent()).cost_usd).toBeGreaterThan(0.01);
  }, 20_000);

  it("sensitive data and privacy mode never reach Anthropic", async () => {
    const t = await setup();
    expect((await t.ask("Mi DNI es 12345678Z, ¿lo pongo en la web?")).json.message.provider).toBe("workers_ai");
    await t.h.db.prepare("INSERT INTO organization_ai_preferences (organization_id, strategy, fallback_policy, privacy_first, openrouter_enabled, updated_at) VALUES (?, 'automatic_free', 'auto', 1, 1, ?)").bind(t.orgId, new Date().toISOString()).run();
    expect((await t.ask("¿Qué hago primero con mi web?")).json.message.provider).toBe("workers_ai");
    expect(t.calls).toHaveLength(0);
  });

  it("concurrent reservations never go past the daily cap, and Free organisations only use their share", async () => {
    const t = await setup({ CLAUDE_DAILY_BUDGET_USD: "0.10" });
    const got = await Promise.all(Array.from({ length: 10 }, () => reserveClaude(t.h.env, 0.03, false)));
    expect(got.filter(Boolean)).toHaveLength(3);
    for (const d of got) if (d) await settleClaude(t.h.env, d, 0.03, 0, false);
    expect(await reserveClaude(t.h.env, 0.02, true)).not.toBeNull();
    expect(await reserveClaude(t.h.env, 0.02, true)).toBeNull();
    expect(await reserveClaude(t.h.env, 0.02, false)).not.toBeNull();
  });

  it("customers never see the engine, the model or the cost", async () => {
    const t = await setup({ PLATFORM_ADMIN_EMAILS: "otra@luna.es" });
    const r = await t.owner.get(`/api/v1/orgs/${t.orgId}/ai/status`);
    expect(JSON.stringify(r.json)).not.toMatch(/claude|anthropic|usd/i);
    expect(r.json).toMatchObject({ engine: "IA DNI Growth", available: true });
    expect(JSON.stringify((await t.ask()).json)).not.toMatch(/claude-|anthropic/i);
  });
});
