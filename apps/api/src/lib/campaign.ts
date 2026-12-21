/**
 * Campañas de temporada. Las escribe el panel de Ibraguimov Studio en `campaigns`; aquí se leen para enseñar el precio
 * rebajado y aplicarlo al contratar con un cupón de Stripe de un solo uso por pago (duration once).
 */
import { campaignOffer, effectivePct } from "@dni/core/campaign";
import type { Deps, Env } from "../env";
import { stripeApi } from "./stripe";

export interface CampaignRow { id: string; name: string; headline: string; theme: string; percent: number; starts_at: number; ends_at: number; enabled: number }
const DAY = 86_400_000;

export const activeCampaign = (env: Env, now = Date.now()) =>
  env.DB.prepare("SELECT * FROM campaigns WHERE enabled = 1 AND starts_at <= ? AND ends_at > ? ORDER BY starts_at DESC LIMIT 1").bind(now, now).first<CampaignRow>().catch(() => null);

const before = async (env: Env, c: CampaignRow) =>
  (await env.DB.prepare("SELECT percent FROM campaigns WHERE enabled = 1 AND id != ? AND starts_at < ? AND ends_at > ?").bind(c.id, c.starts_at, c.starts_at - 30 * DAY).all<{ percent: number }>().catch(() => ({ results: [] as { percent: number }[] }))).results.map((r) => r.percent);

/** La campaña en marcha con el precio de cada plan de pago (mensual y anual al mes, sin IVA). Sin campaña, null. */
export async function publicCampaign(env: Env) {
  const c = await activeCampaign(env);
  if (!c) return null;
  const prev = await before(env, c);
  const rows = (await env.DB.prepare("SELECT code, price_eur_month, price_eur_year FROM plans WHERE active = 1 AND price_eur_month > 0").all<{ code: string; price_eur_month: number; price_eur_year: number }>()).results;
  const plans = Object.fromEntries(rows.map((p) => [p.code, { monthly: campaignOffer(c.percent, prev, p.price_eur_month), yearly: campaignOffer(c.percent, prev, Math.round((p.price_eur_year / 12) * 100) / 100) }]));
  return { id: c.id, name: c.name, headline: c.headline, theme: c.theme, percent: effectivePct(c.percent, 1), before: prev, endsAt: c.ends_at, plans };
}

/** Cupón de Stripe de esta campaña para un precio. Mismo id siempre: se crea una vez y se reutiliza. */
export async function campaignCoupon(env: Env, deps: Deps, c: CampaignRow, priceId: string, planCode: string, interval: string): Promise<string | null> {
  const pct = effectivePct(c.percent, 1);
  if (!pct) return null;
  const id = `dnig-${c.id}-${planCode}-${interval}-${pct}`.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 120);
  const exists = () => stripeApi(env, deps, "GET", `/coupons/${id}`).then(() => true, () => false);
  if (await exists()) return id;
  const price = await stripeApi<{ product: string }>(env, deps, "GET", `/prices/${encodeURIComponent(priceId)}`);
  try {
    await stripeApi(env, deps, "POST", "/coupons", {
      id, percent_off: pct, duration: "once", name: `${c.name} -${pct} %`.slice(0, 40), "applies_to[products][0]": price.product,
      redeem_by: Math.floor(c.ends_at / 1000), "metadata[managed_by]": "dni-growth", "metadata[campaign]": c.id,
    }, `coupon:${id}`);
  } catch (e) {
    if (!(await exists())) throw e; // si otra petición lo acaba de crear, vale igual
  }
  return id;
}
