/**
 * Hero scene: a live 3D relief drawn with raw WebGL (one buffer, two draw calls, no library). The ground is
 * the noise of the web; the peaks on the right are the pages that get found, and some of them light up.
 * Decorative (aria-hidden). It never blocks the page: it starts when the browser is idle, stops when it is
 * off screen or the tab is hidden, and draws a single still frame for people who prefer less motion and for
 * computers without a graphics card. Without WebGL the CSS gradient stays.
 */
const COLS = 132;
const ROWS = 74;

export const VERT = `
attribute vec2 p;
uniform float t;
uniform vec2 m;
uniform float a;
uniform float dpr;
uniform mediump float lines; // shared with FRAG: same precision in both, or real graphics cards refuse to link
varying vec4 c;
float h21(vec2 v){ v = fract(v * vec2(123.34, 456.21)); v += dot(v, v + 45.32); return fract(v.x * v.y); }
void main(){
  float x = p.x, z = p.y;
  float grow = smoothstep(-0.35, 1.0, x);
  float w = sin(x * 5.1 + t * 0.42) * cos(z * 4.3 - t * 0.31) + 0.5 * sin(x * 11.0 - z * 7.0 + t * 0.55) + 0.25 * cos(x * 19.0 + z * 13.0 - t * 0.7);
  float y = w * mix(0.045, 0.16, grow) + grow * grow * 0.34;
  float d = distance(vec2(x, z), m);
  y += 0.13 * exp(-d * d * 14.0);
  vec3 q = vec3(x * 2.35, y - 0.62, z * 1.5 - 0.2);
  float sway = 0.10 * sin(t * 0.13) + (m.x) * 0.06;
  float cs = cos(sway), sn = sin(sway);
  q = vec3(q.x * cs - q.z * sn, q.y, q.x * sn + q.z * cs);
  float tilt = 0.46; float ct = cos(tilt), st = sin(tilt);
  q = vec3(q.x, q.y * ct - q.z * st, q.y * st + q.z * ct);
  float depth = 2.65 - q.z;
  gl_Position = vec4(q.x * 1.9 / a, q.y * 1.9 + 0.12, 0.0, depth);
  float peak = smoothstep(0.06, 0.46, y);
  vec3 violet = vec3(0.48, 0.17, 1.0), blue = vec3(0.12, 0.42, 1.0), lime = vec3(0.706, 1.0, 0.302);
  vec3 col = mix(violet, blue, smoothstep(-0.6, 0.35, x));
  col = mix(col, lime, peak);
  float id = h21(p * 37.0);
  float spark = step(0.965, id) * smoothstep(0.55, 1.0, sin(t * 0.9 + id * 400.0)) * smoothstep(-0.1, 0.6, x);
  float edge = smoothstep(1.0, 0.72, abs(p.x)) * smoothstep(1.0, 0.62, abs(p.y));
  float alpha = mix(0.34, 0.95, peak) * edge;
  if (lines > 0.5) { c = vec4(col, alpha * 0.20); }
  else { c = vec4(mix(col, vec3(1.0), spark * 0.65), min(1.0, alpha + spark)); }
  gl_PointSize = (1.5 + peak * 1.5 + spark * 5.0) * dpr * 2.4 / depth;
}`;
export const FRAG = `
precision mediump float;
varying vec4 c;
uniform float lines;
void main(){
  float k = 1.0;
  if (lines < 0.5) { vec2 d = gl_PointCoord - 0.5; k = smoothstep(0.5, 0.12, length(d)); }
  gl_FragColor = vec4(c.rgb * c.a * k, c.a * k);
}`;

export function startScene(canvas: HTMLCanvasElement): void {
  const opts = { alpha: true, antialias: false, depth: false, premultipliedAlpha: true, powerPreference: "low-power" } as const;
  const fast = canvas.getContext("webgl", { ...opts, failIfMajorPerformanceCaveat: true });
  const gl = fast ?? canvas.getContext("webgl", { ...opts, preserveDrawingBuffer: true });
  if (!gl) return;
  const still = !fast || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const shader = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);

  const pts = new Float32Array(COLS * ROWS * 2);
  const idx = new Uint16Array((COLS - 1) * ROWS * 2 + (ROWS - 1) * COLS * 2);
  let k = 0;
  for (let r = 0; r < ROWS; r++)
    for (let i = 0; i < COLS; i++) {
      const v = r * COLS + i;
      pts[v * 2] = (i / (COLS - 1)) * 2 - 1;
      pts[v * 2 + 1] = (r / (ROWS - 1)) * 2 - 1;
      if (i < COLS - 1) {
        idx[k++] = v;
        idx[k++] = v + 1;
      }
      if (r < ROWS - 1) {
        idx[k++] = v;
        idx[k++] = v + COLS;
      }
    }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, pts, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const [ut, um, ua, ud, ul] = [u("t"), u("m"), u("a"), u("dpr"), u("lines")];
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);

  let quality = fast ? Math.min(1.5, window.devicePixelRatio || 1) : 0.8;
  const resize = () => {
    const w = Math.max(1, Math.round(canvas.clientWidth * quality));
    const h = Math.max(1, Math.round(canvas.clientHeight * quality));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    gl.uniform1f(ua, w / h);
    gl.uniform1f(ud, quality);
  };
  const target = [0.35, 0];
  const mouse = [0.35, 0];
  const draw = (t: number) => {
    mouse[0]! += (target[0]! - mouse[0]!) * 0.05;
    mouse[1]! += (target[1]! - mouse[1]!) * 0.05;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(ut, t);
    gl.uniform2f(um, mouse[0]!, mouse[1]!);
    gl.uniform1f(ul, 1);
    gl.drawElements(gl.LINES, idx.length, gl.UNSIGNED_SHORT, 0);
    gl.uniform1f(ul, 0);
    gl.drawArrays(gl.POINTS, 0, COLS * ROWS);
  };

  resize();
  window.addEventListener("resize", () => (resize(), still && draw(12)), { passive: true });
  canvas.addEventListener("webglcontextlost", (e) => (e.preventDefault(), canvas.classList.remove("is-on")));
  if (still) {
    draw(12);
    canvas.classList.add("is-on");
    return;
  }
  window.addEventListener(
    "pointermove",
    (e) => {
      target[0] = (e.clientX / window.innerWidth) * 2 - 1;
      target[1] = (e.clientY / window.innerHeight) * 2 - 1;
    },
    { passive: true },
  );

  let raf = 0;
  let visible = true;
  let clock = 9;
  let last = 0;
  let slow = 0;
  let frames = 0;
  const loop = (now: number) => {
    const dt = last ? now - last : 16;
    last = now;
    // Give up quality before giving up smoothness; on a really slow device leave a still picture.
    if (frames++ > 10 && dt > 34 && dt < 400) slow++;
    if (slow > 24) {
      slow = 0;
      if (quality <= 0.7) return void (raf = 0);
      quality = quality > 1 ? 1 : 0.7;
      resize();
    }
    clock += Math.min(dt, 60) / 1000;
    draw(clock);
    raf = requestAnimationFrame(loop);
  };
  const sync = () => {
    const run = visible && !document.hidden;
    if (run && !raf) {
      last = 0;
      raf = requestAnimationFrame(loop);
    } else if (!run && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };
  new IntersectionObserver((es) => ((visible = !!es[0]?.isIntersecting), sync())).observe(canvas);
  document.addEventListener("visibilitychange", sync);
  sync();
  canvas.classList.add("is-on");
}
