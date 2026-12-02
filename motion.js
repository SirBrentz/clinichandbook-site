// Shared motion pieces: rolling digits and the button that becomes its result. Timing comes from the tokens at the top of
// style.css (--dur-1 120 ms, --dur-2 220 ms, --dur-3 400 ms, one ease-out curve). Under reduced motion neither moves.
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const EASE = "cubic-bezier(0.22, 0.8, 0.24, 1)";
const DUR = 400, STAGGER = 40;

// Rolling digits. The element already holds its final text (written by the caller, or by the build), so assistive tech
// and a copy-paste only ever meet the right number. Over it, an aria-hidden layer of the same characters rolls each
// changed digit from its old value to its new one, left to right, then is taken away. The figure keeps its own width:
// the layer sits on top of the real text, in the same font, with tabular numerals.
const live = new WeakMap();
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
    // A column as wide as its final digit (an invisible copy sizes it), with the strip of ten digits sliding inside.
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
  const run = anims.map(([strip, a, b, k]) => strip.animate([{ transform: `translateY(${-a * lh}px)` }, { transform: `translateY(${-b * lh}px)` }], { duration: DUR, delay: k * STAGGER, easing: EASE, fill: "both" }));
  let over = false;
  const end = () => { if (over) return; over = true; run.forEach((x) => x.cancel()); layer.remove(); el.classList.remove("is-rolling"); live.delete(el); };
  live.set(el, end);
  return Promise.all(run.map((x) => x.finished.catch(() => {}))).then(end);
}

// The element's own text, without a rolling layer that may be on top of it.
export const plain = (el) => [...el.childNodes].filter((n) => !(n.classList && n.classList.contains("rd"))).map((n) => n.textContent).join("");

// Roll once when the figure first comes into view (home figures). The final value is in the HTML; it rolls up from zeros.
export function rollIn(els) {
  if (calm() || !("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); roll(e.target, e.target.textContent.replace(/\d/g, "0")); } }, { threshold: 0.9 });
  els.forEach((el) => io.observe(el));
}

// The button that becomes its result: the label slides up and out, a check square draws, the result slides in; later the
// label comes back. One timing (220 ms each way). The button never changes width: every label it can show sits in the
// same grid cell, the longest one sizing it. Only the label on show is in the accessibility tree; the page's own status
// line still announces the result.
const TICK = '<svg viewBox="0 0 12 12" fill="none"><path d="M2.6 6.3l2.3 2.3 4.6-4.8" stroke-linecap="square" stroke-linejoin="miter"/></svg>';
export function swapButton(btn, { reserve = [], lClass = "", rClass = "", doneClass = "" } = {}) {
  const label = btn.textContent.trim();
  btn.classList.add("swap");
  btn.innerHTML = `<span class="sw-l ${lClass}"></span><span class="sw-w" aria-hidden="true"><i></i><i></i><i></i></span><span class="sw-r ${rClass}" aria-hidden="true"><i class="sw-sq">${TICK}</i><span class="sw-t"></span></span>${reserve.map(() => '<span class="sw-z" aria-hidden="true"><i class="sw-sq"></i><span></span></span>').join("")}`;
  btn.querySelector(".sw-l").textContent = label;
  btn.querySelectorAll(".sw-z > span").forEach((s, i) => { s.textContent = reserve[i]; });
  const l = btn.querySelector(".sw-l"), r = btn.querySelector(".sw-r"), t = btn.querySelector(".sw-t");
  let timer = 0;
  const say = (on) => { (on ? l : r).setAttribute("aria-hidden", "true"); (on ? r : l).removeAttribute("aria-hidden"); };
  const back = () => { clearTimeout(timer); btn.classList.remove("is-working", "is-done", "is-mark"); if (doneClass) btn.classList.remove(doneClass); say(false); };
  const restart = () => { btn.classList.remove("is-working", "is-done"); void btn.offsetWidth; };
  return {
    // Show a result. mark: the check square carries a tick (a pass, a copy); without it the square is plain.
    show(text, { mark = true, hold = 1600, working = false } = {}) {
      clearTimeout(timer);
      restart();
      t.textContent = text;
      btn.classList.toggle("is-mark", mark);
      const done = () => { btn.classList.remove("is-working"); btn.classList.add("is-done"); if (doneClass) btn.classList.add(doneClass); say(true); timer = setTimeout(back, hold); };
      if (working && !calm()) { btn.classList.add("is-working"); timer = setTimeout(done, 220); } else done();
    },
    back,
  };
}
