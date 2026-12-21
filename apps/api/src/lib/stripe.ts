/**
 * Stripe integration (server only). The secret key lives in Cloudflare secrets and never leaves the Worker.
 *
 * Access model:
 *   - no STRIPE_SECRET_KEY                 → payments not configured (nothing is charged).
 *   - test key (sk_test_/rk_test_)         → "test": only platform admins can open a checkout, so real visitors
 *                                            never see a sandbox payment page. Cards are Stripe test cards.
 *   - BILLING_ENABLED="true"               → "open": every org member with billing:manage can subscribe.
 *   - live key without BILLING_ENABLED     → "off": nothing can be charged until the owner flips the flag.
 */
import { decryptJson, encryptJson, RETENTION_DISCOUNT } from "@dni/core";
import { auditStmt } from "./audit";
import type { Deps, Env } from "../env";
import { log, nowIso, uuid } from "./util";

export type StripeMode = "test" | "live" | null;
export const STRIPE_API_VERSION = "2025-03-31.basil";
export type BillingAccess = "not_configured" | "off" | "test_admin_only" | "open";

export const stripeMode = (env: Env): StripeMode => {
  const k = env.STRIPE_SECRET_KEY ?? "";
  if (/^(sk|rk)_test_/.test(k)) return "test";
  if (/^(sk|rk)_live_/.test(k)) return "live";
  return null;
};

/**
 * Payments open to everyone: BILLING_ENABLED="true", or "auto" with a live key (the account must still be
 * able to charge, see stripeReady). "auto" + test key keeps the sandbox admin-only.
 */
export const billingFlag = (env: Env) => env.BILLING_ENABLED === "true" || (env.BILLING_ENABLED === "auto" && stripeMode(env) === "live");

export function billingAccess(env: Env): BillingAccess {
  const mode = stripeMode(env);
  if (!mode) return "not_configured";
  if (billingFlag(env)) return "open";
  return mode === "test" ? "test_admin_only" : "off";
}


export class StripeApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    /** Name of the field Stripe rejected (never its value). */
    readonly param?: string,
  ) {
    super(`stripe_${status}_${code}`);
  }
}

type Params = Record<string, string | number | boolean | undefined | null>;

function encode(params: Params): string {
  const f = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null) f.append(k, String(v));
  return f.toString();
}

