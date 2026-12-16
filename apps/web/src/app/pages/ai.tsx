import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { Bot, Download, ImagePlus, MessageSquarePlus, Send, Sparkles } from "lucide-react";
import { ApiError, post, timeAgo } from "../lib/api";
import { useApi } from "../lib/hooks";
import { Badge, Button, Card, EmptyState, ErrorState, Notice, PageHeader, Skeleton, cx } from "../ui";

/** Customers get «IA DNI Growth» availability only; platform staff get the full engine status. */
type AiStatus = {
  available?: boolean;
  capacityReached?: boolean;
  images: boolean;
  resetsAt?: string;
  workersAi?: boolean;
  openRouter?: boolean;
  gemini?: boolean;
  groq?: boolean;
  budgetExhausted?: boolean;
};
type Msg = { id: string; role: "user" | "assistant"; content: string; provider?: string | null; model?: string | null; servedModel?: string | null; fallback?: boolean; cached?: boolean; credits?: number; created_at?: string; check?: { ok: boolean; warnings: string[]; citedUrls: string[] } };

function StatusNotice({ s }: { s: AiStatus | null }) {
  if (!s) return null;
  const available = s.available ?? (s.workersAi || s.openRouter || s.gemini || s.groq);
  const capacity = s.capacityReached ?? (s.budgetExhausted && !s.openRouter && !s.gemini && !s.groq);
  if (!available) return <Notice tone="warn" title="IA no disponible">IA DNI Growth no está disponible en este momento. Inténtalo de nuevo en unos minutos.</Notice>;
  if (capacity)
    return (
      <Notice tone="warn" title="Capacidad de hoy alcanzada">
        IA DNI Growth ha alcanzado su capacidad de hoy. Se renueva a las {s.resetsAt ?? "00:00 UTC"} (01:00 en España peninsular en invierno). No se cobra nada.
      </Notice>
    );
  return null;
}

