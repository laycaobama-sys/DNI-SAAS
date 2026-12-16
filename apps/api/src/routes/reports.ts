import { can } from "@dni/core";
import { Hono } from "hono";
import type { AppEnv, Env } from "../env";
import { auditStmt } from "../lib/audit";
import { ApiError, assertUuid } from "../lib/http";
import { rateLimit } from "../lib/ratelimit";
import { nowIso, toCsv } from "../lib/util";
import { requireScope } from "../middleware";
import { effectiveBranding } from "./agency";
import { GA4_CAVEATS } from "./analytics";
import { geoRecommendations, geoVisibility } from "./geo";
import { GSC_CAVEATS } from "./searchConsole";

/**
 * F3 — Exportable performance report (JSON / CSV; PDF is printed from the app's report view).
 * Every section states its source, period, observation time, measurement type and caveats.
 * Nothing is estimated or invented: a section without data says so ("not_connected" / "no_data").
 */
export const reports = new Hono<AppEnv>();

const r2 = (x: number) => Math.round(x * 100) / 100;
const r4 = (x: number) => Math.round(x * 10000) / 10000;

async function gscSection(env: Env, orgId: string) {
  const db = env.DB;
  const prop = await db.prepare("SELECT id, site_url, last_sync_at FROM gsc_properties WHERE organization_id = ? AND selected = 1").bind(orgId).first<{ id: string; site_url: string; last_sync_at: string | null }>();
  if (!prop) return { status: "not_connected" as const, source: "Google Search Console API · searchanalytics.query", note: "Search Console no está conectado o no hay propiedad elegida." };
  const { results: days } = await db
    .prepare("SELECT date, clicks, impressions, position, observed_at FROM gsc_daily_metrics WHERE organization_id = ? AND property_id = ? ORDER BY date DESC LIMIT 28")
    .bind(orgId, prop.id)
    .all<{ date: string; clicks: number; impressions: number; position: number; observed_at: string }>();
  if (!days.length) return { status: "no_data" as const, property: prop.site_url, source: "Google Search Console API · searchanalytics.query", note: "Aún no hay datos sincronizados." };
  const clicks = days.reduce((a, d) => a + d.clicks, 0);
  const impressions = days.reduce((a, d) => a + d.impressions, 0);
  const posWeighted = impressions ? days.reduce((a, d) => a + d.position * d.impressions, 0) / impressions : null;
  const top = async (dimension: "query" | "page") =>
    (
      await db
        .prepare("SELECT key, clicks, impressions, ctr, position FROM gsc_top_rows WHERE organization_id = ? AND property_id = ? AND dimension = ? ORDER BY clicks DESC, impressions DESC LIMIT 10")
        .bind(orgId, prop.id, dimension)
        .all<{ key: string; clicks: number; impressions: number; ctr: number; position: number }>()
    ).results.map((x) => ({ ...x, ctr: r4(x.ctr), position: r2(x.position) }));
  const sorted = days.map((d) => d.date).sort();
  return {
    status: "ok" as const,
    property: prop.site_url,
    period: { from: sorted[0]!, to: sorted[sorted.length - 1]!, days: days.length },
    totals: { clicks, impressions, ctr: impressions ? r4(clicks / impressions) : null, averagePosition: posWeighted === null ? null : r2(posWeighted) },
    measurement: { clicks: "observed", impressions: "observed", ctr: "derived", averagePosition: "derived (media ponderada por impresiones de los valores diarios)" },
    topQueries: await top("query"),
    topPages: await top("page"),
    source: "Google Search Console API · searchanalytics.query (dataState=final)",
    observedAt: days.reduce((a, d) => (d.observed_at > a ? d.observed_at : a), days[0]!.observed_at),
    caveats: GSC_CAVEATS,
  };
}

