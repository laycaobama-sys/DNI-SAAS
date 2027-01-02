/**
 * «Por dentro, plan a plan»: the real product videos of each plan inside a 3D laptop (home and /precios).
 * The HTML is generated at build time, so the chapters and their text are in the page for people, search
 * engines and assistants that never play the video. Times, sizes and versions come from demo.json, which
 * is written together with the recordings.
 */
import { PLAN_OFFERS } from "../../../../packages/core/src/pricing";
import demo from "./demo.json";

export type DemoPlan = keyof typeof demo.plans;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** What each chapter shows. The label must match the recording (test in demo-section.test.ts). */
export const DEMO_TEXT: Record<DemoPlan, { lead: string; steps: [label: string, text: string][] }> = {
  free: {
    lead: "Para probarlo con tu propia web, sin tarjeta.",
    steps: [
      ["Auditoría de tu web", "Escribes la dirección y ves el avance en directo."],
      ["Problemas con su prueba", "Cada problema enseña la página exacta y qué hacer."],
      ["Plan de 30 días", "Las tareas, ordenadas por lo que más pesa."],
      ["Asesor con IA", "Pregunta qué arreglar primero y responde con tu auditoría."],
      ["CRM básico", "Tus contactos, con su origen y su etapa de venta."],
    ],
  },
  starter: {
    lead: "Todo lo de Gratis y, además, crear y publicar.",
    steps: [
      ["Evolución técnica", "Compara auditorías: qué se ha resuelto y qué es nuevo."],
      ["Palabras clave", "Tu lista, con la intención y el estado de cada una."],
      ["Artículos con IA", "Un borrador completo que siempre revisas tú."],
      ["Landing pages", "Páginas de captación por bloques, con sus resultados."],
      ["Vídeos cortos", "Reels por escenas, hechos en tu navegador."],
    ],
  },
  growth: {
    lead: "Todo lo de Starter y, además, automatizar y medir ventas.",
    steps: [
      ["Imágenes con IA", "Describe la imagen y úsala en redes, anuncios o tu web."],
      ["Reglas automáticas", "Entra un contacto y se crea la tarea y el aviso al equipo."],
      ["Qué canal trae ventas", "Contactos, cierres y valor por canal, según tu CRM."],
      ["Tareas del equipo", "Quién tiene que llamar a quién, y para cuándo."],
    ],
  },
  pro: {
    lead: "Todo lo de Growth y, además, publicidad con control de gasto.",
    steps: [
      ["Límites de gasto", "Ninguna campaña puede pasar del tope que tú fijas."],
      ["Campaña con sus anuncios", "Presupuesto, público y enlace con seguimiento."],
      ["Revisión y aprobación", "Se revisa y se aprueba antes de descargar el paquete."],
      ["Permisos del equipo", "Cada persona ve y hace solo lo que le toca."],
      ["Historial de cambios", "Quién hizo qué y cuándo, sin poder borrarlo."],
    ],
  },
  agency: {
    lead: "Todo lo de Pro y, además, varios clientes con tu marca.",
    steps: [
      ["Un espacio por cliente", "Cada cliente, con sus datos separados del resto."],
      ["Tu marca, no la nuestra", "Tu nombre y tu color en el panel, al momento."],
      ["El panel de cada cliente", "Salud técnica, contactos y ventas de un vistazo."],
      ["Informes con tu nombre", "Auditoría, Google y ventas, firmado por tu agencia."],
    ],
  },
};

const eur = (n: number) => `${new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 }).format(n)} €`;
const codes = Object.keys(DEMO_TEXT) as DemoPlan[];
const offer = (code: DemoPlan) => PLAN_OFFERS.find((o) => o.code === code)!;
const media = (code: DemoPlan, ext: "mp4" | "webp") => `/demo/${code}.${ext}?v=${demo.plans[code].v}`;

