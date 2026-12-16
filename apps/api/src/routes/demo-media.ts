import type { Context, Hono } from "hono";
import type { AppEnv } from "../env";
import { SITE_SECURITY_HEADERS } from "../lib/site-headers";

/**
 * /demo/<file>: the product videos of the home and /precios (apps/web/public/demo).
 *
 * Workers Static Assets answer 200 with the whole file to a Range request, and Safari (iPhone, iPad, Mac)
 * refuses to play a video whose server does not honour ranges. The files are small (under 4 MB each), so the
 * Worker reads the asset and answers the requested slice with 206.
 */
const FILE = /^[a-z0-9-]{1,40}\.(mp4|webp)$/;
const TYPE: Record<string, string> = { mp4: "video/mp4", webp: "image/webp" };

/** One `bytes=a-b`, `bytes=a-` or `bytes=-n` range. `null` = serve it whole, `false` = not satisfiable. */
export function parseRange(header: string | undefined, size: number): { start: number; end: number } | null | false {
  if (!header) return null;
  const m = /^bytes=(\d{0,15})-(\d{0,15})$/.exec(header.trim());
  if (!m || (!m[1] && !m[2])) return null; // unknown or multi-range: the spec allows ignoring it
  let start: number;
  let end = size - 1;
  if (!m[1]) {
    const last = Number(m[2]);
    if (last === 0) return false;
    start = Math.max(0, size - last);
  } else {
    start = Number(m[1]);
    if (m[2]) end = Math.min(end, Number(m[2]));
  }
  return start >= size || start > end ? false : { start, end };
}

export function registerDemoMedia(app: Hono<AppEnv>, notFound: (c: Context<AppEnv>) => Promise<Response>) {
  app.get("/demo/:file", async (c) => {
    const file = c.req.param("file");
    const ext = FILE.exec(file)?.[1];
    if (!ext || !c.env.ASSETS) return notFound(c);
    const res = await c.env.ASSETS.fetch(new Request(new URL(`/demo/${file}`, c.req.url)));
    if (res.status !== 200 || (res.headers.get("content-type") ?? "").includes("text/html")) return notFound(c);
    const body = await res.arrayBuffer();
    const headers = new Headers({
      "content-type": TYPE[ext]!,
      "accept-ranges": "bytes",
      // The page asks for the file with ?v=<content hash>, so a new recording is a new address.
      "cache-control": c.req.query("v") ? "public, max-age=31536000, immutable" : "public, max-age=3600",
      ...SITE_SECURITY_HEADERS,
    });
    const range = parseRange(c.req.header("range"), body.byteLength);
    if (range === false) {
      headers.set("content-range", `bytes */${body.byteLength}`);
      return new Response(null, { status: 416, headers });
    }
    if (!range) {
      headers.set("content-length", String(body.byteLength));
      return new Response(body, { headers });
    }
    headers.set("content-range", `bytes ${range.start}-${range.end}/${body.byteLength}`);
    headers.set("content-length", String(range.end - range.start + 1));
    return new Response(body.slice(range.start, range.end + 1), { status: 206, headers });
  });
}
