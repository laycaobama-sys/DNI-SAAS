/**
 * Ajustes aprobados en el panel del estudio: títulos, descripciones y enlaces relacionados de páginas que ya existen.
 * El cerebro (Worker studio-os) solo escribe en la tabla fabrica_ajustes cuando una persona lo aprueba. Si algo falla,
 * la página sale como estaba. Copia única en studio-os/web/ajustes.ts: cámbiala allí y cópiala a las cuatro webs.
 */
export const TABLA_AJUSTES = "CREATE TABLE IF NOT EXISTS fabrica_ajustes (path TEXT PRIMARY KEY, title TEXT, description TEXT, enlaces TEXT NOT NULL DEFAULT '[]', updated_at TEXT NOT NULL)";

interface Ajuste { title: string | null; description: string | null; enlaces: { path: string; anchor: string }[] }
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const clave = (p: string) => (p === "/" ? p : p.replace(/\/+$/, ""));
let memoria: { hasta: number; lista: Map<string, Ajuste> } | null = null;

async function lista(db: D1Database): Promise<Map<string, Ajuste>> {
  if (memoria && memoria.hasta > Date.now()) return memoria.lista;
  const out = new Map<string, Ajuste>();
  try {
    const r = await db.prepare("SELECT path, title, description, enlaces FROM fabrica_ajustes LIMIT 2000").all<{ path: string; title: string | null; description: string | null; enlaces: string }>();
    for (const x of r.results) out.set(x.path, { title: x.title, description: x.description, enlaces: (JSON.parse(x.enlaces) as Ajuste["enlaces"]).filter((e) => /^\/[\w\-/]*$/.test(e.path) && e.anchor) });
  } catch (e) {
    console.error("ajustes", e instanceof Error ? e.message : "");
    if (memoria) return (memoria = { hasta: Date.now() + 60_000, lista: memoria.lista }).lista;
  }
  return (memoria = { hasta: Date.now() + 60_000, lista: out }).lista;
}

/** Cómo pinta cada web los enlaces: dentro de una lista que ya existe (`en`) o al final del contenido. */
export interface Estilo { en?: string; enlace: (path: string, texto: string) => string; bloque: (enlaces: string) => string }

export async function ajusta(res: Response, db: D1Database, ruta: string, estilo: Estilo): Promise<Response> {
  try {
    if (res.status !== 200 || !(res.headers.get("content-type") ?? "").includes("text/html")) return res;
    const a = (await lista(db)).get(clave(ruta));
    if (!a) return res;
    const copia = new Response(res.body, res);
    copia.headers.delete("etag");
    copia.headers.delete("content-length");
    const r = new HTMLRewriter(), pon = (sel: string, v: string) => r.on(sel, { element: (e) => void e.setAttribute("content", v) });
    if (a.title) { const t = a.title; r.on("head > title", { element: (e) => void e.setInnerContent(t) }); pon('meta[property="og:title"]', t); pon('meta[name="twitter:title"]', t); }
    if (a.description) for (const sel of ['meta[name="description"]', 'meta[property="og:description"]', 'meta[name="twitter:description"]']) pon(sel, a.description);
    if (a.enlaces.length) {
      const html = a.enlaces.map((e) => estilo.enlace(esc(e.path), esc(e.anchor))).join("");
      let puesto = false;
      if (estilo.en) r.on(estilo.en, { element(e) { if (!puesto) { puesto = true; e.append(html, { html: true }); } } });
      // Las páginas sin esa lista llevan los enlaces al final del contenido
      r.on("main", { element(e) { e.onEndTag((fin) => { if (!puesto) { puesto = true; fin.before(estilo.bloque(html), { html: true }); } }); } });
    }
    return r.transform(copia);
  } catch (e) {
    console.error("ajusta", e instanceof Error ? e.message : "");
    return res;
  }
}