export function demoSectionHtml(): string {
  const tabs = codes
    .map((c, i) => {
      const o = offer(c);
      return `<button type="button" role="tab" id="inside-tab-${c}" aria-controls="inside-panel" aria-selected="${i === 0}"${i ? ' tabindex="-1"' : ""} data-plan="${c}" data-mp4="${media(c, "mp4")}" data-poster="${media(c, "webp")}"><b>${esc(o.name)}</b><span>${o.monthly ? `${eur(o.monthly)}/mes` : "0 €"}</span></button>`;
    })
    .join("");
  const lists = codes
    .map((c, i) => {
      const t = DEMO_TEXT[c];
      const at = demo.plans[c].chapters;
      const o = offer(c);
      return (
        `<div class="inside-plan${i ? "" : " is-on"}" data-plan-steps="${c}"><p class="inside-lead"><strong>${esc(o.name)}.</strong> ${esc(t.lead)}</p><ol class="inside-steps">` +
        t.steps.map(([label, text], k) => `<li><button type="button" data-t="${at[k]?.t ?? 0}"><b>${esc(label)}</b><span>${esc(text)}</span><i aria-hidden="true"></i></button></li>`).join("") +
        `</ol><a class="btn${o.highlight ? " btn-accent" : ""}" href="/app/register${o.monthly ? `?plan=${c}` : ""}">${o.monthly ? `Empezar con ${esc(o.name)}` : "Crear cuenta gratis"}</a></div>`
      );
    })
    .join("");
  return `<section id="por-dentro" class="inside" aria-labelledby="inside-title" data-inside>
        <div class="section-head reveal">
          <p class="kicker">Por dentro, plan a plan</p>
          <h2 id="inside-title" class="h2">Mira lo que vas a usar antes de pagarlo.</h2>
        </div>
        <div class="inside-tabs" role="tablist" aria-label="Elige un plan para ver su vídeo">${tabs}</div>
        <div class="inside-stage" id="inside-panel" role="tabpanel" aria-labelledby="inside-tab-free" data-stage>
          <div class="laptop" data-laptop>
            <div class="lid">
              <div class="screen">
                <video data-demo-video muted loop playsinline preload="none" width="1440" height="900" poster="${media("free", "webp")}" aria-label="Vídeo de la aplicación con el plan Gratis"><source src="${media("free", "mp4")}" type="video/mp4" /></video>
                <span class="screen-glare" aria-hidden="true"></span>
              </div>
            </div>
            <div class="deck" aria-hidden="true"><span class="keys"></span><span class="pad"></span></div>
            <p class="now" data-now aria-hidden="true"></p>
          </div>
          <div class="inside-controls">
            <button type="button" class="btn" data-demo-toggle hidden>Pausar</button>
            <button type="button" class="btn" data-demo-full hidden>Ver en grande</button>
          </div>
        </div>
        <div class="inside-plans">${lists}</div>
        <p class="inside-note">Grabado en la propia aplicación, con una cuenta de demostración. La web auditada es un sitio público de prácticas y los contactos y clientes son de ejemplo. Las esperas están aceleradas.</p>
      </section>`;
}

/** VideoObject per plan, so a search engine can understand and show the videos. */
export function demoVideosLd(siteUrl: string) {
  return codes.map((c) => ({
    "@type": "VideoObject",
    "@id": `${siteUrl}/#video-${c}`,
    name: `DNI Growth por dentro: plan ${offer(c).name}`,
    description: `${DEMO_TEXT[c].lead} ${DEMO_TEXT[c].steps.map(([l, t]) => `${l}: ${t}`).join(" ")}`,
    inLanguage: "es-ES",
    thumbnailUrl: `${siteUrl}/demo/${c}.webp`,
    contentUrl: `${siteUrl}/demo/${c}.mp4`,
    // Google pide fecha y hora con zona horaria; la grabación solo guarda el día.
    uploadDate: `${demo.recordedAt}T12:00:00+01:00`,
    duration: `PT${Math.round(demo.plans[c].duration)}S`,
    hasPart: DEMO_TEXT[c].steps.map(([name], k) => ({ "@type": "Clip", name, startOffset: Math.round(demo.plans[c].chapters[k]?.t ?? 0), endOffset: Math.round(demo.plans[c].chapters[k + 1]?.t ?? demo.plans[c].duration), url: `${siteUrl}/?plan=${c}&t=${Math.round(demo.plans[c].chapters[k]?.t ?? 0)}#por-dentro` })),
  }));
}

export function fillDemo(html: string, siteUrl: string): string {
  return html.replace("<!--DEMO:PLANS-->", () => demoSectionHtml()).replace('"__DEMO_VIDEOS__"', () => demoVideosLd(siteUrl).map((v) => JSON.stringify(v).replace(/</g, "\\u003c")).join(",\n          "));
}
