import Anthropic from "@anthropic-ai/sdk";
import { approxTokens, CLAUDE_MODELS, CLAUDE_TEXT_MODEL_DEFAULT, estimateTextCostUsd, type AiTask, type ChatMessage, type TextModel } from "@dni/core";
import type { Deps, Env } from "../env";

/**
 * Claude (Anthropic API): first engine of the single AI service (lib/ai.ts). It is the only PAID text
 * provider, so every call reserves its worst-case cost against a daily and a monthly cap BEFORE it is sent
 * and settles the real cost afterwards. Without ANTHROPIC_API_KEY, or with the cap spent, the free chain
 * (Workers AI, Groq, Gemini, OpenRouter) answers as before.
 *
 * Opus and Fable models are deliberately not in CLAUDE_MODELS: the owner asked for a mid-range model.
 */

/** Hard ceilings in code: a wrong variable can never authorise more than this. */
export const CLAUDE_MAX_DAILY_USD = 5;
export const CLAUDE_MAX_MONTHLY_USD = 60;
/** Share of the daily cap that Free organisations may use together, so they never starve paying customers. */
export const CLAUDE_FREE_PLAN_SHARE = 0.3;

const money = (v: string | undefined, fallback: number, max: number) => {
  const n = Number(v ?? fallback);
  return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : fallback;
};
export const claudeDailyCap = (env: Env) => money(env.CLAUDE_DAILY_BUDGET_USD, 0.5, CLAUDE_MAX_DAILY_USD);
export const claudeMonthlyCap = (env: Env) => money(env.CLAUDE_MONTHLY_BUDGET_USD, 10, CLAUDE_MAX_MONTHLY_USD);
export const claudeReady = (env: Env) => !!env.ANTHROPIC_API_KEY && claudeDailyCap(env) > 0 && claudeMonthlyCap(env) > 0;

export function claudeModel(env: Env): TextModel {
  return CLAUDE_MODELS.find((m) => m.model === env.CLAUDE_TEXT_MODEL) ?? CLAUDE_MODELS.find((m) => m.model === CLAUDE_TEXT_MODEL_DEFAULT)!;
}

export type ClaudeEffort = "low" | "medium" | "high";
/** Medium by default (owner's choice); one-word classifications always use low. */
export function claudeEffort(env: Env, task: AiTask): ClaudeEffort {
  if (task === "classification") return "low";
  return env.CLAUDE_EFFORT === "low" || env.CLAUDE_EFFORT === "high" ? env.CLAUDE_EFFORT : "medium";
}
/** Thinking counts towards max_tokens, so the answer keeps its own room on top of this allowance. */
const THINKING_ROOM: Record<ClaudeEffort, number> = { low: 1024, medium: 3000, high: 6000 };
export const claudeMaxTokens = (answerTokens: number, effort: ClaudeEffort) => answerTokens + THINKING_ROOM[effort];

const today = () => new Date().toISOString().slice(0, 10);

export async function claudeSpend(env: Env): Promise<{ today: number; month: number }> {
  const day = today();
  const r = await env.DB.prepare("SELECT COALESCE(SUM(cost_usd), 0) AS month, COALESCE(SUM(CASE WHEN day = ? THEN cost_usd END), 0) AS today FROM ai_usage_daily WHERE provider = 'claude' AND day >= ?")
    .bind(day, `${day.slice(0, 7)}-01`)
    .first<{ month: number; today: number }>();
  return { today: r?.today ?? 0, month: r?.month ?? 0 };
}

/** Reserves `usd` in one statement, so concurrent requests can never go past the caps together. */
export async function reserveClaude(env: Env, usd: number, freePlan: boolean): Promise<string | null> {
  const day = today();
  const dayCap = claudeDailyCap(env) * (freePlan ? CLAUDE_FREE_PLAN_SHARE : 1);
  await env.DB.prepare("INSERT INTO ai_usage_daily (day, provider, requests, failures, cost_usd) VALUES (?, 'claude', 0, 0, 0) ON CONFLICT(day, provider) DO NOTHING").bind(day).run();
  const r = await env.DB.prepare(
    `UPDATE ai_usage_daily SET cost_usd = cost_usd + ?1
     WHERE day = ?2 AND provider = 'claude' AND cost_usd + ?1 <= ?3
       AND (SELECT COALESCE(SUM(cost_usd), 0) FROM ai_usage_daily WHERE provider = 'claude' AND day >= ?4) + ?1 <= ?5`,
  )
    .bind(usd, day, dayCap, `${day.slice(0, 7)}-01`, claudeMonthlyCap(env))
    .run();
  return r.meta.changes === 1 ? day : null;
}

