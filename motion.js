// Shared motion pieces: rolling digits, the button that becomes its result, panels that grow and fold, and a selection
// that travels. Timing comes from the tokens at the top of style.css (--dur-1 120 ms, --dur-2 220 ms, --dur-3 400 ms, one
// ease-out curve). Under reduced motion none of it moves: every piece lands on its final state at once.
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

// Rolling digits. The element already holds its final text (written by the caller, or by the build), so assistive tech
// and a copy-paste only ever meet the right number. Over it, an aria-hidden layer of the same characters steps each
// changed digit from its old value to its new one in four whole-digit steps (160 ms): mechanical and exact, never a
// blur of passing numbers. The figure keeps its own width: the layer sits on the real text, in the same font.
const live = new WeakMap();
const STEPS = 4, DUR = 160, STAGGER = 20;
export function roll(el, from = "") {
  live.get(el)?.();
  const to = el.textContent;
  if (!el.isConnected || calm() || from === to || !el.animate) return Promise.resolve();
  const cs = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  const pt = parseFloat(cs.paddingTop) + parseFloat(cs.borderTopWidth), pb = parseFloat(cs.paddingBottom) + parseFloat(cs.borderBottomWidth);
  const lh = Math.round((r.height - pt - pb) * 100) / 100;
  if (!(lh > 0) || /\n/.test(to)) return Promise.resolve();
  const layer = document.createElement("span");
  layer.className = "rd";
  layer.setAttribute("aria-hidden", "true");
  Object.assign(layer.style, { top: pt + "px", left: parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth) + "px", right: parseFloat(cs.paddingRight) + parseFloat(cs.borderRightWidth) + "px", height: lh + "px", lineHeight: lh + "px" });
  const anims = [];
  let col = 0;
  for (let i = 0; i < to.length; i++) {
    const ch = to[i], was = from[from.length - (to.length - i)];
    if (!/\d/.test(ch) || was === ch) { const s = document.createElement("span"); s.className = "rd-k"; s.textContent = ch; layer.append(s); continue; }
    const a = /\d/.test(was || "") ? +was : 0, b = +ch;
    // A column as wide as its final digit (an invisible copy sizes it), with the strip of ten digits stepping inside.
    const c = document.createElement("span");
    c.className = "rd-c";
    const z = document.createElement("span");
    z.className = "rd-z";
    z.textContent = ch;
    const strip = document.createElement("span");
    strip.className = "rd-s";
    strip.textContent = "0\n1\n2\n3\n4\n5\n6\n7\n8\n9";
    c.append(z, strip);
    layer.append(c);
    anims.push([strip, a, b, col++]);
  }
  if (!anims.length) return Promise.resolve();
  el.classList.add("rd-host", "is-rolling");
  el.append(layer);
  // Four held frames, each on a whole digit between the old value and the new one.
  const frames = (a, b) => Array.from({ length: STEPS + 1 }, (_, k) => ({ offset: k / STEPS, easing: "steps(1, end)", transform: `translateY(${-Math.round(a + ((b - a) * k) / STEPS) * lh}px)` }));
  const run = anims.map(([strip, a, b, k]) => strip.animate(frames(a, b), { duration: DUR, delay: k * STAGGER, fill: "both" }));
  let over = false;
  const end = () => { if (over) return; over = true; run.forEach((x) => x.cancel()); layer.remove(); el.classList.remove("is-rolling"); live.delete(el); };
  live.set(el, end);
  return Promise.all(run.map((x) => x.finished.catch(() => {}))).then(end);
}

// The element's own text, without a rolling layer that may be on top of it.
export const plain = (el) => [...el.childNodes].filter((n) => !(n.classList && n.classList.contains("rd"))).map((n) => n.textContent).join("");

// Roll once, the first time the figures come into view, on the first home view of a session (the head script marks it
// px-first, so no extra storage). The final value is in the HTML.
export function rollIn(els) {
  if (calm() || !("IntersectionObserver" in window) || !document.documentElement.classList.contains("px-first")) return;
  const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); roll(e.target, e.target.textContent.replace(/\d/g, "0")); } }, { threshold: 0.9 });
  els.forEach((el) => io.observe(el));
}

