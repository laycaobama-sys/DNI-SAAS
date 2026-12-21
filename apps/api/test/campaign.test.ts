/** Campañas de temporada: tope del 50 %, solo primer pago y precio de antes = el más bajo de 30 días. */
import { describe, expect, it } from "vitest";
import { CAMPAIGN_MAX_PCT, campaignOffer, effectivePct } from "../../../packages/core/src/campaign";
import { PLAN_OFFERS } from "../../../packages/core/src/pricing";

describe("Campañas de temporada", () => {
  it("nunca pasa del tope, pida la campaña lo que pida", () => {
    for (const p of PLAN_OFFERS.filter((x) => x.monthly > 0)) for (const pct of [5, 30, 50, 60, 99]) {
      const o = campaignOffer(pct, [], p.monthly);
      expect(o.pct).toBeLessThanOrEqual(CAMPAIGN_MAX_PCT);
      expect(o.price).toBeGreaterThanOrEqual(p.monthly / 2);
    }
  });
  it("un 20 % sobre Growth (129 €) queda en 103,20 €", () => {
    expect(campaignOffer(20, [], 129)).toEqual({ base: 129, pct: 20, price: 103.2, lowest30: 129 });
  });
  it("si hubo otra campaña en los 30 días anteriores, el precio de antes es el de esa", () => {
    expect(campaignOffer(20, [30], 129).lowest30).toBe(90.3);
  });
  it("sin precio o sin descuento no hay rebaja", () => {
    expect(effectivePct(0, 129)).toBe(0);
    expect(effectivePct(20, 0)).toBe(0);
  });
});