async function bodyFingerprint(body: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body)));
  return Array.from(digest.slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Minimal Stripe REST client (form-encoded), with idempotency keys on every POST. */
export async function stripeApi<T>(env: Env, deps: Deps, method: "GET" | "POST" | "DELETE", path: string, params: Params = {}, idempotencyKey?: string): Promise<T> {
  if (!env.STRIPE_SECRET_KEY) throw new StripeApiError(503, "not_configured");
  const qs = encode(params);
  const url = `https://api.stripe.com/v1${path}${method !== "POST" && qs ? `?${qs}` : ""}`;
  const headers: Record<string, string> = { authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, "stripe-version": STRIPE_API_VERSION };
  if (method === "POST") {
    headers["content-type"] = "application/x-www-form-urlencoded";
    // Stripe rejects a key reused with different parameters (idempotency_error) for 24 h, so the key carries a
    // fingerprint of the body: identical requests still collapse into one, changed ones (a renamed product) go through.
    if (idempotencyKey) headers["idempotency-key"] = `${idempotencyKey}:${await bodyFingerprint(qs)}`;
  }
  const res = await deps.fetchImpl(url, { method, headers, body: method === "POST" ? qs : undefined, signal: AbortSignal.timeout(20_000) });
  const json = (await res.json().catch(() => ({}))) as { error?: { code?: string; type?: string; param?: string } } & T;
  if (!res.ok) {
    const code = (json.error?.code ?? json.error?.type ?? "error").slice(0, 60);
    // The parameter name (never its value) says which field Stripe rejected.
    const param = (json.error?.param ?? "").slice(0, 80) || undefined;
    log("warn", "stripe.api_error", { path: path.replace(/\/[a-z]{2,6}_[A-Za-z0-9]+/g, "/:id"), status: res.status, code, param });
    throw new StripeApiError(res.status, code, param);
  }
  return json;
}

// ── Platform settings (non-secret identifiers such as the portal configuration id) ─────────────────
export async function getSetting(db: D1Database, k: string): Promise<string | null> {
  const r = await db.prepare("SELECT v FROM platform_settings WHERE k = ?").bind(k).first<{ v: string }>();
  return r?.v ?? null;
}
export async function setSetting(db: D1Database, k: string, v: string) {
  await db.prepare("INSERT INTO platform_settings (k, v, updated_at) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at").bind(k, v, nowIso()).run();
}

// ── Catalogue sync: products, monthly + annual prices, tax, retention coupon and portal (idempotent) ─
interface PlanRow {
  code: string;
  name: string;
  price_eur_month: number;
  price_eur_year: number | null;
  stripe_price_id: string | null;
  stripe_price_id_year: string | null;
}
interface StripePrice {
  id: string;
  unit_amount: number | null;
  currency: string;
  active: boolean;
  recurring: { interval: string } | null;
  product: string | { id: string };
}

export const productIdFor = (code: string) => `dni_growth_${code}`;
export const lookupKeyFor = (code: string, interval: "month" | "year" = "month") => `dni_growth_${code}_${interval === "year" ? "yearly" : "monthly"}_eur`;

type PriceAction = "kept" | "created" | "replaced";

export interface CatalogSyncResult {
  mode: StripeMode;
  plans: Array<{ code: string; productId: string; priceId: string; amountEur: number; action: PriceAction; priceIdYear: string | null; amountEurYear: number | null; yearAction: PriceAction | null }>;
  portalConfigurationId: string;
  portalAction: "created" | "updated";
  tax: { mode: "automatic" | "manual"; taxRateId: string | null };
  couponId: string;
  account: { chargesEnabled: boolean; detailsSubmitted: boolean; name: string | null };
}

async function ensurePrice(env: Env, deps: Deps, productId: string, code: string, interval: "month" | "year", amount: number): Promise<{ priceId: string; action: PriceAction }> {
  const lookup = lookupKeyFor(code, interval);
  const existing = await stripeApi<{ data: StripePrice[] }>(env, deps, "GET", "/prices", { "lookup_keys[]": lookup, active: true, limit: 1 });
  const cur = existing.data[0];
  if (cur && cur.unit_amount === amount && cur.currency === "eur" && cur.recurring?.interval === interval) return { priceId: cur.id, action: "kept" };
  // A new price takes over the lookup key; the old one is archived (existing subscribers keep their price).
  const created = await stripeApi<StripePrice>(
    env,
    deps,
    "POST",
    "/prices",
    {
      product: productId,
      currency: "eur",
      unit_amount: amount,
      "recurring[interval]": interval,
      lookup_key: lookup,
      transfer_lookup_key: true,
      tax_behavior: "exclusive",
      "metadata[plan_code]": code,
      "metadata[interval]": interval,
    },
    `price:${lookup}:${amount}`,
  );
  if (cur) await stripeApi(env, deps, "POST", `/prices/${cur.id}`, { active: false }, `archive:${cur.id}`);
  return { priceId: created.id, action: cur ? "replaced" : "created" };
}

/** Account readiness: a live account can only take payments once Stripe has verified it (charges_enabled). */
export async function refreshAccountStatus(env: Env, deps: Deps): Promise<CatalogSyncResult["account"]> {
  const mode = stripeMode(env);
  const acct = await stripeApi<{ charges_enabled?: boolean; details_submitted?: boolean; settings?: { dashboard?: { display_name?: string } }; business_profile?: { name?: string } }>(env, deps, "GET", "/account");
  const out = { chargesEnabled: acct.charges_enabled === true, detailsSubmitted: acct.details_submitted === true, name: acct.settings?.dashboard?.display_name ?? acct.business_profile?.name ?? null };
  await setSetting(env.DB, `stripe_account_${mode}`, JSON.stringify({ ...out, checkedAt: nowIso() }));
  return out;
}

export async function accountStatus(env: Env): Promise<{ chargesEnabled: boolean; detailsSubmitted: boolean; name: string | null; checkedAt?: string } | null> {
  const mode = stripeMode(env);
  if (!mode) return null;
  const raw = await getSetting(env.DB, `stripe_account_${mode}`);
  return raw ? JSON.parse(raw) : null;
}

/**
 * VAT: Stripe Tax only when the owner activated it AND registered Spain in it; otherwise Spanish VAT (21 %) as a
 * fixed rate for customers in Spain. Stripe Tax without a registration is «active» but charges 0 %, so every sale
 * in Spain would go out without VAT and the owner would have to pay it.
 */
async function ensureTax(env: Env, deps: Deps, mode: StripeMode): Promise<CatalogSyncResult["tax"]> {
  let automatic = false;
  try {
    const s = await stripeApi<{ status?: string }>(env, deps, "GET", "/tax/settings");
    if (s.status === "active") {
      const regs = await stripeApi<{ data?: Array<{ country?: string }> }>(env, deps, "GET", "/tax/registrations", { status: "active", limit: 100 });
      automatic = (regs.data ?? []).some((r) => r.country === "ES");
      if (!automatic) log("warn", "stripe.tax_without_registration", { mode });
    }
  } catch (e) {
    if (!(e instanceof StripeApiError)) throw e;
  }
  let taxRateId = await getSetting(env.DB, `stripe_tax_rate_es_${mode}`);
  if (!automatic && !taxRateId) {
    const rate = await stripeApi<{ id: string }>(
      env,
      deps,
      "POST",
      "/tax_rates",
      { display_name: "IVA", description: "IVA España 21 %", percentage: 21, inclusive: false, country: "ES", jurisdiction: "ES", tax_type: "vat", "metadata[managed_by]": "dni-growth" },
      `taxrate:es21:${mode}`,
    );
    taxRateId = rate.id;
    await setSetting(env.DB, `stripe_tax_rate_es_${mode}`, taxRateId);
  }
  await setSetting(env.DB, `stripe_tax_mode_${mode}`, automatic ? "automatic" : "manual");
  return { mode: automatic ? "automatic" : "manual", taxRateId: automatic ? null : taxRateId };
}

export async function taxConfig(env: Env): Promise<{ mode: "automatic" | "manual"; taxRateId: string | null }> {
  const mode = stripeMode(env);
  const m = mode ? await getSetting(env.DB, `stripe_tax_mode_${mode}`) : null;
  return m === "automatic" ? { mode: "automatic", taxRateId: null } : { mode: "manual", taxRateId: mode ? await getSetting(env.DB, `stripe_tax_rate_es_${mode}`) : null };
}

/** Name shown on Stripe Checkout, invoices and the customer portal (never "DNI Growth Growth"). */
export const productNameFor = (planName: string) => `DNI Growth · Plan ${planName}`;

export async function syncStripeCatalog(env: Env, deps: Deps, appOrigin: string): Promise<CatalogSyncResult> {
  const mode = stripeMode(env);
  if (!mode) throw new StripeApiError(503, "not_configured");
  const account = await refreshAccountStatus(env, deps);
  const { results: plans } = await env.DB.prepare(
    "SELECT code, name, price_eur_month, price_eur_year, stripe_price_id, stripe_price_id_year FROM plans WHERE active = 1 AND price_eur_month > 0 ORDER BY position",
  ).all<PlanRow>();
  const out: CatalogSyncResult["plans"] = [];

  for (const p of plans) {
    const productId = productIdFor(p.code);
    // Product with a deterministic id: creating it twice fails with resource_already_exists → we update it instead.
    try {
      await stripeApi(env, deps, "POST", "/products", { id: productId, name: productNameFor(p.name), "metadata[plan_code]": p.code, "metadata[managed_by]": "dni-growth", tax_code: "txcd_10103001" }, `product:${productId}:v1`);
    } catch (e) {
      if (!(e instanceof StripeApiError) || e.code !== "resource_already_exists") throw e;
      await stripeApi(env, deps, "POST", `/products/${productId}`, { name: productNameFor(p.name), active: true, "metadata[plan_code]": p.code, "metadata[managed_by]": "dni-growth" });
    }
    const monthly = await ensurePrice(env, deps, productId, p.code, "month", Math.round(p.price_eur_month * 100));
    const yearly = p.price_eur_year && p.price_eur_year > 0 ? await ensurePrice(env, deps, productId, p.code, "year", Math.round(p.price_eur_year * 100)) : null;
    await env.DB.prepare("UPDATE plans SET stripe_price_id = ?, stripe_price_id_year = ? WHERE code = ?").bind(monthly.priceId, yearly?.priceId ?? null, p.code).run();
    out.push({
      code: p.code,
      productId,
      priceId: monthly.priceId,
      amountEur: p.price_eur_month,
      action: monthly.action,
      priceIdYear: yearly?.priceId ?? null,
      amountEurYear: yearly ? p.price_eur_year : null,
      yearAction: yearly?.action ?? null,
    });
  }

  const tax = await ensureTax(env, deps, mode);

  // Retention offer: 30 % off for 2 months, applied at most once per organisation (enforced in the app).
  try {
    await stripeApi(
      env,
      deps,
      "POST",
      "/coupons",
      { id: RETENTION_DISCOUNT.couponId, percent_off: RETENTION_DISCOUNT.percentOff, duration: "repeating", duration_in_months: RETENTION_DISCOUNT.months, name: RETENTION_COUPON_NAME, "metadata[managed_by]": "dni-growth" },
      `coupon:${RETENTION_DISCOUNT.couponId}:v2`,
    );
  } catch (e) {
    if (!(e instanceof StripeApiError) || e.code !== "resource_already_exists") throw e;
  }

  // Customer portal: payment method, invoices, cancel at period end, switch plan and interval.
  // Upgrades apply now with proration; downgrades and annual → monthly apply at the end of the period.
  const portal: Params = {
    "business_profile[headline]": "DNI Growth — gestiona tu suscripción",
    "business_profile[privacy_policy_url]": `${appOrigin}/legal/privacidad`,
    "business_profile[terms_of_service_url]": `${appOrigin}/legal/condiciones`,
    "features[invoice_history][enabled]": true,
    "features[payment_method_update][enabled]": true,
    "features[customer_update][enabled]": true,
    "features[customer_update][allowed_updates][0]": "email",
    "features[customer_update][allowed_updates][1]": "address",
    "features[customer_update][allowed_updates][2]": "tax_id",
    "features[customer_update][allowed_updates][3]": "name",
    "features[subscription_cancel][enabled]": true,
    "features[subscription_cancel][mode]": "at_period_end",
    "features[subscription_cancel][cancellation_reason][enabled]": true,
    "features[subscription_cancel][cancellation_reason][options][0]": "too_expensive",
    "features[subscription_cancel][cancellation_reason][options][1]": "missing_features",
    "features[subscription_cancel][cancellation_reason][options][2]": "switched_service",
    "features[subscription_cancel][cancellation_reason][options][3]": "unused",
    "features[subscription_cancel][cancellation_reason][options][4]": "low_quality",
    "features[subscription_cancel][cancellation_reason][options][5]": "other",
    "features[subscription_update][enabled]": true,
    "features[subscription_update][default_allowed_updates][0]": "price",
    // The difference is charged when they move up (as /precios and the terms say), not weeks later on the next invoice.
    // Moving up during the free trial ends the trial (Stripe's default), so a trial never opens a dearer plan for free.
    "features[subscription_update][proration_behavior]": "always_invoice",
    "features[subscription_update][schedule_at_period_end][conditions][0][type]": "decreasing_item_amount",
    "features[subscription_update][schedule_at_period_end][conditions][1][type]": "shortening_interval",
    default_return_url: `${appOrigin}/app`,
  };
  out.forEach((p, i) => {
    portal[`features[subscription_update][products][${i}][product]`] = p.productId;
    portal[`features[subscription_update][products][${i}][prices][0]`] = p.priceId;
    if (p.priceIdYear) portal[`features[subscription_update][products][${i}][prices][1]`] = p.priceIdYear;
  });
  const settingKey = `stripe_portal_config_${mode}`;
  const storedId = await getSetting(env.DB, settingKey);
  let portalConfigurationId: string;
  let portalAction: "created" | "updated";
  if (storedId) {
    await stripeApi(env, deps, "POST", `/billing_portal/configurations/${storedId}`, portal);
    portalConfigurationId = storedId;
    portalAction = "updated";
  } else {
    const cfg = await stripeApi<{ id: string }>(env, deps, "POST", "/billing_portal/configurations", portal, `portal-config:${mode}:v2`);
    portalConfigurationId = cfg.id;
    portalAction = "created";
    await setSetting(env.DB, settingKey, cfg.id);
  }
  await setSetting(env.DB, `stripe_catalog_signature_${mode}`, await catalogSignature(env));
  return { mode, plans: out, portalConfigurationId, portalAction, tax, couponId: RETENTION_DISCOUNT.couponId, account };
}

/** Changes whenever a price, the webhook event list or the sync version changes → triggers an automatic re-sync. */
async function catalogSignature(env: Env): Promise<string> {
  const { results } = await env.DB.prepare("SELECT code, price_eur_month, price_eur_year FROM plans WHERE active = 1 ORDER BY position").all<{ code: string; price_eur_month: number; price_eur_year: number | null }>();
  return `v4|${WEBHOOK_EVENTS.join(",")}|${results.map((r) => `${r.code}:${r.price_eur_month}:${r.price_eur_year ?? 0}`).join(",")}`;
}

/**
 * Cron: as soon as the owner stores a Stripe key (test or live), the platform creates the catalogue,
 * portal and webhook by itself, and re-syncs when prices change. Account status refreshes hourly.
 * Failures back off for an hour and never block the rest of the cron.
 */
export async function maybeAutoSyncStripe(env: Env, deps: Deps, appOrigin: string): Promise<"skipped" | "synced" | "refreshed" | "failed"> {
  const mode = stripeMode(env);
  if (!mode) return "skipped";
  const lastTry = await getSetting(env.DB, `stripe_autosync_last_${mode}`);
  if (lastTry && Date.now() - Date.parse(lastTry) < 3_600_000) return "skipped";
  const signature = await getSetting(env.DB, `stripe_catalog_signature_${mode}`);
  const webhookReady = (await webhookSecrets(env)).length > 0;
  await setSetting(env.DB, `stripe_autosync_last_${mode}`, nowIso());
  try {
    if (signature !== (await catalogSignature(env)) || !webhookReady) {
      const catalog = await syncStripeCatalog(env, deps, appOrigin);
      const webhook = await ensureWebhookEndpoint(env, deps, appOrigin);
      await auditStmt(env.DB, { organizationId: null, actorUserId: null, action: "platform.stripe_catalog_autosync", entityType: "plan", after: { mode, plans: catalog.plans.map((p) => `${p.code}:${p.action}/${p.yearAction ?? "-"}`), webhook: webhook.action, chargesEnabled: catalog.account.chargesEnabled } }).run();
      return "synced";
    }
    await refreshAccountStatus(env, deps);
    // Registering Spain in Stripe Tax (or leaving it) is picked up within the hour.
    await ensureTax(env, deps, mode);
    return "refreshed";
  } catch (e) {
    log("error", "stripe.autosync_failed", { mode, error: e instanceof StripeApiError ? e.code : String(e).slice(0, 120) });
    return "failed";
  }
}

// ── Checkout: one builder for real sales and for the watchdog that opens every payment page ─────────
export interface CheckoutSpec {
  priceId: string;
  trialDays: number;
  tax: { mode: "automatic" | "manual"; taxRateId: string | null };
  orgId: string;
  planCode: string;
  interval: string;
  /** Cupón de una campaña de temporada: va en lugar de los códigos promocionales (Stripe no deja los dos). */
  coupon?: string | null;
}

/** Everything a subscription checkout sends to Stripe except who pays (customer or email). */
export function checkoutParams(env: Env, s: CheckoutSpec): Params {
  const back = `${env.APP_ORIGIN}/app/o/${s.orgId}/billing?checkout=`;
  return {
    mode: "subscription",
    "line_items[0][price]": s.priceId,
    "line_items[0][quantity]": 1,
    // Fixed VAT goes on the subscription, not on the line: it survives a plan change made in the portal.
    // (Stripe no longer accepts `dynamic_tax_rates`: it answers 400 and nobody could pay.)
    ...(s.tax.mode === "automatic" ? { "automatic_tax[enabled]": true } : s.tax.taxRateId ? { "subscription_data[default_tax_rates][0]": s.tax.taxRateId } : {}),
    success_url: `${back}success`,
    cancel_url: `${back}cancel`,
    client_reference_id: s.orgId,
    locale: "es",
    ...(s.coupon ? { "discounts[0][coupon]": s.coupon, "metadata[campaign_coupon]": s.coupon } : { allow_promotion_codes: true }),
    billing_address_collection: "required",
    "tax_id_collection[enabled]": true,
    payment_method_collection: "always",
    "custom_text[submit][message]": s.trialDays
      ? `Prueba gratis de ${s.trialDays} días: no se cobra nada hoy. Te avisaremos por email antes del primer cobro y puedes cancelar en un clic desde DNI Growth.`
      : "Aceptaste las condiciones de contratación en DNI Growth. Puedes cancelar cuando quieras desde la app; el acceso sigue hasta el final del periodo pagado.",
    "metadata[organization_id]": s.orgId,
    "metadata[plan_code]": s.planCode,
    "metadata[interval]": s.interval,
    "subscription_data[metadata][organization_id]": s.orgId,
    "subscription_data[metadata][plan_code]": s.planCode,
    ...(s.trialDays ? { "subscription_data[trial_period_days]": s.trialDays, "subscription_data[trial_settings][end_behavior][missing_payment_method]": "cancel" } : {}),
  };
}

const PROBE_EVERY_MS = 12 * 3_600_000;

/**
 * Watchdog: opens the payment page of every plan (monthly and yearly) exactly as a customer would, checks the
 * amount and the VAT, and closes it at once. Nothing is charged and nobody receives the link. It runs twice a day,
 * as soon as what we send to Stripe changes (new code, price or tax) and on every status round while it fails.
 * Null = payments are not open in this environment.
 */
export async function probeCheckouts(env: Env, deps: Deps): Promise<{ ok: boolean; detail: string } | null> {
  const mode = stripeMode(env);
  if (!mode || billingAccess(env) !== "open") return null;
  const { results: plans } = await env.DB.prepare(
    "SELECT code, name, price_eur_month, price_eur_year, stripe_price_id, stripe_price_id_year, trial_days FROM plans WHERE active = 1 AND price_eur_month > 0 ORDER BY position",
  ).all<{ code: string; name: string; price_eur_month: number; price_eur_year: number | null; stripe_price_id: string | null; stripe_price_id_year: string | null; trial_days: number }>();
  const tax = await taxConfig(env);
  const offers = plans.flatMap((p) => [
    { name: `${p.name} mensual`, eur: p.price_eur_month, priceId: p.stripe_price_id, planCode: p.code, interval: "month", trialDays: p.trial_days },
    // Without the trial, so the first charge of a plan that has one is checked too.
    ...(p.price_eur_year ? [{ name: `${p.name} anual`, eur: p.price_eur_year, priceId: p.stripe_price_id_year, planCode: p.code, interval: "year", trialDays: 0 }] : []),
  ]);
  if (offers.length === 0 || offers.some((o) => !o.priceId)) return null; // catalogue not created yet
  const specs = offers.map((o) => ({ ...o, params: checkoutParams(env, { priceId: o.priceId!, trialDays: o.trialDays, tax, orgId: "comprobacion", planCode: o.planCode, interval: o.interval }) }));
  const print = await bodyFingerprint(specs.map((s) => encode(s.params)).join("|"));
  const key = `stripe_checkout_probe_${mode}`;
  const last = JSON.parse((await getSetting(env.DB, key)) ?? "null") as { at: string; ok: boolean; detail: string; print: string } | null;
  if (last?.ok && last.print === print && Date.now() - Date.parse(last.at) < PROBE_EVERY_MS) return { ok: true, detail: last.detail };

  const run = uuid();
  const results = await Promise.all(
    specs.map(async (s): Promise<string | null> => {
      try {
        const cs = await stripeApi<{ id: string; url?: string; amount_subtotal?: number; total_details?: { amount_tax?: number } }>(env, deps, "POST", "/checkout/sessions", s.params, `probe:${run}:${s.planCode}:${s.interval}`);
        await stripeApi(env, deps, "POST", `/checkout/sessions/${encodeURIComponent(cs.id)}/expire`, {}, `probe-close:${cs.id}`).catch(() => undefined);
        if (!cs.url) return `${s.name}: sin página de pago`;
        const net = s.trialDays ? 0 : Math.round(s.eur * 100);
        if (cs.amount_subtotal !== net) return `${s.name}: importe distinto del publicado`;
        // With Stripe Tax the VAT is only known once the customer writes their address.
        if (tax.mode === "manual" && cs.total_details?.amount_tax !== Math.round(net * 0.21)) return `${s.name}: IVA incorrecto`;
        return null;
      } catch (e) {
        return `${s.name}: ${e instanceof StripeApiError ? `Stripe la rechaza (${e.status})` : "Stripe no responde"}`;
      }
    }),
  );
  const bad = results.filter((r): r is string => r !== null);
  const detail = bad.length === 0 ? `Las ${specs.length} páginas de pago se abren con su importe e IVA correctos.` : `Páginas de pago con fallo: ${bad.join("; ")}.`;
  await setSetting(env.DB, key, JSON.stringify({ at: nowIso(), ok: bad.length === 0, detail, print }));
  if (bad.length) log("error", "stripe.checkout_probe_failed", { mode, failed: bad.length });
  return { ok: bad.length === 0, detail };
}

// ── Webhook endpoint managed by the platform ──────────────────────────────────────────────────────
// The signing secret is returned by Stripe only once, at creation. We store it AES-256-GCM encrypted with
// DATA_ENC_KEY (a Cloudflare secret), bound to the mode via AAD. It is never returned by any endpoint or logged.
/** Stripe limits coupon names to 40 characters (longer names are rejected with invalid_request_error). */
export const RETENTION_COUPON_NAME = "Permanencia: 30 % durante 2 meses";

export const WEBHOOK_EVENTS = [
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
  "customer.subscription.trial_will_end",
  "invoice.paid",
  "invoice.payment_failed",
];

interface StoredEndpoint {
  id: string;
  url: string;
}

const endpointKey = (mode: StripeMode) => `stripe_webhook_endpoint_${mode}`;
const secretKey = (mode: StripeMode) => `stripe_webhook_secret_${mode}`;

/** Signing secrets accepted for this deployment: the owner-provided one (if any) and the platform-managed one. */
export async function webhookSecrets(env: Env): Promise<string[]> {
  const out: string[] = [];
  if (env.STRIPE_WEBHOOK_SECRET) out.push(env.STRIPE_WEBHOOK_SECRET);
  const mode = stripeMode(env);
  if (mode && env.DATA_ENC_KEY) {
    const sealed = await getSetting(env.DB, secretKey(mode));
    if (sealed) {
      try {
        out.push(await decryptJson<string>(env.DATA_ENC_KEY, sealed, `stripe_webhook:${mode}`));
      } catch {
        log("error", "stripe.webhook_secret_unreadable", { mode });
      }
    }
  }
  return out;
}

/** Ready to take payments: a key, a way to verify webhooks and (live) an account Stripe allows to charge. */
export async function stripeReady(env: Env): Promise<boolean> {
  const mode = stripeMode(env);
  if (!mode || !(await webhookSecrets(env)).length) return false;
  if (mode === "test") return true;
  return (await accountStatus(env))?.chargesEnabled === true;
}

/** Webhooks are processed when payments are open, or in test mode (events only come from the owner's sandbox). */
export async function webhooksAcceptedAsync(env: Env): Promise<boolean> {
  return (billingFlag(env) || stripeMode(env) === "test") && (await webhookSecrets(env)).length > 0;
}

export interface WebhookSyncResult {
  endpointId: string | null;
  action: "created" | "updated" | "owner_managed" | "conflict";
  url: string;
  events: string[];
}

export async function ensureWebhookEndpoint(env: Env, deps: Deps, appOrigin: string): Promise<WebhookSyncResult> {
  const mode = stripeMode(env);
  if (!mode) throw new StripeApiError(503, "not_configured");
  const url = `${appOrigin}/api/v1/webhooks/stripe`;
  const events: Params = {};
  WEBHOOK_EVENTS.forEach((e, i) => (events[`enabled_events[${i}]`] = e));
  const storedRaw = await getSetting(env.DB, endpointKey(mode));
  const stored = storedRaw ? (JSON.parse(storedRaw) as StoredEndpoint) : null;
  if (stored && (await getSetting(env.DB, secretKey(mode)))) {
    try {
      await stripeApi(env, deps, "POST", `/webhook_endpoints/${stored.id}`, { url, disabled: false, ...events });
      return { endpointId: stored.id, action: "updated", url, events: WEBHOOK_EVENTS };
    } catch (e) {
      if (!(e instanceof StripeApiError) || e.status !== 404) throw e;
      // Deleted in the dashboard: fall through and create a new one.
    }
  }
  // The owner registered the endpoint and stored its secret with wrangler: leave their configuration alone.
  if (env.STRIPE_WEBHOOK_SECRET && !stored) return { endpointId: null, action: "owner_managed", url, events: WEBHOOK_EVENTS };
  // An endpoint for our URL that we did not create: its secret is unknown to us. Never delete user configuration.
  const list = await stripeApi<{ data: Array<{ id: string; url: string }> }>(env, deps, "GET", "/webhook_endpoints", { limit: 100 });
  const foreign = list.data.find((w) => w.url === url && w.id !== stored?.id);
  if (foreign) {
    return env.STRIPE_WEBHOOK_SECRET
      ? { endpointId: foreign.id, action: "owner_managed", url, events: WEBHOOK_EVENTS }
      : { endpointId: foreign.id, action: "conflict", url, events: WEBHOOK_EVENTS };
  }
  if (!env.DATA_ENC_KEY) throw new StripeApiError(503, "missing_encryption_key");
  const created = await stripeApi<{ id: string; secret?: string }>(
    env,
    deps,
    "POST",
    "/webhook_endpoints",
    { url, description: "DNI Growth (gestionado por la plataforma)", api_version: STRIPE_API_VERSION, "metadata[managed_by]": "dni-growth", ...events },
    `webhook:${mode}:${url}`,
  );
  if (!created.secret) throw new StripeApiError(502, "missing_secret");
  await env.DB.batch([
    env.DB.prepare("INSERT INTO platform_settings (k, v, updated_at) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at").bind(
      secretKey(mode),
      await encryptJson(env.DATA_ENC_KEY, created.secret, `stripe_webhook:${mode}`),
      nowIso(),
    ),
    env.DB.prepare("INSERT INTO platform_settings (k, v, updated_at) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at").bind(
      endpointKey(mode),
      JSON.stringify({ id: created.id, url }),
      nowIso(),
    ),
  ]);
  return { endpointId: created.id, action: "created", url, events: WEBHOOK_EVENTS };
}