// The button that becomes its result: the label slides up and out, a check square draws, the result slides in; later the
// label comes back. The button never changes width: every label it can show sits in the same grid cell, the longest one
// sizing it. Only the label on show is in the accessibility tree; the page's own status line still announces the result.
// With cells (one per question, true for right), the working state is a row of square cells filling left to right in the
// real order, then the result. The grading is instant, so the whole row takes under 250 ms.
const TICK = '<svg viewBox="0 0 12 12" fill="none"><path d="M2.6 6.3l2.3 2.3 4.6-4.8" stroke-linecap="square" stroke-linejoin="miter"/></svg>';
export function swapButton(btn, { reserve = [], lClass = "", rClass = "", doneClass = "" } = {}) {
  const label = btn.textContent.trim();
  btn.classList.add("swap");
  btn.innerHTML = `<span class="sw-l ${lClass}"></span><span class="sw-w" aria-hidden="true"></span><span class="sw-r ${rClass}" aria-hidden="true"><i class="sw-sq">${TICK}</i><span class="sw-t"></span></span>${reserve.map(() => '<span class="sw-z" aria-hidden="true"><i class="sw-sq"></i><span></span></span>').join("")}`;
  btn.querySelector(".sw-l").textContent = label;
  btn.querySelectorAll(".sw-z > span").forEach((s, i) => { s.textContent = reserve[i]; });
  const l = btn.querySelector(".sw-l"), r = btn.querySelector(".sw-r"), t = btn.querySelector(".sw-t"), w = btn.querySelector(".sw-w");
  let timer = 0;
  const say = (on) => { (on ? l : r).setAttribute("aria-hidden", "true"); (on ? r : l).removeAttribute("aria-hidden"); };
  const back = () => { clearTimeout(timer); btn.classList.remove("is-working", "is-done", "is-mark"); if (doneClass) btn.classList.remove(doneClass); say(false); };
  const restart = () => { btn.classList.remove("is-working", "is-done"); void btn.offsetWidth; };
  return {
    // Show a result. mark: the check square carries a tick (a pass, a copy); without it the square is plain.
    show(text, { mark = true, hold = 1600, working = false, cells = null } = {}) {
      clearTimeout(timer);
      restart();
      t.textContent = text;
      btn.classList.toggle("is-mark", mark);
      const done = () => { btn.classList.remove("is-working"); btn.classList.add("is-done"); if (doneClass) btn.classList.add(doneClass); say(true); timer = setTimeout(back, hold); };
      if (!working || calm()) return done();
      let wait = 220;
      if (cells && cells.length) {
        const gap = Math.min(60, Math.floor(180 / cells.length));
        w.innerHTML = cells.map((ok, k) => `<i class="${ok ? "is-ok" : ""}" style="--k:${k}"></i>`).join("");
        w.style.setProperty("--gap", gap + "ms");
        wait = Math.min(250, cells.length * gap + 60);
      } else { w.innerHTML = [0, 1, 2].map((k) => `<i class="is-ok" style="--k:${k}"></i>`).join(""); w.style.setProperty("--gap", "60ms"); }
      btn.classList.add("is-working");
      timer = setTimeout(done, wait);
    },
    back,
  };
}

