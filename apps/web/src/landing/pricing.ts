/**
 * /precios: honest payment status (from the API, never assumed) and the "what does it cost you today"
 * calculator, which only uses the visitor's own numbers.
 */
const GROWTH_MONTHLY = 129;
const GROWTH_ARTICLES = 30;

async function paymentStatus() {
  const el = document.querySelector<HTMLElement>("[data-pricing-status]");
  if (!el) return;
  try {
    const r = await fetch("/api/v1/public/pricing-status", { headers: { accept: "application/json" } });
    if (!r.ok) return;
    const s = (await r.json()) as { paymentsOpen: boolean };
    if (s.paymentsOpen) for (const a of document.querySelectorAll<HTMLAnchorElement>("a[data-trial-label]")) a.textContent = a.dataset.trialLabel ?? a.textContent;
    el.textContent = s.paymentsOpen ? "Pagos activos con Stripe: puedes contratar desde tu cuenta." : "Los planes de pago se activan en cuanto Stripe termine de verificar la cuenta. Mientras tanto, el plan Free funciona sin límite de tiempo.";
  } catch {
    /* status line stays hidden */
  }
}

function calculator() {
  const form = document.querySelector<HTMLFormElement>("[data-pricing-calc]");
  const out = document.querySelector<HTMLElement>("[data-pricing-calc-out]");
  if (!form || !out) return;
  const eur = (n: number) => `${new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 }).format(n)} €`;
  const update = () => {
    const cost = Number((form.elements.namedItem("cost") as HTMLInputElement).value);
    const count = Math.min(200, Math.max(1, Math.round(Number((form.elements.namedItem("count") as HTMLInputElement).value) || 1)));
    if (!cost || cost <= 0) return;
    const today = cost * count;
    const covered = Math.min(count, GROWTH_ARTICLES);
    out.textContent =
      `Hoy: ${eur(today)} al mes por ${count} artículos. Growth: ${eur(GROWTH_MONTHLY)} al mes, con hasta ${GROWTH_ARTICLES} borradores` +
      (count > GROWTH_ARTICLES ? ` (cubre ${covered} de tus ${count})` : "") +
      ". Los borradores siempre los revisas tú antes de publicar; esto compara precio, no calidad.";
  };
  form.addEventListener("input", update);
  form.addEventListener("submit", (e) => e.preventDefault());
}

interface Offer { base: number; pct: number; price: number; lowest30: number }
interface Campaign { name: string; headline: string; theme: string; endsAt: number; plans: Record<string, { monthly: Offer; yearly: Offer }> }

/** Campaña de temporada (Black Friday, Navidad…): aviso encima de los planes y precio del primer pago en cada uno. */
async function campaign() {
  const grids = document.querySelectorAll<HTMLElement>(".pp-grid, .plans");
  if (!grids.length) return;
  try {
    const r = await fetch("/api/v1/public/campaign", { headers: { accept: "application/json" } });
    if (!r.ok) return;
    const c = ((await r.json()) as { campaign: Campaign | null }).campaign;
    if (!c) return;
    const eur = (n: number) => new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
    const until = new Date(c.endsAt - 1).toLocaleDateString("es-ES", { day: "numeric", month: "long", timeZone: "Europe/Madrid" });
    for (const g of grids) {
      const b = document.createElement("div");
      b.className = `camp camp--${c.theme.replace(/[^a-z-]/g, "")}`;
      b.setAttribute("role", "note");
      const k = document.createElement("p"); k.className = "camp-k"; k.textContent = c.name;
      const h = document.createElement("p"); h.className = "camp-h"; h.textContent = c.headline;
      const n = document.createElement("p"); n.className = "camp-n"; n.textContent = `Solo en el primer pago. Termina el ${until}. Después, el precio de siempre.`;
      b.append(k, h, n);
      g.before(b);
      for (const card of g.querySelectorAll<HTMLElement>("[data-plan]")) {
        const o = c.plans[card.dataset.plan ?? ""];
        if (!o || !o.monthly.pct) continue;
        const line = document.createElement("p");
        line.className = "camp-line";
        const span = (cls: string, x: Offer) => { const s2 = document.createElement("span"); s2.className = cls; s2.textContent = `${c.name} −${x.pct} %: ${eur(x.price)}/mes el primer pago. Más bajo de los últimos 30 días: ${eur(x.lowest30)}/mes.`; return s2; };
        line.append(span("pm", o.monthly), span("py", o.yearly));
        card.querySelector(".price-note")?.after(line);
      }
    }
  } catch {
    /* sin campaña visible */
  }
}

void paymentStatus();
void campaign();
calculator();
