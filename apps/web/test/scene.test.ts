import { describe, expect, it } from "vitest";
import { FRAG, VERT } from "../src/landing/scene";

/** name → precision of every uniform and varying a shader declares («default» = the stage's own default). */
function declared(src: string, floatDefault: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of src.matchAll(/\b(uniform)\s+(?:(lowp|mediump|highp)\s+)?(\w+)\s+(\w+)\s*;/g)) out.set(m[4]!, m[2] ?? floatDefault);
  return out;
}

describe("hero scene shaders", () => {
  // GLSL ES 1.00 §4.5.3: a uniform used in both stages must have the same precision. Software renderers forgive it;
  // real graphics cards do not link the program and the scene never appears.
  it("declares every shared uniform with the same precision in both stages", () => {
    const fragDefault = /precision\s+(\w+)\s+float/.exec(FRAG)![1]!;
    const vert = declared(VERT, "highp");
    const frag = declared(FRAG, fragDefault);
    const shared = [...frag.keys()].filter((k) => vert.has(k));
    expect(shared).toContain("lines");
    for (const k of shared) expect(vert.get(k), k).toBe(frag.get(k));
  });
});
