import { describe, expect, it, vi } from "vitest";
import { fetchAsset } from "../src/lib/assets";

const req = (method = "GET") => new Request("https://dnigrowth.com/precios", { method });

describe("static pages survive a passing failure of the asset layer", () => {
  it("retries a 5xx or a network error and serves the page", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(new Response("x", { status: 500 })).mockRejectedValueOnce(new Error("net")).mockResolvedValueOnce(new Response("ok"));
    const res = await fetchAsset({ fetch }, req(), [0, 0]);
    expect([res.status, await res.text(), fetch.mock.calls.length]).toEqual([200, "ok", 3]);
  });
  it("returns the failure when it lasts, and never retries other answers or methods", async () => {
    const down = vi.fn(async () => new Response("x", { status: 503 }));
    expect((await fetchAsset({ fetch: down }, req(), [0, 0])).status).toBe(503);
    expect(down).toHaveBeenCalledTimes(3);
    const missing = vi.fn(async () => new Response("x", { status: 404 }));
    expect((await fetchAsset({ fetch: missing }, req(), [0, 0])).status).toBe(404);
    expect(missing).toHaveBeenCalledTimes(1);
    const post = vi.fn(async () => new Response("x", { status: 500 }));
    await fetchAsset({ fetch: post }, req("POST"), [0, 0]);
    expect(post).toHaveBeenCalledTimes(1);
  });
});
