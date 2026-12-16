/**
 * Static Assets can answer a passing 5xx for a file that was just published and has not reached that Cloudflare
 * location yet. Pages are read-only, so a short retry is safe and the visitor never sees it.
 */
export async function fetchAsset(assets: Pick<Fetcher, "fetch">, req: Request, waitMs: readonly number[] = [120, 400]): Promise<Response> {
  const retryable = req.method === "GET" || req.method === "HEAD";
  for (let i = 0; ; i++) {
    const last = !retryable || i >= waitMs.length;
    try {
      const res = await assets.fetch(req.url, { method: req.method, headers: req.headers, redirect: "manual" });
      if (res.status < 500 || last) return res;
      await res.body?.cancel();
    } catch (e) {
      if (last) throw e;
    }
    await new Promise((r) => setTimeout(r, waitMs[i]));
  }
}
