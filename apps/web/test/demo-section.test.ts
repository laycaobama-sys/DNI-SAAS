import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { PLAN_OFFERS } from "@dni/core/pricing";
import demo from "../src/landing/demo.json";
import { DEMO_TEXT, demoSectionHtml, demoVideosLd, fillDemo, type DemoPlan } from "../src/landing/demo-html";

const web = (p: string) => resolve(import.meta.dirname, "..", p);
const plans = Object.keys(DEMO_TEXT) as DemoPlan[];

describe("«Por dentro, plan a plan» (real product videos)", () => {
  it("has one recording per plan that is sold, in the same order", () => {
    expect(plans).toEqual(PLAN_OFFERS.map((o) => o.code));
    expect(Object.keys(demo.plans)).toEqual(plans);
  });

  it.each(plans)("%s: the chapters on the page are the chapters of the recording", (p) => {
    const rec = demo.plans[p];
    expect(DEMO_TEXT[p].steps.map(([label]) => label)).toEqual(rec.chapters.map((c) => c.label));
    const times = rec.chapters.map((c) => c.t);
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    expect(times.at(-1)!).toBeLessThan(rec.duration);
    expect(rec.duration).toBeLessThanOrEqual(40);
  });

  it.each(plans)("%s: the files exist and are light enough for a phone", (p) => {
    for (const [ext, max] of [["mp4", 3_500_000], ["webp", 120_000]] as const) {
      const size = statSync(web(`public/demo/${p}.${ext}`)).size;
      expect(size, `${p}.${ext}`).toBeGreaterThan(5_000);
      expect(size, `${p}.${ext}`).toBeLessThan(max);
    }
  });

  it("is readable without playing anything and says how it was recorded", () => {
    const html = demoSectionHtml();
    for (const p of plans) for (const [label, text] of DEMO_TEXT[p].steps) expect(html).toContain(`<b>${label}</b><span>${text}</span>`);
    expect(html).toContain("cuenta de demostración");
    expect(html).toContain("Las esperas están aceleradas");
    expect(html).toContain('preload="none"');
    expect(html).not.toMatch(/garantiza|primera posición|resultados garantizados/i);
    expect(html.match(/role="tab"/g)).toHaveLength(plans.length);
    expect(html.match(/aria-selected="true"/g)).toHaveLength(1);
  });

  it("is on the home page and on /precios, and the home page describes the videos as data", () => {
    const home = fillDemo(readFileSync(web("index.html"), "utf8"), "https://dnigrowth.com");
    expect(home).toContain('id="por-dentro"');
    expect(home).not.toContain("__DEMO_VIDEOS__");
    expect(fillDemo(readFileSync(web("precios.html"), "utf8"), "https://dnigrowth.com")).toContain('id="por-dentro"');
    for (const v of demoVideosLd("https://dnigrowth.com")) {
      expect(v.thumbnailUrl).toMatch(/^https:\/\/dnigrowth\.com\/demo\/[a-z]+\.webp$/);
      expect(v.hasPart.every((c) => c.endOffset > c.startOffset)).toBe(true);
    }
  });
});
