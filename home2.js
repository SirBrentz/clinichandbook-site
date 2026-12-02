// Home, prototype 2 (/lab/home/): the role picker. Without this script every role's links show stacked under a label.
// With it, six tabs pick one panel. The deep fill travels to the chosen tab (motion.js traveller, 220 ms); the new panel's
// lead rises 6px and fades in, its links following 40 ms apart. Arrow keys, Home and End move between tabs. The last role
// picked is kept in this browser and shown at once on the next visit. All panels share one grid cell, so the tile is as
// tall as its tallest panel and nothing below it moves when the role changes.
import { traveller, calm, EASE } from "/motion.js?v=196f01ba";

const tabs = [...document.querySelectorAll(".h2-tabs [role=tab]")];
const KEY = "ch:home2-role";
if (tabs.length) {
  const host = tabs[0].parentElement;
  const panels = tabs.map((t) => document.getElementById(t.getAttribute("aria-controls")));
  panels.forEach((p, i) => { p.setAttribute("role", "tabpanel"); p.setAttribute("aria-labelledby", tabs[i].id); p.tabIndex = -1; });
  const tv = traveller(host, { round: "9px" });
  let cur = Math.max(0, tabs.findIndex((t) => t.getAttribute("aria-selected") === "true"));

  const arrive = (p) => {
    if (calm() || !p.animate) return;
    const parts = [p.querySelector(".h2-lead"), ...p.querySelectorAll(".h2-links li")].filter(Boolean);
    parts.forEach((el, k) => el.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 220, delay: k ? 60 + (k - 1) * 40 : 0, easing: EASE, fill: "backwards" }));
  };
  const select = (i, { focus = false, snap = false, save = true } = {}) => {
    tabs.forEach((t, k) => { const on = k === i; t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1; panels[k].classList.toggle("is-on", on); });
    if (focus) tabs[i].focus();
    if (snap) tv.snap(tabs[i]); else tv.set(tabs[i]);
    if (i !== cur && !snap) arrive(panels[i]);
    cur = i;
    if (save) try { localStorage.setItem(KEY, tabs[i].id); } catch (e) {}
  };

  let saved = -1;
  try { saved = tabs.findIndex((t) => t.id === localStorage.getItem(KEY)); } catch (e) {}
  select(saved >= 0 ? saved : cur, { snap: true, save: false });
  // The fill is placed after the font has loaded too, so it always sits on the tab's final box.
  document.fonts?.ready.then(() => tv.snap(tabs[cur]));

  host.addEventListener("click", (e) => { const t = e.target.closest("[role=tab]"); if (t) select(tabs.indexOf(t)); });
  host.addEventListener("keydown", (e) => {
    const n = tabs.length;
    const to = { ArrowRight: cur + 1, ArrowDown: cur + 1, ArrowLeft: cur - 1, ArrowUp: cur - 1, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    select((to + n) % n, { focus: true });
  });
}

// On file: the newest date in a row ("Newest Nov 25") takes the deep blue, so what is new reads first. Colour only: the
// words and their width do not change.
for (const l of document.querySelectorAll(".h2-new .lg-line")) {
  l.innerHTML = l.innerHTML.replace(/(Newest [A-Z][a-z]{2} \d{1,2})/, '<span class="h2-date">$1</span>');
}