async function ga4Section(env: Env, orgId: string) {
  const db = env.DB;
  const prop = await db
    .prepare("SELECT id, property, display_name, time_zone, last_thresholded, last_sampled FROM ga4_properties WHERE organization_id = ? AND selected = 1")
    .bind(orgId)
    .first<{ id: string; property: string; display_name: string; time_zone: string | null; last_thresholded: number; last_sampled: number }>();
  if (!prop) return { status: "not_connected" as const, source: "Google Analytics Data API · properties.runReport", note: "Analytics no está conectado o no hay propiedad elegida." };
  const { results: totals } = await db
    .prepare("SELECT period, period_start, period_end, sessions, total_users, screen_page_views, engaged_sessions, key_events, observed_at FROM ga4_period_totals WHERE organization_id = ? AND property_id = ?")
    .bind(orgId, prop.id)
    .all<{ period: string; period_start: string; period_end: string; sessions: number; total_users: number; screen_page_views: number; engaged_sessions: number; key_events: number; observed_at: string }>();
  const cur = totals.find((x) => x.period === "current");
  if (!cur) return { status: "no_data" as const, property: prop.display_name, source: "Google Analytics Data API · properties.runReport", note: "Aún no hay datos sincronizados." };
  const prev = totals.find((x) => x.period === "previous") ?? null;
  const shape = (x: typeof cur) => ({
    period: { from: x.period_start, to: x.period_end },
    sessions: x.sessions,
    totalUsers: x.total_users,
    screenPageViews: x.screen_page_views,
    engagedSessions: x.engaged_sessions,
    engagementRate: x.sessions ? r4(x.engaged_sessions / x.sessions) : null,
    keyEvents: x.key_events,
  });
  const top = async (dimension: "channel" | "landing_page") =>
    (
      await db
        .prepare("SELECT key, sessions, total_users, engaged_sessions, key_events FROM ga4_top_rows WHERE organization_id = ? AND property_id = ? AND dimension = ? ORDER BY sessions DESC, key LIMIT 10")
        .bind(orgId, prop.id, dimension)
        .all<{ key: string; sessions: number; total_users: number; engaged_sessions: number; key_events: number }>()
    ).results;
  const caveats = [...GA4_CAVEATS];
  if (prop.last_thresholded) caveats.unshift("GA4 aplicó umbrales de privacidad en la última sincronización: algunas filas con pocos usuarios se han ocultado.");
  if (prop.last_sampled) caveats.unshift("GA4 muestreó parte de los datos en la última sincronización: las cifras son aproximadas.");
  return {
    status: "ok" as const,
    property: prop.display_name,
    timeZone: prop.time_zone,
    current: shape(cur),
    previous: prev ? shape(prev) : null,
    measurement: { sessions: "observed", totalUsers: "observed", screenPageViews: "observed", engagedSessions: "observed", keyEvents: "observed", engagementRate: "derived" },
    topChannels: await top("channel"),
    topLandingPages: await top("landing_page"),
    source: "Google Analytics Data API · properties.runReport",
    observedAt: cur.observed_at,
    caveats,
  };
}

/** Latest completed crawl of the brand's site, compared with the one before. */
async function auditSection(env: Env, orgId: string, brandId: string | null) {
  const source = "Rastreo propio de páginas públicas (robots.txt respetado) y reglas técnicas";
  const { results: crawls } = await env.DB.prepare(
    `SELECT w.id, w.health_score, w.health_method, w.pages_count, w.pages_limit, w.opportunities_json, w.completed_at, s.url
     FROM web_crawls w JOIN sites s ON s.id = w.site_id AND s.organization_id = w.organization_id
     WHERE w.organization_id = ? AND s.brand_id = ? AND w.status = 'completed' ORDER BY w.started_at DESC LIMIT 2`,
  )
    .bind(orgId, brandId ?? "")
    .all<{ id: string; health_score: number | null; health_method: string | null; pages_count: number; pages_limit: number; opportunities_json: string; completed_at: string | null; url: string }>();
  const last = crawls[0];
  if (!last) return { status: "no_data" as const, source, note: "Aún no hay ninguna auditoría terminada de esta marca." };
  const prev = crawls[1] ?? null;
  const { results: sev } = await env.DB.prepare("SELECT severity, COUNT(*) AS n FROM seo_issues WHERE organization_id = ? AND crawl_id = ? AND status = 'open' GROUP BY severity").bind(orgId, last.id).all<{ severity: string; n: number }>();
  const n = (...keys: string[]) => sev.filter((x) => keys.includes(x.severity)).reduce((a, x) => a + x.n, 0);
  let top: { title: string; severity: string; affectedCount: number }[] = [];
  try {
    top = (JSON.parse(last.opportunities_json) as { title?: unknown; severity?: unknown; affectedCount?: unknown }[]).slice(0, 5).map((o) => ({ title: String(o.title ?? ""), severity: String(o.severity ?? ""), affectedCount: Number(o.affectedCount ?? 0) }));
  } catch {
    /* an unreadable list is shown as empty */
  }
  return {
    status: "ok" as const,
    url: last.url,
    health: last.health_score,
    previous: prev ? { health: prev.health_score, observedAt: prev.completed_at } : null,
    pages: last.pages_count,
    openIssues: { total: n("critical", "high", "medium", "low", "info"), serious: n("critical", "high"), medium: n("medium"), minor: n("low", "info") },
    measurement: { health: "derived", pages: "observed", openIssues: "observed" },
    topImprovements: top,
    source,
    observedAt: last.completed_at,
    caveats: [`Se revisaron ${last.pages_count} páginas (límite de esta auditoría: ${last.pages_limit}).`, "La salud técnica es un indicador interno calculado con reglas; no es una nota de Google."],
  };
}

