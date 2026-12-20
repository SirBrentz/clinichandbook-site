// Compare two states (sprint: tools, 2026-12-20). The page arrives with Texas and California (tools/tool-pages.mjs); this
// script fetches /state-lines/<slug>.json for each pick and redraws with the same functions.
import { summary, detail } from "/tool-compare-core.js?v=7294c8a4";

const D = JSON.parse(document.getElementById("cs-data").textContent);
const $ = (id) => document.getElementById(id);
const form = $("cs-form");
const names = new Map(D.names);
const cache = new Map();
const get = (s) => (cache.has(s) ? cache.get(s) : (cache.set(s, fetch(`/state-lines/${s}.json`).then((r) => r.json())), cache.get(s)));
const KEY = "ch:/tools/compare-states/";
let sel = { a: "texas", b: "california" };
try { const s = JSON.parse(localStorage.getItem(KEY) || "null"); if (s && names.has(s.a) && names.has(s.b)) sel = s; } catch (e) {}
const u = new URLSearchParams(location.search);
if (names.has(u.get("a"))) sel.a = u.get("a");
if (names.has(u.get("b"))) sel.b = u.get("b");
const first = { a: "texas", b: "california" };
let n = 0;

const draw = async () => {
  form.elements.a.value = sel.a; form.elements.b.value = sel.b;
  const me = ++n;
  const [A, B] = await Promise.all([get(sel.a), get(sel.b)]);
  if (me !== n) return;
  $("cs-title").textContent = `${A.n} and ${B.n}`;
  $("cs-sum").innerHTML = summary(D.subjects, A, B);
  $("cs-detail").innerHTML = detail(D.subjects, A, B);
  const q = sel.a === first.a && sel.b === first.b ? "" : `?a=${sel.a}&b=${sel.b}`;
  history.replaceState(null, "", location.pathname + q + location.hash);
  try { localStorage.setItem(KEY, JSON.stringify(sel)); } catch (e) {}
};
form.addEventListener("change", (e) => { if (e.target.name === "a" || e.target.name === "b") { sel[e.target.name] = e.target.value; draw(); } });
form.addEventListener("submit", (e) => e.preventDefault());
$("cs-swap").addEventListener("click", () => { sel = { a: sel.b, b: sel.a }; draw(); });
if (sel.a !== first.a || sel.b !== first.b) draw();
