// Career path finder (sprint: tools, 2026-12-20). The page arrives drawn for the default picks (tools/tool-pages.mjs, the
// same model as here). On each pick the map lights the matching roles and the route cards are written again. Picks stay
// in this browser and in the address bar; nothing is sent.
import { model, cards, START, SCHOOL, WORK } from "/tool-path-core.js?v=329238eb";

const D = JSON.parse(document.getElementById("cp-data").textContent);
const $ = (id) => document.getElementById(id);
const form = $("cp-form");
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const KEY = "ch:/tools/career-path-finder/";
const base = { start: "none", school: "1", work: "any" };
const ok = { start: START.map((x) => x[0]), school: SCHOOL.map((x) => x[0]), work: WORK.map((x) => x[0]) };
let sel = { ...base };
try { const s = JSON.parse(localStorage.getItem(KEY) || "null"); if (s) for (const k in ok) if (ok[k].includes(s[k])) sel[k] = s[k]; } catch (e) {}
const u = new URLSearchParams(location.search);
for (const k in ok) if (ok[k].includes(u.get(k))) sel[k] = u.get(k);
const nodes = [...document.querySelectorAll(".cp-n")];
let first = true;

const draw = () => {
  for (const k in ok) for (const r of form.elements[k]) r.checked = r.value === sel[k];
  const M = model(D, sel);
  for (const n of nodes) { n.classList.toggle("is-on", M.on.has(n.dataset.r)); n.classList.toggle("is-here", M.here.includes(n.dataset.r)); }
  for (const p of document.querySelectorAll(".cp-e")) { const [a, z] = p.dataset.e.split(">"); p.classList.toggle("is-on", M.on.has(a) && M.on.has(z)); }
  $("cp-head").textContent = M.head;
  if (!first || JSON.stringify(sel) !== JSON.stringify(base)) {
    const box = $("cp-cards");
    box.innerHTML = cards(D, M);
    if (!calm() && !first) box.querySelectorAll(".cp-card").forEach((c, i) => { c.style.setProperty("--k", i); c.classList.add("is-new"); });
  }
  const q = new URLSearchParams(sel).toString();
  if (!first || location.search) history.replaceState(null, "", location.pathname + (q === new URLSearchParams(base).toString() ? "" : "?" + q) + location.hash);
  try { localStorage.setItem(KEY, JSON.stringify(sel)); } catch (e) {}
  first = false;
};

form.addEventListener("change", (e) => { if (e.target.name in ok) { sel[e.target.name] = e.target.value; draw(); } });
form.addEventListener("submit", (e) => e.preventDefault());
form.addEventListener("reset", (e) => { e.preventDefault(); sel = { ...base }; try { localStorage.removeItem(KEY); } catch (er) {} draw(); history.replaceState(null, "", location.pathname); });
// A lit role on the map opens its route below (mouse and touch; the cards themselves are links for the keyboard).
document.querySelector(".cp-nodes").addEventListener("click", (e) => {
  const n = e.target.closest(".cp-n.is-on");
  const c = n && document.querySelector(`.cp-card[data-r="${n.dataset.r}"]`);
  if (c) c.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" });
});
draw();
