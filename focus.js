// Keyboard focus, square brackets. Four 2px corner marks sit just outside the focus ring of whatever has keyboard focus,
// and travel to the next thing focused (180 ms, resizing to it). They add to the outline, never replace it, so focus is
// easier to see than the ring alone, on white, on the tints and on the blues (white marks there). Only for keyboard
// focus: a pointer press hides them until the next navigation key. Under reduced motion they jump with no travel. They
// never take a click (pointer-events: none), follow scrolling and resizing, and hide when the focused thing is scrolled
// out of its box. Loaded on the first key press (site.js); the plain outline is the ring until then.
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const NAV_KEYS = new Set(["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown", "Escape", "Enter", " ", "/"]);
const G = 5, A = 8;
const fq = document.createElement("div");
fq.className = "fq";
fq.setAttribute("aria-hidden", "true");
fq.innerHTML = "<i></i><i></i><i></i><i></i>";
document.body.append(fq);
const [tl, tr, bl, br] = fq.children;
let kbd = true, cur = null, shown = false, raf = 0, clips = [];

// The thing the ring is drawn on: a visually hidden choice draws it on its chip or box; a quiz choice on its whole row.
const targetOf = (el) => {
  // The header search: the marks frame the whole field row (icon, input, Cancel), which is what widens.
  if (el.matches(".hs-input")) return el.closest(".hs-field") || el;
  if (el.matches('input[type="radio"], input[type="checkbox"]')) {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    if (r.width < 6 || r.height < 6 || cs.opacity === "0" || cs.clipPath !== "none") return el.nextElementSibling || el.closest("label") || el;
    if (el.closest(".q label")) return el.closest("label");
  }
  return el;
};
const clippers = (el) => {
  const out = [];
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const cs = getComputedStyle(p);
    if (cs.overflowX !== "visible" || cs.overflowY !== "visible") out.push(p);
    if (cs.position === "fixed") break;
  }
  return out;
};
const onBlue = (el) => !!el.closest(".hero, .end") || !!el.closest(".home .nav:not(.scrolled):not(.menu-open):not(.hs-on)");
const hide = () => { fq.classList.remove("is-on"); shown = false; };
const at = (i, x, y) => { i.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`; };

function place(snap) {
  raf = 0;
  const el = document.activeElement;
  if (!kbd || !el || el === document.body || !el.matches(":focus-visible")) return hide();
  if (el !== cur) { cur = el; clips = clippers(targetOf(el)); }
  const t = targetOf(el);
  const r = t.getBoundingClientRect();
  if (!r.width && !r.height) return hide();
  for (const c of clips) {
    const b = c.getBoundingClientRect();
    if (r.bottom < b.top + 2 || r.top > b.bottom - 2 || r.right < b.left + 2 || r.left > b.right - 2) return hide();
  }
  const instant = snap || !shown || reduce.matches;
  fq.classList.toggle("is-snap", instant);
  fq.classList.toggle("on-blue", onBlue(t));
  const x0 = r.left - G, y0 = r.top - G, x1 = r.right + G - A, y1 = r.bottom + G - A;
  at(tl, x0, y0); at(tr, x1, y0); at(bl, x0, y1); at(br, x1, y1);
  fq.classList.add("is-on");
  shown = true;
}
const later = (snap) => { if (!raf) raf = requestAnimationFrame(() => place(snap)); };

addEventListener("keydown", (e) => { if (NAV_KEYS.has(e.key) || e.key === "Tab") { kbd = true; later(false); } }, true);
addEventListener("pointerdown", () => { kbd = false; hide(); }, { capture: true, passive: true });
// In a panel that is still arriving (search), the marks wait for its content to show.
addEventListener("focusin", (e) => { cur = null; if (e.target.closest?.(".hs") && !e.relatedTarget?.closest?.(".hs") && !reduce.matches) { hide(); setTimeout(() => later(true), 240); } else { later(false); setTimeout(() => later(true), 260); } });
addEventListener("focusout", () => setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) hide(); }, 0));
addEventListener("scroll", () => { if (shown) later(true); }, { capture: true, passive: true });
addEventListener("resize", () => { if (shown) later(true); }, { passive: true });
// A panel that slides in or a fold that opens moves the focused thing without a scroll: follow it once it settles.
for (const ev of ["transitionend", "animationend"]) document.addEventListener(ev, (e) => { if (shown && cur && e.target instanceof Element && (e.target.contains(cur) || e.target.compareDocumentPosition(cur) & Node.DOCUMENT_POSITION_FOLLOWING)) later(true); }, true);
if ("ResizeObserver" in window) new ResizeObserver(() => { if (shown) later(true); }).observe(document.body);
document.addEventListener("visibilitychange", () => { if (document.hidden) hide(); });
place(true);
