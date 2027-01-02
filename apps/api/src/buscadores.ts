import { WorkerEntrypoint } from "cloudflare:workers";
import type { Deps, Env } from "./env";
import { googleJson } from "./lib/google";
import { accessTokenFromRefresh, loadConnection, searchAnalytics, type AnalyticsRow } from "./lib/gsc";
import { log } from "./lib/util";

/**
 * Read-only Search Console access for the studio's own content engine (Worker `studio-os`, same account, service
 * binding, no public address). It reuses the connection of the site's own organisation (vars.SITE_BLOG_ORG_ID)
 * and can only read the four sites below: no customer connection or property is ever reachable from here.
 */
const SITES = new Map([
  ["sc-domain:ibraguimovstudio.com", "ibraguimovstudio.com"],
  ["https://dnigrowth.com/", "dnigrowth.com"],
  ["sc-domain:dnigym.com", "dnigym.com"],
  ["sc-domain:dnidirectos.com", "dnidirectos.com"],
]);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const deps = { fetchImpl: (...args: Parameters<typeof fetch>) => fetch(...args) } as Deps;
type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

let cached: { token: string; until: number } | null = null;
async function token(env: Env): Promise<string> {
  if (cached && cached.until > Date.now()) return cached.token;
  const { refreshToken } = await loadConnection(env, env.SITE_BLOG_ORG_ID ?? "");
  cached = { token: await accessTokenFromRefresh(env, deps, refreshToken), until: Date.now() + 40 * 60_000 };
  return cached.token;
}

export class Buscadores extends WorkerEntrypoint<Env> {
  private async safe<T extends object>(what: string, run: (token: string) => Promise<T>): Promise<Result<T>> {
    try {
      return { ok: true, ...(await run(await token(this.env))) };
    } catch (e) {
      const error = (e instanceof Error ? e.message : String(e)).slice(0, 120);
      cached = null;
      log("error", "buscadores.failed", { what, error });
      return { ok: false, error };
    }
  }

  async consulta(site: string, q: { startDate: string; endDate: string; dimensions: ("date" | "query" | "page")[]; rowLimit: number }): Promise<Result<{ rows: AnalyticsRow[] }>> {
    const dims = q.dimensions.filter((d) => d === "date" || d === "query" || d === "page");
    if (!SITES.has(site) || !DATE.test(q.startDate) || !DATE.test(q.endDate) || !dims.length) return { ok: false, error: "not_allowed" };
    return this.safe("query", async (t) => ({ rows: await searchAnalytics(deps, t, site, { startDate: q.startDate, endDate: q.endDate, dimensions: dims, rowLimit: Math.min(25_000, Math.max(1, Math.trunc(q.rowLimit))) }) }));
  }

  async inspecciona(site: string, url: string): Promise<Result<{ verdict: string; coverage: string; canonical: string; lastCrawl: string }>> {
    if (!SITES.has(site) || URL.parse(url)?.host !== SITES.get(site)) return { ok: false, error: "not_allowed" };
    return this.safe("inspect", async (t) => {
      const b = await googleJson(deps, "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect", { method: "POST", headers: { authorization: `Bearer ${t}`, "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ inspectionUrl: url, siteUrl: site, languageCode: "es" }) });
      const r = b?.inspectionResult?.indexStatusResult ?? {};
      const s = (v: unknown) => (typeof v === "string" ? v.slice(0, 500) : "");
      return { verdict: s(r.verdict), coverage: s(r.coverageState), canonical: s(r.googleCanonical), lastCrawl: s(r.lastCrawlTime) };
    });
  }

  async mapa(site: string, url: string): Promise<Result<{ submitted: string; errors: number; warnings: number; pending: boolean }>> {
    if (!SITES.has(site) || URL.parse(url)?.host !== SITES.get(site)) return { ok: false, error: "not_allowed" };
    return this.safe("sitemap", async (t) => {
      const b = await googleJson(deps, `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/sitemaps/${encodeURIComponent(url)}`, { headers: { authorization: `Bearer ${t}`, accept: "application/json" } });
      return { submitted: String(b?.lastSubmitted ?? "").slice(0, 30), errors: Number(b?.errors ?? 0) || 0, warnings: Number(b?.warnings ?? 0) || 0, pending: b?.isPending === true };
    });
  }
}