/** CRM totals of the last 30 days. Aggregates only: the report never carries names, emails or phones. */
async function crmSection(env: Env, orgId: string, allowed: boolean) {
  const source = "CRM: formularios y contactos guardados por el equipo";
  if (!allowed) return { status: "no_access" as const, source, note: "Tu rol no incluye ver el CRM." };
  const to = nowIso();
  const from = new Date(Date.now() - 30 * 86400_000).toISOString();
  const { results: rows } = await env.DB.prepare(
    `SELECT COALESCE(NULLIF(utm_source, ''), 'directo / sin UTM') AS channel, COUNT(*) AS contacts, SUM(CASE WHEN stage = 'won' THEN 1 ELSE 0 END) AS won,
            SUM(CASE WHEN stage = 'won' THEN COALESCE(value_cents, 0) ELSE 0 END) AS won_cents, SUM(CASE WHEN stage NOT IN ('won','lost') THEN COALESCE(value_cents, 0) ELSE 0 END) AS open_cents
     FROM leads WHERE organization_id = ? AND is_test = 0 AND created_at >= ? GROUP BY channel ORDER BY contacts DESC, channel`,
  )
    .bind(orgId, from)
    .all<{ channel: string; contacts: number; won: number; won_cents: number; open_cents: number }>();
  if (!rows.length) return { status: "no_data" as const, source, note: "No ha entrado ningún contacto en los últimos 30 días." };
  const sum = (k: "contacts" | "won" | "won_cents" | "open_cents") => rows.reduce((a, r) => a + r[k], 0);
  return {
    status: "ok" as const,
    period: { from, to },
    totals: { contacts: sum("contacts"), won: sum("won"), wonValueEur: sum("won_cents") / 100, openValueEur: sum("open_cents") / 100 },
    channels: rows.slice(0, 10).map((r) => ({ channel: r.channel, contacts: r.contacts, won: r.won, wonValueEur: r.won_cents / 100 })),
    measurement: { contacts: "observed", won: "observed", wonValueEur: "derived", openValueEur: "derived" },
    source,
    observedAt: to,
    caveats: ["El valor lo introduce el equipo en el CRM: no es un cobro verificado.", "Los contactos de prueba no se cuentan."],
  };
}

export async function buildPerformanceReport(env: Env, orgId: string, brandId: string | null, opts: { crm?: boolean } = {}) {
  const db = env.DB;
  const org = await db.prepare("SELECT name FROM organizations WHERE id = ?").bind(orgId).first<{ name: string }>();
  const brand = brandId
    ? await db.prepare("SELECT id, name, domain FROM brands WHERE organization_id = ? AND id = ?").bind(orgId, brandId).first<{ id: string; name: string; domain: string | null }>()
    : await db.prepare("SELECT id, name, domain FROM brands WHERE organization_id = ? ORDER BY created_at DESC LIMIT 1").bind(orgId).first<{ id: string; name: string; domain: string | null }>();
  if (brandId && !brand) throw new ApiError(404, "not_found", "Marca no encontrada.");
  const [gsc, ga4, audit, crm, look] = await Promise.all([gscSection(env, orgId), ga4Section(env, orgId), auditSection(env, orgId, brand?.id ?? null), crmSection(env, orgId, opts.crm ?? false), effectiveBranding(db, orgId)]);
  const issuer = { name: look.displayName ?? "DNI Growth", logoUrl: look.logoUrl, footer: look.reportFooter, supportEmail: look.supportEmail };
  let geo: unknown = { status: "no_brand", note: "La organización aún no tiene marca." };
  if (brand) {
    const vis = await geoVisibility(env, orgId, brand);
    const recs = await geoRecommendations(env, orgId, brand);
    geo = vis.summary.sampledPrompts
      ? {
          status: "ok",
          visibility: vis.summary,
          prompts: vis.rows.map((r) => ({ question: r.question, intent: r.intent, category: r.category, model: r.model, grounded: r.grounded === 1, mentioned: r.brand_mentioned === 1, sampledAt: r.sampled_at })),
          recommendations: recs.items.map((x) => ({ priority: x.priority, title: x.title, action: x.action, target: x.target.url ?? x.target.title, targetType: x.target.type })),
          recommendationsMethod: recs.method,
        }
      : { status: "no_data", visibility: vis.summary, note: "Aún no hay respuestas muestreadas en los últimos 30 días." };
  }
  return {
    report: "Informe de rendimiento",
    organization: org?.name ?? null,
    brand: brand ? { id: brand.id, name: brand.name, domain: brand.domain } : null,
    generatedAt: nowIso(),
    generatedBy: issuer.name,
    issuer,
    sections: { audit, searchConsole: gsc, analytics: ga4, geo, crm },
    disclaimers: [
      "Cada cifra indica su fuente, periodo, fecha de observación y tipo de medida: observada (dato del proveedor), derivada (cálculo sobre datos observados) o muestra (respuestas de IA puntuales).",
      "Las secciones usan periodos distintos según su fuente: no sumes ni compares directamente cifras de secciones diferentes.",
      "Ningún buscador ni motor de IA garantiza posiciones, tráfico ni menciones: este informe describe lo observado, no predice resultados.",
      "No incluye datos estimados ni de demostración. Si una sección no está conectada o no tiene datos, se indica así.",
    ],
  };
}

