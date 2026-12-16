import { describe, expect, it } from "vitest";
import { buildPageUpdateDraft, checkDraft, markdownToSafeHtml } from "../src";

const HTML = `<html><head><title>Pan de masa madre | Luna</title></head><body><nav><p>Menú</p></nav>
<article><h1>Pan de masa madre</h1><p>Lo hacemos cada <b>mañana</b>.</p><h2>Ingredientes</h2><ul><li><p>Harina</p></li><li>Agua</li></ul>
<script>alert(1)</script><p>&lt;img src=x onerror=alert(1)&gt; [pulsa](javascript:alert(1))</p><form><p>Email</p></form></article><footer><p>Pie</p></footer></body></html>`;

describe("draft to update a page that loses clicks", () => {
  const d = buildPageUpdateDraft(HTML, "https://luna.es/pan");
  it("keeps the text of the article and drops menus, scripts, forms and footers", () => {
    expect(d.title).toBe("Actualizar: Pan de masa madre");
    expect(d.bodyMd).toContain("## Ingredientes\n\n- Harina\n- Agua");
    expect(d.bodyMd).not.toMatch(/Menú|Pie|Email|alert\(1\)<|<script/);
  });
  it("cannot be approved until the checklist is done, and its HTML is safe", () => {
    expect(JSON.stringify(checkDraft(d.bodyMd))).toMatch(/COMPLETAR|pendiente/i);
    expect(markdownToSafeHtml(d.bodyMd)).not.toMatch(/<img|href="javascript/i);
  });
  it("says it when the page has no text", () => expect(buildPageUpdateDraft("<body></body>", "https://luna.es/x").bodyMd).toContain("no hemos encontrado texto"));
});