/** Bold, italics and inline code of one line, as React text nodes. */
function inline(text: string) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (/^`[^`]+`$/.test(part)) return <code key={i} className="rounded bg-surface-2 px-1 py-0.5 text-[0.92em]">{part.slice(1, -1)}</code>;
    return part
      .replace(/\*\*/g, "")
      .split(/(\*[^*\s](?:[^*]*[^*\s])?\*)/g)
      .map((t, j) => (/^\*[^*]+\*$/.test(t) ? <em key={j}>{t.slice(1, -1)}</em> : t));
  });
}

const BULLET = /^\s*[-*•]\s+/;
const NUMBERED = /^\s*\d+[.)]\s+/;

/** Headings, lists, bold and code of an AI answer. Only React text nodes: no HTML from the model is ever injected. */
export function Answer({ text }: { text: string }) {
  const out: ReactNode[] = [];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; ) {
    const line = lines[i]!;
    const list = BULLET.test(line) ? BULLET : NUMBERED.test(line) ? NUMBERED : null;
    if (!line.trim() || /^\s*([-*_]\s*){3,}$/.test(line)) {
      i++;
    } else if (list) {
      const items: string[] = [];
      const start = i;
      while (i < lines.length && list.test(lines[i]!)) items.push(lines[i++]!.replace(list, ""));
      const children = items.map((t, j) => <li key={j}>{inline(t)}</li>);
      out.push(
        list === NUMBERED ? (
          <ol key={start} start={Number.parseInt(line.trim(), 10) || 1} className="list-decimal space-y-1 pl-5">{children}</ol>
        ) : (
          <ul key={start} className="list-disc space-y-1 pl-5">{children}</ul>
        ),
      );
    } else if (/^\s*#{1,6}\s+/.test(line)) {
      out.push(<h3 key={i} className="pt-1 font-semibold">{inline(line.replace(/^\s*#{1,6}\s+/, ""))}</h3>);
      i++;
    } else {
      out.push(<p key={i}>{inline(line)}</p>);
      i++;
    }
  }
  return <div className="space-y-2 break-words text-sm leading-relaxed">{out}</div>;
}

export function AdvisorPage() {
  const { orgId = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const convId = params.get("c");
  const status = useApi<AiStatus>(`/orgs/${orgId}/ai/status`);
  const convs = useApi<{ items: Array<{ id: string; title: string; updated_at: string }> }>(`/orgs/${orgId}/advisor/conversations`);
  const brands = useApi<{ items: Array<{ id: string; name: string }> }>(`/orgs/${orgId}/brands`);
  const conv = useApi<{ messages: Msg[] }>(convId ? `/orgs/${orgId}/advisor/conversations/${convId}` : null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [question, setQuestion] = useState("");
  const [brandId, setBrandId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMessages(convId ? (conv.data?.messages ?? []) : []);
  }, [convId, conv.data]);
  // Llaves obligatorias: scrollIntoView puede devolver una Promise y React la trataría como "cleanup".
  useEffect(() => {
    // A new answer is read from its first line, not from its last.
    const answer = messages.at(-1)?.role === "assistant" && !busy ? document.getElementById(`msg-${messages.at(-1)!.id}`) : null;
    (answer ?? endRef.current)?.scrollIntoView({ behavior: "smooth", block: answer ? "start" : "end" });
  }, [messages.length, busy]);

  const [retryQ, setRetryQ] = useState<string | null>(null);
  const ask = async (e?: FormEvent, preset?: string, allowFallback = false) => {
    e?.preventDefault();
    const q = (preset ?? question).trim();
    if (q.length < 2 || busy) return;
    setBusy(true);
    setError(null);
    setRetryQ(null);
    setMessages((m) => [...m, { id: `tmp-${Date.now()}`, role: "user", content: q }]);
    setQuestion("");
    try {
      const r = await post<{ conversationId: string; message: Msg }>(`/orgs/${orgId}/advisor`, { question: q, ...(convId ? { conversationId: convId } : brandId ? { brandId } : {}), ...(allowFallback ? { allowFallback: true } : {}) });
      setMessages((m) => [...m, r.message]);
      if (r.conversationId !== convId) setParams({ c: r.conversationId }, { replace: true });
      void convs.reload();
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, "error", "Error inesperado"));
      if (err instanceof ApiError && err.code === "selected_model_failed") setRetryQ(q);
      setMessages((m) => m.slice(0, -1));
      setQuestion(q);
    } finally {
      setBusy(false);
    }
  };

  const suggestions = ["¿Qué 3 problemas de mi web debo arreglar primero y cómo?", "Escríbeme un título y una meta descripción mejores para mi página de inicio.", "¿Cómo preparo mi web para aparecer en respuestas de ChatGPT y Google AI?"];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="IA · 1 crédito por respuesta"
        title="Asesor de crecimiento"
        subtitle="Pregunta lo que quieras sobre tu web, SEO, GEO o marketing. Responde usando los datos reales de tu última auditoría."
        actions={
          <Button onClick={() => setParams({}, { replace: true })} disabled={!convId}>
            <MessageSquarePlus className="size-4" aria-hidden /> Nueva conversación
          </Button>
        }
      />
      <StatusNotice s={status.data} />
      <div className="grid gap-6 grid-cols-[minmax(0,1fr)] lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="order-2 lg:order-1">
          <Card title="Conversaciones">
            {convs.loading ? (
              <Skeleton className="h-24" />
            ) : !convs.data?.items.length ? (
              <p className="text-sm text-mute">Aún no hay conversaciones.</p>
            ) : (
              <ul className="-mx-2 max-h-80 space-y-1 overflow-y-auto lg:max-h-[60vh]">
                {convs.data.items.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => setParams({ c: c.id }, { replace: true })}
                      className={cx("w-full rounded-xl px-2 py-2 text-left text-sm hover:bg-surface-2", c.id === convId && "bg-surface-2")}
                    >
                      <span className="line-clamp-2">{c.title}</span>
                      <span className="text-xs text-mute">{timeAgo(c.updated_at)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </aside>

        <section className="order-1 flex min-h-[60vh] flex-col rounded-3xl border border-line bg-surface lg:order-2" aria-label="Chat con el asesor">
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6" aria-live="polite">
            {!messages.length && !busy && (
              <div className="mx-auto max-w-lg py-6 text-center">
                <Bot className="mx-auto size-10 text-accent-text" aria-hidden />
                <p className="mt-3 font-medium">¿En qué te ayudo hoy?</p>
                {!convId && !!brands.data?.items.length && (
                  <label className="mt-4 block text-left text-sm">
                    <span className="text-mute">Marca de contexto</span>
                    <select className="mt-1 w-full rounded-xl border border-line bg-surface-2 px-3 py-2" value={brandId} onChange={(e) => setBrandId(e.target.value)}>
                      <option value="">La más reciente</option>
                      {brands.data.items.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <div className="mt-4 grid gap-2">
                  {suggestions.map((s) => (
                    <button key={s} type="button" onClick={() => void ask(undefined, s)} className="rounded-2xl border border-line px-4 py-3 text-left text-sm hover:bg-surface-2">
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m) => (
              <div key={m.id} id={`msg-${m.id}`} className={cx("flex scroll-mt-20", m.role === "user" ? "justify-end" : "justify-start")}>
                <div className={cx("max-w-[92%] rounded-2xl px-4 py-3 sm:max-w-[80%]", m.role === "user" ? "bg-accent text-accent-ink" : "border border-line bg-surface-2")}>
                  {m.role === "assistant" ? <Answer text={m.content} /> : <p className="whitespace-pre-wrap text-sm">{m.content}</p>}
                  {m.role === "assistant" && m.provider && (
                    <p className="mt-2 text-[11px] text-mute">
                      Generado por IA DNI Growth
                      {m.cached && " · respuesta reutilizada (sin gastar cupo)"} · revisa antes de aplicar
                    </p>
                  )}
                  {m.role === "assistant" && m.check && !m.check.ok && (
                    <div className="mt-3 rounded-xl border border-warn/40 bg-warn/5 p-3 text-xs" role="note">
                      <p className="font-semibold">Revisión automática contra tu auditoría</p>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-mute">
                        {m.check.warnings.map((w) => (
                          <li key={w}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {busy && (
              <div className="flex justify-start">
                <div className="rounded-2xl border border-line bg-surface-2 px-4 py-3 text-sm text-mute">Pensando…</div>
              </div>
            )}
            <div ref={endRef} />
          </div>
          <form onSubmit={ask} className="border-t border-line p-3 sm:p-4">
            {error && (
              <div className="mb-3">
                <ErrorState error={error} />
                {retryQ && (
                  <Button className="mt-2" onClick={() => void ask(undefined, retryQ, true)}>
                    Usar respaldo automático (gratuito)
                  </Button>
                )}
                {error.code === "insufficient_credits" && (
                  <Link to={`/o/${orgId}/billing`} className="mt-2 inline-block text-sm text-accent-text hover:underline">
                    Ver créditos
                  </Link>
                )}
              </div>
            )}
            <div className="flex items-end gap-2">
              <label htmlFor="advisor-q" className="sr-only">
                Tu pregunta
              </label>
              <textarea
                id="advisor-q"
                rows={2}
                maxLength={2000}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) void ask(e as unknown as FormEvent);
                }}
                placeholder="Escribe tu pregunta…"
                className="min-h-11 flex-1 resize-none rounded-2xl border border-line bg-surface-2 px-4 py-3 text-base sm:text-sm"
              />
              <Button variant="primary" type="submit" loading={busy} disabled={question.trim().length < 2} aria-label="Enviar pregunta" className="min-h-11">
                <Send className="size-4" aria-hidden />
              </Button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}

type Img = { id: string; prompt: string; provider: string; model: string; credits: number; created_at: string };

export function CreativePage() {
  const { orgId = "" } = useParams();
  const status = useApi<AiStatus>(`/orgs/${orgId}/ai/status`);
  const list = useApi<{ items: Img[] }>(`/orgs/${orgId}/creative/images`);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const fileUrl = (id: string) => `/api/v1/orgs/${orgId}/creative/images/${id}/file`;

  const generate = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await post(`/orgs/${orgId}/creative/images`, { prompt });
      setPrompt("");
      await list.reload();
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, "error", "Error inesperado"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="IA · 5 créditos por imagen" title="Creative Studio" subtitle="Genera imágenes para redes, banners y tu web a partir de una descripción. Cuadradas, 1024 × 1024 px." />
      <StatusNotice s={status.data} />
      {status.data && !status.data.images && <Notice tone="warn">La generación de imágenes no está activada en este entorno.</Notice>}
      <Card>
        <form onSubmit={generate} className="space-y-3">
          <label htmlFor="img-prompt" className="text-sm font-medium">
            Describe la imagen
          </label>
          <textarea
            id="img-prompt"
            rows={3}
            maxLength={1000}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ej.: Barra de pan artesanal sobre una mesa de madera, luz cálida de mañana, estilo fotografía de producto"
            className="w-full resize-y rounded-2xl border border-line bg-surface-2 px-4 py-3 text-base sm:text-sm"
          />
          <p className="text-xs text-mute">No se generan desnudos, violencia, odio, logotipos de terceros ni fotos realistas de personas identificables. Revisa derechos y veracidad antes de publicar.</p>
          <ErrorState error={error} />
          <Button variant="primary" type="submit" loading={busy} disabled={prompt.trim().length < 5}>
            <Sparkles className="size-4" aria-hidden /> Generar imagen
          </Button>
        </form>
      </Card>
      {list.loading ? (
        <Skeleton className="h-48" />
      ) : !list.data?.items.length ? (
        <EmptyState icon={<ImagePlus className="size-8" />} title="Todavía no has generado imágenes">
          Escribe una descripción arriba y pulsa «Generar imagen».
        </EmptyState>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.data.items.map((im) => (
            <li key={im.id} className="overflow-hidden rounded-3xl border border-line bg-surface">
              <img src={fileUrl(im.id)} alt={im.prompt} loading="lazy" className="aspect-square w-full bg-surface-2 object-cover" />
              <div className="space-y-2 p-4">
                <p className="line-clamp-2 text-sm">{im.prompt}</p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge>IA DNI Growth</Badge>
                  <a href={fileUrl(im.id)} download className="inline-flex min-h-10 items-center gap-1 text-sm text-accent-text hover:underline">
                    <Download className="size-4" aria-hidden /> Descargar
                  </a>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