type Report = Awaited<ReturnType<typeof buildPerformanceReport>>;

/** Long-format CSV: one metric per row, each with its own source, period, measurement and observation time. */
export function reportToCsv(rep: Report): string {
  const rows: unknown[][] = [];
  const add = (section: string, metric: string, value: unknown, from: string | null, to: string | null, source: string, measurement: string, observedAt: string | null, note = "") =>
    rows.push([section, metric, value, from, to, source, measurement, observedAt, note]);
  const au = rep.sections.audit as any;
  if (au.status === "ok") {
    add("Auditoría técnica", "Salud técnica (sobre 100)", au.health, au.observedAt, au.observedAt, au.source, au.measurement.health, au.observedAt, au.previous ? `anterior=${au.previous.health}` : "");
    add("Auditoría técnica", "Páginas revisadas", au.pages, au.observedAt, au.observedAt, au.source, au.measurement.pages, au.observedAt, au.url);
    for (const [k, label] of [["total", "Problemas abiertos"], ["serious", "Graves"], ["medium", "Medios"], ["minor", "Leves"]] as const) add("Auditoría técnica", label, au.openIssues[k], au.observedAt, au.observedAt, au.source, "observed", au.observedAt);
    for (const x of au.topImprovements) add("Auditoría técnica · mejoras", x.title, x.affectedCount, au.observedAt, au.observedAt, au.source, "observed", au.observedAt, `gravedad=${x.severity}; valor=páginas afectadas`);
  } else add("Auditoría técnica", "estado", au.status, null, null, au.source, "none", null, au.note);
  const g = rep.sections.searchConsole as any;
  if (g.status === "ok") {
    for (const [k, label] of [["clicks", "Clics"], ["impressions", "Impresiones"], ["ctr", "CTR"], ["averagePosition", "Posición media"]] as const)
      add("Search Console", label, g.totals[k], g.period.from, g.period.to, g.source, g.measurement[k], g.observedAt, g.property);
    for (const q of g.topQueries) add("Search Console · consultas", q.key, q.clicks, g.period.from, g.period.to, g.source, "observed", g.observedAt, `impresiones=${q.impressions}; ctr=${q.ctr}; posicion=${q.position}`);
    for (const q of g.topPages) add("Search Console · páginas", q.key, q.clicks, g.period.from, g.period.to, g.source, "observed", g.observedAt, `impresiones=${q.impressions}; ctr=${q.ctr}; posicion=${q.position}`);
  } else add("Search Console", "estado", g.status, null, null, g.source, "none", null, g.note);
  const a = rep.sections.analytics as any;
  if (a.status === "ok") {
    for (const [k, label] of [["sessions", "Sesiones"], ["totalUsers", "Usuarios"], ["screenPageViews", "Vistas"], ["engagedSessions", "Sesiones con interacción"], ["engagementRate", "Tasa de interacción"], ["keyEvents", "Eventos clave"]] as const) {
      add("Analytics", label, a.current[k], a.current.period.from, a.current.period.to, a.source, a.measurement[k], a.observedAt, a.property);
      if (a.previous) add("Analytics · periodo anterior", label, a.previous[k], a.previous.period.from, a.previous.period.to, a.source, a.measurement[k], a.observedAt, a.property);
    }
    for (const x of a.topChannels) add("Analytics · canales", x.key, x.sessions, a.current.period.from, a.current.period.to, a.source, "observed", a.observedAt, `usuarios=${x.total_users}; eventos_clave=${x.key_events}`);
    for (const x of a.topLandingPages) add("Analytics · páginas de entrada", x.key, x.sessions, a.current.period.from, a.current.period.to, a.source, "observed", a.observedAt, `usuarios=${x.total_users}; eventos_clave=${x.key_events}`);
  } else add("Analytics", "estado", a.status, null, null, a.source, "none", null, a.note);
  const geo = rep.sections.geo as any;
  if (geo.status === "ok") {
    const v = geo.visibility;
    const ci = v.mentionRateInterval ? `IC95% ${v.mentionRateInterval.low}–${v.mentionRateInterval.high}` : "";
    add("Visibilidad en IA", "Preguntas muestreadas", v.sampledPrompts, v.period?.from ?? null, v.period?.to ?? null, v.source, "observed_sample", v.observedAt);
    add("Visibilidad en IA", "Menciones de la marca", v.mentioned, v.period?.from ?? null, v.period?.to ?? null, v.source, "observed_sample", v.observedAt);
    add("Visibilidad en IA", "Tasa de mención", v.mentionRate === null ? "" : r4(v.mentionRate), v.period?.from ?? null, v.period?.to ?? null, v.source, "derived", v.observedAt, ci);
    add("Visibilidad en IA", "Tasa de citas (solo respuestas con búsqueda)", v.citationRate === null ? "" : r4(v.citationRate), v.period?.from ?? null, v.period?.to ?? null, v.source, "derived", v.observedAt, `${v.groundedSamples} respuestas con búsqueda`);
    for (const p of geo.prompts) add("Visibilidad en IA · preguntas", p.question, p.mentioned ? "mencionada" : "no mencionada", p.sampledAt, p.sampledAt, v.source, "observed_sample", p.sampledAt, `modelo=${p.model}; busqueda=${p.grounded ? "sí" : "no"}; intencion=${p.intent}`);
    for (const r of geo.recommendations) add("Recomendaciones GEO", r.title, r.priority, null, null, "Reglas propias sobre las muestras", "derived", v.observedAt, `${r.action} Destino: ${r.target ?? "—"}`);
  } else add("Visibilidad en IA", "estado", geo.status, null, null, "Gemini API", "none", null, geo.note ?? "");
  const crm = rep.sections.crm as any;
  if (crm.status === "ok") {
    for (const [k, label] of [["contacts", "Contactos nuevos"], ["won", "Contactos ganados"], ["wonValueEur", "Valor ganado (€)"], ["openValueEur", "Valor en curso (€)"]] as const) add("CRM", label, crm.totals[k], crm.period.from, crm.period.to, crm.source, crm.measurement[k], crm.observedAt);
    for (const x of crm.channels) add("CRM · origen", x.channel, x.contacts, crm.period.from, crm.period.to, crm.source, "observed", crm.observedAt, `ganados=${x.won}; valor_ganado_eur=${x.wonValueEur}`);
  } else add("CRM", "estado", crm.status, null, null, crm.source, "none", null, crm.note);
  for (const d of rep.disclaimers) add("Aviso", "", "", null, null, rep.generatedBy, "none", rep.generatedAt, d);
  if (rep.issuer.footer) add("Aviso", "", "", null, null, rep.generatedBy, "none", rep.generatedAt, rep.issuer.footer);
  return toCsv(["seccion", "metrica", "valor", "desde", "hasta", "fuente", "tipo_de_medida", "observado_en", "nota"], rows);
}

