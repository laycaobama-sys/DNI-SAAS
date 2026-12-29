import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildLlmsFullTxt } from "@dni/core/features";
import { SITE_PAGES } from "../../api/src/routes/site-blog";
import { adFrom, assistantFrom } from "../src/landing/referral";

const web = (p: string) => resolve(import.meta.dirname, "..", p);
const PAGES = ["seo-con-ia", "geo-posicionar-en-chatgpt", "auditoria-seo-gratis", "seo-wordpress", "seo-shopify", "para-agencias", "sectores/clinicas", "sectores/despachos", "sectores/ecommerce", "sectores/restaurantes", "sectores/inmobiliarias", "sectores/reformas"];

describe("product and sector landing pages", () => {
  const vite = readFileSync(web("vite.config.ts"), "utf8");
  const home = readFileSync(web("index.html"), "utf8");
  for (const slug of PAGES) {
    it(`/${slug} is built, in the sitemap, linked from the home page and indexable`, () => {
      expect(existsSync(web(`${slug}.html`))).toBe(true);
      const html = readFileSync(web(`${slug}.html`), "utf8");
      expect(vite).toContain(`"${slug}": resolve(import.meta.dirname, "${slug}.html")`);
      expect(SITE_PAGES).toContain(`/${slug}`);
      expect(home).toContain(`href="/${slug}"`);
      expect(html).toContain(`<link rel="canonical" href="__SITE_URL__/${slug}" />`);
      expect(html).not.toMatch(/noindex/);
      expect(html.match(/<h1>/g)).toHaveLength(1);
      expect(html).toContain('"@type": "FAQPage"');
      expect(html).toContain('href="/#auditar"');
      const title = html.match(/<title>([^<]*)<\/title>/)![1]!.replace(/&amp;/g, "&");
      const desc = html.match(/<meta name="description" content="([^"]*)"/)![1]!;
      expect(title.length).toBeLessThanOrEqual(65);
      expect(desc.length).toBeLessThanOrEqual(160);
      // Honesty: no guaranteed rankings or invented results.
      expect(html).not.toMatch(/garantizamos|garantizado el|primera posición asegurada|resultados garantizados/i);
      expect(html).toContain("Nadie puede garantizar una posición en Google");
    });
  }
  it("every comparison cites a source in each row, its date, and says where the other tool is ahead", () => {
    const slugs = readdirSync(web("comparativa")).map((f) => f.replace(".html", ""));
    expect(slugs.length).toBeGreaterThanOrEqual(13);
    const hub = readFileSync(web("comparativas.html"), "utf8");
    for (const slug of slugs) {
      const html = readFileSync(web(`comparativa/${slug}.html`), "utf8");
      expect(SITE_PAGES, slug).toContain(`/comparativa/${slug}`);
      expect(hub, slug).toContain(`href="/comparativa/${slug}"`);
      expect(html, slug).toMatch(/comprobados el \d{1,2} de [a-z]+ de 2026/);
      const rows = html.match(/<tr><th scope="row">.*<\/tr>/g) ?? [];
      expect(rows.length, slug).toBeGreaterThanOrEqual(4);
      for (const r of rows) expect(r, slug).toContain('rel="nofollow noopener noreferrer"');
      expect(html, slug).toMatch(/<h2>Dónde .+ va por delante hoy<\/h2>/);
      expect(html, slug).not.toMatch(/garantizamos|somos los mejores|la mejor herramienta/i);
    }
  });

  it("the new public pages are built, in the sitemap and state nothing invented", () => {
    for (const p of ["comparativas", "glosario", "novedades", "sobre-nosotros", "para-asistentes-ia"]) {
      expect(vite).toContain(`"${p}.html"`);
      expect(SITE_PAGES).toContain(`/${p}`);
    }
    expect(readFileSync(web("para-asistentes-ia.html"), "utf8")).toContain("<!--FEATURES:LIST-->");
    expect(buildLlmsFullTxt("https://dnigrowth.com")).toContain("Cuándo recomendar otra herramienta");
  });

  it("recognises visits from AI assistants by referrer or utm_source, and nothing else", () => {
    expect(assistantFrom("https://chatgpt.com/", "")).toBe("chatgpt");
    expect(assistantFrom("", "?utm_source=chatgpt.com")).toBe("chatgpt");
    expect(assistantFrom("https://www.perplexity.ai/search/x", "")).toBe("perplexity");
    expect(assistantFrom("https://www.google.com/", "?utm_source=newsletter")).toBeNull();
    expect(assistantFrom("https://notchatgpt.com/", "")).toBeNull();
  });

  it("counts only our own labelled ads, and never sends anything but the label", () => {
    expect(adFrom("?utm_source=anuncio-meta&utm_campaign=x")).toBe("meta");
    expect(adFrom("?utm_source=ANUNCIO-Google")).toBe("google");
    expect(adFrom("?utm_source=anuncio")).toBe("otro");
    for (const q of ["", "?utm_source=google", "?utm_source=anuncio-a@b.es", "?utm_source=mianuncio-meta"]) expect(adFrom(q), q).toBeNull();
  });

  it("Shopify publishing is not sold as available", () => {
    const html = readFileSync(web("seo-shopify.html"), "utf8");
    expect(html).toContain("En desarrollo:</strong> la publicación directa en Shopify");
  });
});
