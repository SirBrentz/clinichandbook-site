// The face on a toxin or Kybella sheet (2026-12-28): press a name and the picture leans in, the line draws itself and the label's words
// for it open. Without this script every line is drawn and every answer is listed.
const root = document.querySelector(".fm"), $$ = (s) => [...root.querySelectorAll(s)];
const bar = root.querySelector(".fm-bar"), back = root.querySelector(".fm-out");
const show = (k) => {
  root.dataset.on = k; back.hidden = !k;
  for (const b of bar.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.area === k));
  for (const g of $$(".fm-line")) g.classList.toggle("is-on", !k || g.dataset.area === k);
  for (const c of $$(".fm-card")) c.hidden = c.dataset.area !== k;
};
bar.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) show(root.dataset.on === b.dataset.area ? "" : b.dataset.area); });
back.addEventListener("click", () => { const k = root.dataset.on; show(""); bar.querySelector(`[data-area="${k}"]`).focus({ preventScroll: true }); });
root.addEventListener("keydown", (e) => { if (e.key === "Escape" && root.dataset.on) back.click(); });
root.classList.add("is-live"); show("");
// the lines draw once, when the face comes into view
if (matchMedia("(prefers-reduced-motion: reduce)").matches) root.classList.add("is-seen");
else new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); root.classList.add("is-seen"); } }, { threshold: 0.4 }).observe(root.querySelector(".fm-view"));