reports.get("/reports/performance", requireScope("audit_results:read"), async (c) => {
  const t = c.get("tenant");
  const db = c.env.DB;
  const brandIdQ = c.req.query("brandId");
  const brandId = brandIdQ ? assertUuid(brandIdQ, "Marca") : null;
  const format = c.req.query("format");
  const rep = await buildPerformanceReport(c.env, t.orgId, brandId, { crm: can(t.role, "crm:read") });
  if (format !== "json" && format !== "csv") return c.json(rep);
  // Downloads are data exports: rate-limited and recorded in the audit log.
  await rateLimit(db, `report-export:${t.orgId}:${t.userId}`, 30, 3600);
  await auditStmt(db, { organizationId: t.orgId, actorUserId: t.userId, action: "report.export", entityType: "report", entityId: rep.brand?.id ?? null, after: { format, report: "performance" }, requestId: c.get("requestId") }).run();
  const fileBase = `informe-${(rep.brand?.domain ?? rep.brand?.name ?? "organizacion").replace(/[^a-z0-9.-]+/gi, "-").toLowerCase()}-${rep.generatedAt.slice(0, 10)}`;
  if (format === "json") {
    c.header("content-disposition", `attachment; filename="${fileBase}.json"`);
    return c.json(rep);
  }
  return c.body(reportToCsv(rep), 200, { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${fileBase}.csv"` });
});
