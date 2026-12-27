// Liquid glass for the floating controls (2026-12-26): the header capsule, its menus and the search panel.
//
// The frost, tint and lit rim are plain CSS and work everywhere. This file adds two things:
// 1. The lens. In Chromium a backdrop filter can run an SVG displacement map, so the page bends at the glass's edge as it
//    scrolls under. Safari and Firefox accept the same CSS and then draw nothing, so they keep the CSS frost (the class
//    "lens" is only set where the browser says it is Chromium).
// 2. The bubble: one pill of glass in the header that slides to the item under the mouse or focus and rests on the current page.
const root = document.documentElement;
const nav = document.getElementById("nav");
const q = (s) => matchMedia(s).matches;
const plain = q("(prefers-reduced-transparency: reduce)") || q("(prefers-contrast: more)") || q("(forced-colors: active)");
const chromium = !!navigator.userAgentData?.brands?.some((b) => b.brand === "Chromium");

const NS = "http://www.w3.org/2000/svg";
let defs = null;
const el = (name, attrs, parent) => { const n = document.createElementNS(NS, name); for (const k in attrs) n.setAttribute(k, attrs[k]); parent?.append(n); return n; };

// The map: red and green say how far left or right, up or down, each pixel looks. The middle is neutral; the rim looks
// inward, more the closer it is to the edge, as a rounded piece of glass does.
function map(w, h, r, rim, reach) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const x = c.getContext("2d"), im = x.createImageData(w, h), d = im.data;
  for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o += 4) {
    const px = i + 0.5 - w / 2, py = j + 0.5 - h / 2;
    const qx = Math.abs(px) - w / 2 + r, qy = Math.abs(py) - h / 2 + r;
    const mx = Math.max(qx, 0), my = Math.max(qy, 0), len = Math.hypot(mx, my);
    const dist = r - len - Math.min(Math.max(qx, qy), 0);
    let nx = 0, ny = 0;
    if (len > 0) { nx = mx / len * Math.sign(px); ny = my / len * Math.sign(py); } else if (qx > qy) nx = Math.sign(px); else ny = Math.sign(py);
    const t = 1 - Math.min(1, Math.max(0, dist / rim)), k = (1 - Math.sqrt(Math.max(0, 1 - t * t))) * reach;
    d[o] = Math.round(127.5 - nx * k * 127.5); d[o + 1] = Math.round(127.5 - ny * k * 127.5); d[o + 2] = 128; d[o + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  return c.toDataURL();
}
// One filter per piece of glass: frost, then the bend, then richer colour. Clear glass splits the bend in three passes, blue a
// little further than red; under frost nobody could see that, so frosted glass bends once and costs a third.
function lens(id, w, h, r, { rim = 22, bend = 34, frost = 5, sat = 1.2, split = false } = {}) {
  w = Math.round(w); h = Math.round(h);
  if (!(w >= 8 && h >= 8)) return;  // no box yet, or none at all (print): "auto" is not a number
  if (!defs) { const s = el("svg", { width: 0, height: 0, "aria-hidden": "true", focusable: "false", style: "position:absolute" }); document.body.append(s); defs = el("defs", {}, s); }
  const key = `${w}x${h}x${r}`;
  let f = document.getElementById(id);
  if (f?.dataset.k === key) return;
  f?.remove();
  f = el("filter", { id, x: 0, y: 0, width: w, height: h, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" }, defs);
  f.dataset.k = key;
  el("feImage", { href: map(w, h, Math.min(r, h / 2), Math.min(rim, h / 2), 1), x: 0, y: 0, width: w, height: h, preserveAspectRatio: "none", result: "m" }, f);
  el("feGaussianBlur", { in: "SourceGraphic", stdDeviation: frost, result: "b" }, f);
  if (!split) {
    el("feDisplacementMap", { in: "b", in2: "m", scale: bend * 2, xChannelSelector: "R", yChannelSelector: "G", result: "all" }, f);
    el("feColorMatrix", { in: "all", type: "saturate", values: sat }, f);
    return;
  }
  const only = ["1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0", "0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0", "0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0"];
  [0.93, 1, 1.07].forEach((k, i) => {
    el("feDisplacementMap", { in: "b", in2: "m", scale: bend * 2 * k, xChannelSelector: "R", yChannelSelector: "G", result: "d" + i }, f);
    el("feColorMatrix", { in: "d" + i, type: "matrix", values: only[i], result: "c" + i }, f);
  });
  el("feBlend", { in: "c0", in2: "c1", mode: "screen", result: "rg" }, f);
  el("feBlend", { in: "rg", in2: "c2", mode: "screen", result: "all" }, f);
  el("feColorMatrix", { in: "all", type: "saturate", values: sat }, f);
}

const SLOW = "ch-lens-off";
const slow = () => { try { return sessionStorage.getItem(SLOW); } catch { return null; } };
if (chromium && !plain && nav && !slow()) {
  const bar = () => {
    if (q("(max-width: 760px)")) return pieces();
    const s = getComputedStyle(nav, "::before");
    const w = parseFloat(s.width), h = parseFloat(s.height);
    lens("lg-bar", w, h, 999);
    // On top of the hero the glass is clear: hardly any frost, so the pixel grid is seen bending at the rim.
    if (document.body.classList.contains("home")) lens("lg-clear", w, h, 999, { frost: 0.35, sat: 1.05, split: true });
  };
  // On a phone the header is separate pieces and there is a tab bar: each gets a lens cut to its own size.
  const parts = [".nav .word", ".nav-toggle", ".nav-search--icon", ".tabs"].map((x) => document.querySelector(x));
  function pieces() {
    parts.forEach((p, i) => {
      if (!p?.offsetWidth) return;
      lens("lg-p" + i, p.offsetWidth, p.offsetHeight, 999, { rim: 16, bend: 26, frost: 5, sat: 1.7 });
      p.style.setProperty("--lg", `url(#lg-p${i})`);
    });
  }
  bar();
  new ResizeObserver(bar).observe(nav);
  // The two menus have a size of their own once the fonts are in; measured when idle and again if they change.
  document.querySelectorAll(".nav-m").forEach((m, i) => {
    const go = () => { if (q("(min-width: 761px)")) lens("lg-m" + i, m.offsetWidth, m.offsetHeight, 26, { rim: 26, bend: 40, frost: 9, sat: 1.25 }); };
    m.style.setProperty("--lg", `url(#lg-m${i})`);
    go();
    new ResizeObserver(go).observe(m);
  });
  root.classList.add("lens");
  // A computer that cannot keep up while scrolling loses the bend and keeps the plain frost, for the rest of the visit.
  let n = 0, late = 0, prev = 0, until = 0, on = false;
  const step = (now) => {
    if (prev) { n++; if (now - prev > 28) late++; }
    prev = now;
    if (n >= 45) {
      if (late > n * 0.3) { root.classList.remove("lens"); removeEventListener("scroll", watch); on = false; try { sessionStorage.setItem(SLOW, "1"); } catch { /* private mode: only this page */ } return; }
      n = late = 0;
    }
    if (now < until) requestAnimationFrame(step); else { on = false; prev = 0; }
  };
  const watch = () => { until = performance.now() + 120; if (!on) { on = true; requestAnimationFrame(step); } };
  addEventListener("scroll", watch, { passive: true });
}

// The tab bar draws back a little while you read on and comes forward when you scroll up, as on an iPhone.
const tabs = document.querySelector(".tabs");
if (tabs) {
  let was = scrollY;
  addEventListener("scroll", () => {
    const y = scrollY, end = y + innerHeight > document.documentElement.scrollHeight - 40;
    if (y < 80 || end || y < was - 6) root.classList.remove("tabs-min"); else if (y > was + 6) root.classList.add("tabs-min"); else return;
    was = y;
  }, { passive: true });
}

// The bubble. Its two ends are separate springs: the leading end is quick and the trailing end follows, so it stretches
// as it sets off and draws together as it lands, like a drop. Critically damped: it never bounces past its place.
const links = document.getElementById("nav-links");
if (links && nav) {
  const wide = matchMedia("(min-width: 761px)"), calm = matchMedia("(prefers-reduced-motion: reduce)");
  const items = [...links.querySelectorAll(":scope > a, .nav-start, .nav-btn")];
  const home = items.find((a) => a.matches("[aria-current], [data-cur]")) || null;
  const b = document.createElement("i");
  b.className = "nav-bubble";
  b.setAttribute("aria-hidden", "true");
  links.prepend(b);
  let at = null, raf = 0, last = 0;
  const L = { v: 0, d: 0, t: 0, w: 20 }, R = { v: 0, d: 0, t: 0, w: 20 };
  const put = () => { b.style.width = Math.max(0, R.v - L.v) + "px"; b.style.transform = `translate3d(${L.v}px,0,0)`; };
  const tick = (now) => {
    const dt = Math.min(0.032, (now - last) / 1000 || 0.016); last = now; raf = 0;
    let go = false;
    for (const s of [L, R]) {
      for (let i = 0; i < 2; i++) { const h = dt / 2; s.d += (s.w * s.w * (s.t - s.v) - 2 * s.w * s.d) * h; s.v += s.d * h; }
      if (Math.abs(s.t - s.v) > 0.2 || Math.abs(s.d) > 4) go = true; else { s.v = s.t; s.d = 0; }
    }
    put();
    if (go) raf = requestAnimationFrame(tick);
  };
  const to = (a) => {
    const show = !!a && wide.matches;
    b.classList.toggle("is-on", show);
    if (!show) { at = null; return; }
    const o = links.getBoundingClientRect(), r = a.getBoundingClientRect(), l = r.left - o.left + links.scrollLeft;
    const fresh = !at;
    at = a;
    L.t = l; R.t = l + r.width;
    const right = L.t > L.v;
    L.w = right ? 17 : 30; R.w = right ? 30 : 17;
    if (fresh || calm.matches) { L.v = L.t; R.v = R.t; L.d = R.d = 0; put(); } else if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  };
  const rest = () => to(items.find((a) => a.getAttribute("aria-expanded") === "true") || home);
  for (const a of items) {
    a.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") to(a); });
    a.addEventListener("focus", () => { if (a.matches(":focus-visible")) to(a); });
  }
  links.addEventListener("pointerleave", rest);
  links.addEventListener("focusout", (e) => { if (!links.contains(e.relatedTarget)) rest(); });
  new MutationObserver(() => { if (!links.matches(":hover")) rest(); }).observe(links, { subtree: true, attributes: true, attributeFilter: ["aria-expanded"] });
  addEventListener("resize", () => { at = null; rest(); }, { passive: true });
  document.fonts?.ready.then(() => { at = null; rest(); });
  root.classList.add("bubble");
  rest();
}