// A panel that opens grows from its top edge (the box, 240 ms), then its content arrives about 100 ms later. With scan, a
// 2px brand line passes once over the new content (260 ms, linear) and each block brightens from 0.6 as the line crosses
// it. Closing runs the other way: the text goes first (120 ms), then the box folds up (120 ms). Clip and opacity only, so
// nothing around the panel moves while it animates.
const kidsOf = (el, skip) => [...el.children].filter((k) => k !== skip && !k.classList.contains("scan"));
export function grow(el, { scan = false, from = 0, skip = null } = {}) {
  if (calm() || !el.animate || !el.isConnected) return;
  const h = el.getBoundingClientRect().height;
  if (!h) return;
  const top = from ? `${Math.max(0, h - from)}px` : "100%";
  el.animate([{ clipPath: `inset(0 0 ${top} 0)` }, { clipPath: "inset(0 0 0 0)" }], { duration: 240, easing: EASE });
  const kids = kidsOf(el, skip);
  if (!scan) { kids.forEach((k) => k.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay: 100, easing: EASE, fill: "backwards" })); return; }
  const line = document.createElement("span");
  line.className = "scan";
  line.setAttribute("aria-hidden", "true");
  el.append(line);
  const T0 = 100, T = 260, base = el.getBoundingClientRect().top;
  line.animate([{ transform: "translateY(0)", opacity: 1 }, { transform: `translateY(${Math.max(0, h - 2)}px)`, opacity: 1 }], { duration: T, delay: T0, easing: "linear", fill: "both" }).finished.then(() => line.remove(), () => line.remove());
  for (const k of kids) {
    const y = Math.max(0, k.getBoundingClientRect().top - base);
    k.animate([{ opacity: 0.6 }, { opacity: 1 }], { duration: 80, delay: T0 + Math.round((y / h) * T), easing: "linear", fill: "backwards" });
  }
}
export function shrink(el, { to = 0, skip = null } = {}) {
  if (calm() || !el.animate || !el.isConnected) return Promise.resolve();
  const h = el.getBoundingClientRect().height;
  el.querySelector(":scope > .scan")?.remove();
  const kids = kidsOf(el, skip);
  kids.forEach((k) => k.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: EASE, fill: "forwards" }));
  const box = el.animate([{ clipPath: "inset(0 0 0 0)" }, { clipPath: `inset(0 0 ${to ? Math.max(0, h - to) + "px" : "100%"} 0)` }], { duration: 120, delay: 120, easing: EASE, fill: "forwards" });
  return box.finished.then(() => { el.getAnimations().forEach((a) => a.cancel()); kids.forEach((k) => k.getAnimations().forEach((a) => a.cancel())); }, () => {});
}

// A selection that travels: one indicator behind a row of items slides (and resizes) to the chosen item, 200 ms, instead of
// the fill popping from one item to the next. The indicator is a host-sized layer clipped to the item, so a pill keeps its
// round ends at every size. set(null) fades it out. The items keep their own chosen look without the script.
export function traveller(host, { round = "999px", cls = "" } = {}) {
  const tv = document.createElement("span");
  tv.className = "tv " + cls;
  tv.setAttribute("aria-hidden", "true");
  host.prepend(tv);
  host.classList.add("has-tv");
  let on = null;
  const place = (item, snap) => {
    if (!item || !item.getClientRects().length) { tv.classList.remove("is-on"); on = null; return; }
    const hr = host.getBoundingClientRect(), r = item.getBoundingClientRect();
    const W = host.scrollWidth, H = host.scrollHeight;
    tv.style.width = W + "px"; tv.style.height = H + "px";
    const x = r.left - hr.left + host.scrollLeft, y = r.top - hr.top + host.scrollTop;
    const clip = `inset(${y}px ${W - x - r.width}px ${H - y - r.height}px ${x}px round ${round})`;
    const instant = snap || !on || calm();
    tv.classList.toggle("is-snap", instant);
    if (instant) void tv.offsetWidth;
    tv.style.clipPath = clip;
    tv.classList.add("is-on");
    on = item;
  };
  addEventListener("resize", () => on && place(on, true), { passive: true });
  return { set: (item) => place(item, false), snap: (item) => place(item, true) };
}

// Stepped connectors: each gap's ::after is measured, cut into 8px squares (4px square, 4px space), and given its number
// of steps (--n), its time (--rd: 25 ms a square, at most 400 ms) and its start (--rdl), one gap after another with a
// short pause between. --nd is when the marker after the gap lights. Returns the total time.
// With fit ({ dur, span }), each gap takes at most dur ms and the starts spread over span ms in all (sprint critic-2: a
// row that draws as it scrolls into view is done in about 200 ms).
export function stepVars(els, axis = "y", start = 0, fit = null) {
  let t = start;
  const gap = fit ? Math.round(fit.span / Math.max(1, els.length - 1)) : 0;
  for (const el of els) {
    const cs = getComputedStyle(el, "::after");
    const len = parseFloat(axis === "x" ? cs.width : cs.height) || 0;
    const n = Math.max(1, Math.round(len / 8));
    const d = Math.min(fit ? fit.dur : 400, n * 25);
    el.style.setProperty("--n", n);
    el.style.setProperty("--rd", d + "ms");
    el.style.setProperty("--rdl", t + "ms");
    el.nextElementSibling?.style.setProperty("--nd", t + d + "ms");
    t += fit ? gap : d + 80;
  }
  return t;
}
