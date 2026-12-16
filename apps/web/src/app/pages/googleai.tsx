import { useState } from "react";
import { Link } from "react-router";
import { timeAgo } from "../lib/api";
import { useApi } from "../lib/hooks";
import { Badge, Card, MetricCard } from "../ui";
import { DailyChart, fmtDay } from "./dailychart";

interface Period {
  start: string;
  end: string;
  clicks: number;
  impressions: number;
  ctr: number | null;
}
export interface GoogleAi {
  source: string;
  checkedAt: string | null;
  error: string | null;
  totals: Period | null;
  previousTotals: Period | null;
  daily: { date: string; clicks: number; impressions: number; ctr: number }[];
  topPages: { key: string; clicks: number; impressions: number; ctr: number }[];
  caveats: string[];
}

const nf = new Intl.NumberFormat("es-ES");
const pct = (v: number) => (v * 100).toLocaleString("es-ES", { maximumFractionDigits: 1 });

/** Clicks and impressions observed by Google in its AI Overviews and AI Mode (Search Console API, no sampling, no AI). */
export function GoogleAiCard({ data, compactLink }: { data: GoogleAi | null | undefined; compactLink?: string }) {
  const [metric, setMetric] = useState<"clicks" | "impressions">("impressions");
  if (!data) return null;
  const t = data.totals;
  const before = data.previousTotals;
  const actions = compactLink ? (
    <Link className="text-sm font-semibold text-accent-text" to={compactLink}>
      Ver en Search Console →
    </Link>
  ) : (
    <Badge tone="ok">Dato de Google</Badge>
  );
  if (!t) {
    return (
      <Card title="Lo que te llega desde la IA de Google" subtitle="Resúmenes con IA y modo IA" actions={actions}>
        <p className="text-sm text-mute">
          {data.error ? `Google no ha devuelto esta parte en la última sincronización (${data.error}). El resto de datos es correcto; se vuelve a pedir cada día.` : "Aparecerá con la próxima sincronización diaria de Search Console."}
        </p>
      </Card>
    );
  }
  return (
    <Card title="Lo que te llega desde la IA de Google" subtitle={`Resúmenes con IA y modo IA · ${fmtDay(t.start)} – ${fmtDay(t.end)} · observado por Google`} actions={actions}>
      {t.impressions === 0 ? (
        <p className="text-sm text-mute">
          Google no ha registrado ninguna aparición de tu web en sus respuestas con IA en estos 28 días. Es un dato real, no un fallo: se consultó {timeAgo(data.checkedAt!)} y se repite cada día.
          {before && before.impressions > 0 ? ` En los 28 días anteriores hubo ${nf.format(before.impressions)} impresiones.` : ""}
        </p>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            {(
              [
                ["clicks", "Clics desde la IA de Google", t.clicks, ""],
                ["impressions", "Veces que apareces", t.impressions, ""],
                ["ctr", "CTR", t.ctr === null ? null : Math.round(t.ctr * 1000) / 10, "%"],
              ] as const
            ).map(([k, label, value, unit]) => (
              <MetricCard key={k} m={{ metric: `ai_${k}`, label, value, unit, measurement: k === "ctr" ? "derived" : "observed", source: data.source, observedAt: data.checkedAt!, limitations: data.caveats }} />
            ))}
          </div>
          {before ? (
            <p className="text-sm text-mute">
              En los 28 días anteriores: {nf.format(before.clicks)} clics y {nf.format(before.impressions)} impresiones.
            </p>
          ) : null}
          {compactLink ? null : (
            <>
              <div>
                <div role="group" aria-label="Métrica del gráfico de la IA de Google" className="mb-2 inline-flex overflow-hidden rounded-xl border border-line text-xs">
                  {(["impressions", "clicks"] as const).map((k) => (
                    <button key={k} type="button" aria-pressed={metric === k} onClick={() => setMetric(k)} className={`px-2.5 py-1.5 ${metric === k ? "bg-surface-2 font-semibold" : "text-mute"}`}>
                      {k === "clicks" ? "Clics" : "Impresiones"}
                    </button>
                  ))}
                </div>
                <DailyChart rows={data.daily} value={(r) => r[metric]} fmt={(v) => nf.format(v)} label="Apariciones y clics desde la IA de Google por día" tooltip={(h) => `${nf.format(h.clicks)} clics · ${nf.format(h.impressions)} impresiones`} />
              </div>
              {data.topPages.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[420px] text-sm">
                    <thead className="text-left text-xs text-mute">
                      <tr>
                        <th className="py-2 pr-3 font-medium">Página que enseña la IA de Google</th>
                        <th className="py-2 pr-3 text-right font-medium">Clics</th>
                        <th className="py-2 pr-3 text-right font-medium">Impr.</th>
                        <th className="py-2 text-right font-medium">CTR</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.topPages.map((r) => (
                        <tr key={r.key} className="border-t border-line">
                          <td className="max-w-[260px] truncate py-2 pr-3" title={r.key}>
                            {r.key}
                          </td>
                          <td className="py-2 pr-3 text-right tabular-nums">{nf.format(r.clicks)}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">{nf.format(r.impressions)}</td>
                          <td className="py-2 text-right tabular-nums">{pct(r.ctr)} %</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </>
          )}
        </div>
      )}
      <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-mute">
        {data.caveats.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
    </Card>
  );
}

/** Same card inside AI Visibility: the sampled monitor next to the figure Google observes. Hidden until a property is connected. */
export function GoogleAiSummary({ orgId }: { orgId: string }) {
  const { data } = useApi<{ connection: unknown; report: { generativeAi: GoogleAi } | null }>(`/orgs/${orgId}/search-console`);
  if (!data) return null;
  const link = `/o/${orgId}/search-console`;
  if (!data.report) {
    return (
      <Card title="Lo que te llega desde la IA de Google" subtitle="Resúmenes con IA y modo IA">
        <p className="text-sm text-mute">
          Google ya informa de los clics y las apariciones reales en sus respuestas con IA. <Link className="font-semibold text-accent-text" to={link}>Conecta Search Console</Link> y los verás aquí, sin muestreos y sin coste.
        </p>
      </Card>
    );
  }
  return <GoogleAiCard data={data.report.generativeAi} compactLink={link} />;
}
