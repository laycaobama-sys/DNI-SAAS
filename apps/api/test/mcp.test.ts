/** Public MCP server: read-only, no key, rate-limited and with the same SSRF rules as the free tools. */
import { describe, expect, it } from "vitest";
import { PLAN_OFFERS } from "@dni/core";
import { createHarness } from "./helpers";

const rpc = (h: ReturnType<typeof createHarness>, body: unknown, headers: Record<string, string> = {}) =>
  h.app.request("/mcp", { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", "cf-connecting-ip": "203.0.113.9", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) }, h.env, h.ctx);
const call = (name: string, args: unknown = {}) => ({ jsonrpc: "2.0", id: 7, method: "tools/call", params: { name, arguments: args } });

describe("MCP server at /mcp", () => {
  it("initialises, accepts notifications and lists only read-only tools", async () => {
    const h = createHarness();
    const init = (await (await rpc(h, { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26", capabilities: {} } })).json()) as any;
    expect(init.result).toMatchObject({ protocolVersion: "2025-03-26", serverInfo: { name: "dni-growth" } });
    const note = await rpc(h, { jsonrpc: "2.0", method: "notifications/initialized" });
    expect(note.status).toBe(202);
    expect(await note.text()).toBe("");
    const list = (await (await rpc(h, { jsonrpc: "2.0", id: 2, method: "tools/list" })).json()) as any;
    expect(list.result.tools).toHaveLength(3);
    for (const t of list.result.tools) expect(t.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
  });

  it("gives the same prices as the public catalogue, also from another origin", async () => {
    const h = createHarness();
    const r = (await (await rpc(h, call("consultar_planes"), { origin: "https://claude.ai" })).json()) as any;
    const data = JSON.parse(r.result.content[0].text);
    expect(data.planes.map((p: any) => p.precioMensual)).toEqual(PLAN_OFFERS.map((p) => p.monthly));
  });

  it("never reaches private addresses and reports it as a tool error", async () => {
    const h = createHarness();
    const before = h.fetchLog.length;
    for (const url of ["http://169.254.169.254/latest/meta-data", "http://127.0.0.1:8787/", "file:///etc/passwd"]) {
      const r = (await (await rpc(h, call("comprobar_web_para_ia", { url }))).json()) as any;
      expect(r.result.isError, url).toBe(true);
    }
    expect(h.fetchLog.length).toBe(before);
  });

  it("rejects bad JSON, batches, unknown methods and GET, and limits each address", async () => {
    const h = createHarness();
    expect((await rpc(h, "{")).status).toBe(400);
    expect((await rpc(h, [])).status).toBe(400);
    expect(((await (await rpc(h, { jsonrpc: "2.0", id: 1, method: "resources/list" })).json()) as any).error.code).toBe(-32601);
    expect((await h.app.request("/mcp", {}, h.env, h.ctx)).status).toBe(405);
    let last = 200;
    for (let i = 0; i < 125 && last === 200; i++) last = (await rpc(h, { jsonrpc: "2.0", id: i, method: "ping" })).status;
    expect(last).toBe(429);
  });
});
