/**
 * Precio de campaña de temporada. Lo usan la API (al cobrar) y la web (al enseñarlo), así nunca se contradicen.
 * Tope: un 50 % del precio, para que el margen siga siendo amplio. El descuento solo vale para el primer pago.
 */
export const CAMPAIGN_MAX_PCT = 50;
export const effectivePct = (percent: number, price: number) => (price > 0 && percent > 0 ? Math.min(Math.trunc(percent), CAMPAIGN_MAX_PCT) : 0);
export const withPct = (eur: number, pct: number) => Math.round(eur * (100 - pct)) / 100;
export interface CampaignOffer { base: number; pct: number; price: number; lowest30: number }
/** Precio con campaña y el más bajo de los 30 días anteriores (otras campañas de ese tiempo), que se enseña como precio de antes. */
export function campaignOffer(percent: number, before: number[], base: number): CampaignOffer {
  const pct = effectivePct(percent, base);
  return { base, pct, price: withPct(base, pct), lowest30: Math.min(base, ...before.map((b) => withPct(base, effectivePct(b, base)))) };
}
