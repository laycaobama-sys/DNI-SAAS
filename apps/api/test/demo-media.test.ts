import { describe, expect, it } from "vitest";
import { parseRange } from "../src/routes/demo-media";
import { createHarness } from "./helpers";

describe("product videos (/demo)", () => {
  const bytes = new Uint8Array(1000).map((_, i) => i % 251);
  const setup = () => {
    const h = createHarness();
    const asked: string[] = [];
    (h.env as { ASSETS?: unknown }).ASSETS = {
      fetch: async (req: Request) => {
        const p = new URL(req.url).pathname;
        asked.push(p);
        return p === "/demo/growth.mp4" ? new Response(bytes, { headers: { "content-type": "video/mp4" } }) : new Response("<html data-not-found></html>", { status: 404, headers: { "content-type": "text/html" } });
      },
    };
    const get = (path: string, range?: string) => h.app.fetch(new Request(`https://dnigrowth.com${path}`, { headers: range ? { range } : {} }), h.env as never, h.ctx as never);
    return { get, asked };
  };

  it("parses the ranges a browser sends", () => {
    expect(parseRange(undefined, 1000)).toBeNull();
    expect(parseRange("bytes=0-1", 1000)).toEqual({ start: 0, end: 1 });
    expect(parseRange("bytes=500-", 1000)).toEqual({ start: 500, end: 999 });
    expect(parseRange("bytes=-200", 1000)).toEqual({ start: 800, end: 999 });
    expect(parseRange("bytes=900-5000", 1000)).toEqual({ start: 900, end: 999 });
    expect(parseRange("bytes=1000-", 1000)).toBe(false);
    expect(parseRange("bytes=9-3", 1000)).toBe(false);
    expect(parseRange("bytes=0-1,5-6", 1000)).toBeNull();
    expect(parseRange("items=0-1", 1000)).toBeNull();
  });

  it("answers 206 with the exact slice, which Safari needs to play the video", async () => {
    const { get } = setup();
    const r = await get("/demo/growth.mp4?v=abc", "bytes=10-19");
    expect(r.status).toBe(206);
    expect(r.headers.get("content-range")).toBe("bytes 10-19/1000");
    expect(r.headers.get("accept-ranges")).toBe("bytes");
    expect(r.headers.get("cache-control")).toContain("immutable");
    expect([...new Uint8Array(await r.arrayBuffer())]).toEqual([...bytes.slice(10, 20)]);
    const whole = await get("/demo/growth.mp4");
    expect(whole.status).toBe(200);
    expect((await whole.arrayBuffer()).byteLength).toBe(1000);
    expect((await get("/demo/growth.mp4", "bytes=5000-")).status).toBe(416);
  });

  it("serves only the demo files", async () => {
    const { get, asked } = setup();
    for (const p of ["/demo/otro.mp4", "/demo/growth.html", "/demo/..%2findex.mp4", "/demo/GROWTH.mp4"]) expect((await get(p)).status, p).toBe(404);
    expect(asked).not.toContain("/demo/growth.html");
  });
});