export async function settleClaude(env: Env, day: string, reservedUsd: number, realUsd: number, failed: boolean): Promise<void> {
  await env.DB.prepare("UPDATE ai_usage_daily SET requests = requests + 1, failures = failures + ?, cost_usd = MAX(0, cost_usd - ? + ?) WHERE day = ? AND provider = 'claude'")
    .bind(failed ? 1 : 0, reservedUsd, realUsd, day)
    .run();
}

export class ClaudeCallError extends Error {
  constructor(
    readonly code: string,
    /** What the failed call may have cost: 0 when Anthropic rejected it, the reservation when we cannot know. */
    readonly costUsd: number,
  ) {
    super(code);
  }
}

export interface ClaudeAnswer {
  text: string;
  servedModel: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
}

/** Worst case of a request: every input token plus the whole output allowance. */
export function claudeWorstCaseUsd(env: Env, messages: ChatMessage[], maxTokens: number): number {
  const input = Math.ceil(approxTokens(messages.map((m) => m.content).join("\n")) * 1.5) + 200;
  return estimateTextCostUsd(claudeModel(env), { input, output: maxTokens });
}

/** One call through the official SDK. The key is never logged or returned. */
export async function callClaude(env: Env, deps: Deps, messages: ChatMessage[], opts: { maxTokens: number; effort: ClaudeEffort; reservedUsd: number }): Promise<ClaudeAnswer> {
  const m = claudeModel(env);
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, fetch: ((i: RequestInfo | URL, init?: RequestInit) => deps.fetchImpl(i, init)) as typeof fetch, maxRetries: 1, timeout: 80_000 });
  const system = messages.filter((x) => x.role === "system").map((x) => x.content).join("\n");
  const turns: Anthropic.MessageParam[] = messages.filter((x) => x.role !== "system").map((x) => ({ role: x.role === "assistant" ? "assistant" : "user", content: x.content }));
  let res: Anthropic.Message;
  try {
    res = await client.messages.create({ model: m.model, max_tokens: opts.maxTokens, output_config: { effort: opts.effort }, ...(system ? { system } : {}), messages: turns });
  } catch (e) {
    if (e instanceof Anthropic.APIConnectionError) throw new ClaudeCallError("claude_sin_respuesta", opts.reservedUsd);
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw new ClaudeCallError("claude_clave_rechazada", 0);
    if (e instanceof Anthropic.RateLimitError) throw new ClaudeCallError("claude_limite_frecuencia", 0);
    // The only message we read: no credit left in the Console organisation (a 400, not a typed error).
    if (e instanceof Anthropic.BadRequestError) throw new ClaudeCallError(/credit balance/i.test(e.message) ? "claude_sin_saldo" : "claude_400", 0);
    if (e instanceof Anthropic.APIError) throw new ClaudeCallError(`claude_${e.status ?? "error"}`, 0);
    throw new ClaudeCallError("claude_error", opts.reservedUsd);
  }
  const inputTokens = res.usage.input_tokens + (res.usage.cache_creation_input_tokens ?? 0) + (res.usage.cache_read_input_tokens ?? 0);
  const costUsd = estimateTextCostUsd(m, { input: inputTokens, output: res.usage.output_tokens });
  if (res.stop_reason === "refusal") throw new ClaudeCallError("claude_rechazo", costUsd);
  const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
  if (!text) throw new ClaudeCallError(res.stop_reason === "max_tokens" ? "claude_sin_espacio" : "empty", costUsd);
  return { text, servedModel: res.model, inputTokens, outputTokens: res.usage.output_tokens, costUsd };
}
