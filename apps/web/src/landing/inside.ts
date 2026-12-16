/**
 * «Por dentro, plan a plan»: plan tabs, the looped video inside the 3D laptop and its chapters.
 * Nothing is downloaded until the section is near; the video stops when it is off screen; whoever prefers
 * less motion or saves data gets the still image and a play button.
 */
export function initInside(): void {
  const root = document.querySelector<HTMLElement>("[data-inside]");
  const video = root?.querySelector<HTMLVideoElement>("[data-demo-video]");
  const laptop = root?.querySelector<HTMLElement>("[data-laptop]");
  const stage = root?.querySelector<HTMLElement>("[data-stage]");
  if (!root || !video || !laptop || !stage) return;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;
  const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>("[role=tab]"));
  const lists = Array.from(root.querySelectorAll<HTMLElement>("[data-plan-steps]"));
  const toggle = root.querySelector<HTMLButtonElement>("[data-demo-toggle]");
  const full = root.querySelector<HTMLButtonElement>("[data-demo-full]");
  const now = root.querySelector<HTMLElement>("[data-now]");
  let plan = "free";
  let wanted = !calm && !saveData;
  let near = false;
  root.classList.add("is-live");

  const steps = () => Array.from(lists.find((l) => l.dataset.planSteps === plan)?.querySelectorAll<HTMLButtonElement>("[data-t]") ?? []);
  const label = () => {
    if (toggle) toggle.textContent = video.paused ? "Reproducir" : "Pausar";
  };
  const sync = () => {
    if (wanted && near && !document.hidden) void video.play().catch(() => undefined);
    else if (!video.paused) video.pause();
    label();
  };
  // On a phone the chapters are a sideways list: keep the one that is playing in view, until the visitor moves it.
  let handled = false;
  const follow = (b: HTMLElement) => {
    const row = b.closest("ol");
    if (handled || !row || row.scrollWidth <= row.clientWidth + 4) return;
    const r = b.getBoundingClientRect();
    const f = row.getBoundingClientRect();
    row.scrollBy({ left: r.left - f.left - (f.width - r.width) / 2, behavior: calm ? "auto" : "smooth" });
  };
  const paint = () => {
    const list = steps();
    const t = video.currentTime;
    const end = video.duration || 1;
    list.forEach((b, i) => {
      const from = Number(b.dataset.t);
      const to = list[i + 1] ? Number(list[i + 1]!.dataset.t) : end;
      const on = t >= from && t < to;
      if (on && b.getAttribute("aria-current") !== "step") {
        if (now) now.textContent = b.querySelector("b")?.textContent ?? "";
        follow(b);
      }
      if (on) b.setAttribute("aria-current", "step");
      else b.removeAttribute("aria-current");
      b.style.setProperty("--p", String(on ? (t - from) / Math.max(0.1, to - from) : t >= to ? 1 : 0));
    });
  };
  const select = (code: string, at = 0, focus = false) => {
    const tab = tabs.find((x) => x.dataset.plan === code);
    if (!tab) return;
    tabs.forEach((x) => {
      x.setAttribute("aria-selected", String(x === tab));
      x.tabIndex = x === tab ? 0 : -1;
    });
    lists.forEach((l) => l.classList.toggle("is-on", l.dataset.planSteps === code));
    stage.setAttribute("aria-labelledby", tab.id);
    if (focus) tab.focus();
    const seek = () => {
      video.currentTime = at;
      paint();
      sync();
    };
    if (code === plan) return video.readyState ? seek() : (video.addEventListener("loadedmetadata", seek, { once: true }), video.load());
    plan = code;
    if (!calm) laptop.animate([{ rotate: "y 0deg", opacity: 1 }, { rotate: "y 14deg", opacity: 0.55, offset: 0.4 }, { rotate: "y 0deg", opacity: 1 }], { duration: 620, easing: "cubic-bezier(.2,.8,.2,1)" });
    video.pause();
    video.poster = tab.dataset.poster ?? "";
    video.setAttribute("aria-label", `Vídeo de la aplicación con el plan ${tab.querySelector("b")?.textContent ?? ""}`);
    const mp4 = video.querySelector("source");
    if (mp4) mp4.src = tab.dataset.mp4 ?? "";
    if (now) now.textContent = "";
    video.load();
    video.addEventListener("loadedmetadata", seek, { once: true });
    paint();
    sync();
  };

  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => select(tab.dataset.plan!));
    tab.addEventListener("keydown", (e) => {
      const to = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : null;
      if (to === null) return;
      e.preventDefault();
      select(tabs[(to + tabs.length) % tabs.length]!.dataset.plan!, 0, true);
    });
  });
  for (const ev of ["pointerdown", "wheel"] as const) lists.forEach((l) => l.querySelector("ol")?.addEventListener(ev, () => (handled = true), { passive: true }));
  lists.forEach((l) =>
    l.querySelectorAll<HTMLButtonElement>("[data-t]").forEach((b) =>
      b.addEventListener("click", () => {
        wanted = true;
        select(l.dataset.planSteps!, Number(b.dataset.t) + 0.05);
        stage.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
      }),
    ),
  );
  // «Ver por dentro» on each price card.
  document.querySelectorAll<HTMLAnchorElement>("[data-see-plan]").forEach((a) => a.addEventListener("click", () => select(a.dataset.seePlan!)));

  if (toggle) {
    toggle.hidden = false;
    toggle.addEventListener("click", () => {
      wanted = video.paused;
      near = true;
      sync();
    });
  }
  const ios = video as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
  if (full && (video.requestFullscreen || ios.webkitEnterFullscreen)) {
    full.hidden = false;
    full.addEventListener("click", () => {
      wanted = near = true;
      sync();
      if (video.requestFullscreen) void video.requestFullscreen().catch(() => undefined);
      else ios.webkitEnterFullscreen?.();
    });
  }
  video.addEventListener("timeupdate", paint);
  for (const ev of ["play", "pause"]) video.addEventListener(ev, label);
  document.addEventListener("visibilitychange", sync);
  new IntersectionObserver(
    (es) => {
      near = !!es[0]?.isIntersecting || document.fullscreenElement === video;
      sync();
    },
    { threshold: 0.2 },
  ).observe(video);
  label();

  // Link straight to a plan (and a moment) of the demo: /?plan=growth&t=12#por-dentro
  const q = new URLSearchParams(location.search);
  const asked = q.get("plan");
  if (asked && location.hash === "#por-dentro") select(asked, Math.max(0, Number(q.get("t")) || 0));

  // The lid opens as the laptop enters the screen, and the whole machine follows the pointer.
  if (calm) return;
  let raf = 0;
  const open = () => {
    raf = 0;
    const r = stage.getBoundingClientRect();
    const k = Math.min(1, Math.max(0, (window.innerHeight * 0.98 - r.top) / (window.innerHeight * 0.62)));
    laptop.style.setProperty("--open", String(1 - (1 - k) ** 2));
  };
  window.addEventListener("scroll", () => void (raf ||= requestAnimationFrame(open)), { passive: true });
  window.addEventListener("resize", () => void (raf ||= requestAnimationFrame(open)), { passive: true });
  open();
  if (matchMedia("(hover: hover)").matches)
    stage.addEventListener("pointermove", (e) => {
      const r = stage.getBoundingClientRect();
      laptop.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 9}deg`);
      laptop.style.setProperty("--rx", `${(0.5 - (e.clientY - r.top) / r.height) * 5}deg`);
    });
}

/** Cards that lean towards the pointer and catch the light. Pure decoration: skipped without a mouse. */
export function initTilt(): void {
  if (!matchMedia("(hover: hover)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.querySelectorAll<HTMLElement>("[data-tilt]").forEach((el) => {
    el.addEventListener("pointerenter", () => (el.style.transitionDelay = "0s"), { once: true });
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      el.style.setProperty("--tx", `${(0.5 - y) * 9}deg`);
      el.style.setProperty("--ty", `${(x - 0.5) * 11}deg`);
      el.style.setProperty("--lx", `${x * 100}%`);
      el.style.setProperty("--ly", `${y * 100}%`);
      el.classList.add("is-tilting");
    });
    el.addEventListener("pointerleave", () => {
      el.classList.remove("is-tilting");
      for (const p of ["--tx", "--ty"]) el.style.removeProperty(p);
    });
  });
}

/** The manifesto lights up word by word as you read down the page. The text itself never changes. */
export function initReadAlong(): void {
  const p = document.querySelector<HTMLElement>("[data-read-along]");
  if (!p || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walk.nextNode()) texts.push(walk.currentNode as Text);
  const words: HTMLElement[] = [];
  for (const t of texts) {
    const frag = document.createDocumentFragment();
    for (const part of (t.data ?? "").split(/(\s+)/)) {
      if (!part.trim()) {
        frag.append(part);
        continue;
      }
      const s = document.createElement("span");
      s.className = "w";
      s.textContent = part;
      words.push(s);
      frag.append(s);
    }
    t.replaceWith(frag);
  }
  let raf = 0;
  const paint = () => {
    raf = 0;
    const r = p.getBoundingClientRect();
    const k = (window.innerHeight * 0.86 - r.top) / (r.height + window.innerHeight * 0.32);
    const n = Math.round(Math.min(1, Math.max(0, k)) * words.length);
    words.forEach((w, i) => w.classList.toggle("is-lit", i < n));
  };
  window.addEventListener("scroll", () => void (raf ||= requestAnimationFrame(paint)), { passive: true });
  paint();
}
