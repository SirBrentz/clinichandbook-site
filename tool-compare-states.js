// Compare two states (sprint: tools, 2026-12-20; tools-polish). The page arrives with Texas and California
// (tools/tool-pages.mjs); this script fetches /state-lines/<slug>.json for each pick and redraws with the same functions.
// The address bar carries the pair (?a=&b=); either side may be empty, and the page says so.
import { summary, side } from "/tool-compare-core.js?v=49e9c358";

const D = JSON.parse(document.getElementById("cs-data").textContent);
const $ = (id) => document.getElementById(id);
const form = $("cs-form");
const names = new Map(D.names);
const cache = new Map();
const get = (s) => {
  if (!s) return Promise.resolve(null);
  if (!cache.has(s)) cache.set(s, fetch(`/state-lines/${s}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch((e) => { cache.delete(s); throw e; }));
  return cache.get(s);
};
const KEY = "ch:/tools/compare-states/";
const first = { a: "texas", b: "california" };
let sel = { ...first };
const u = new URLSearchParams(location.search);
const fromUrl = u.has("a") || u.has("b");
if (fromUrl) sel = { a: names.has(u.get("a")) ? u.get("a") : "", b: names.has(u.get("b")) ? u.get("b") : "" };
else { try { const s = JSON.parse(localStorage.getItem(KEY) || "null"); if (s && (names.has(s.a) || s.a === "") && (names.has(s.b) || s.b === "")) sel = s; } catch (e) {} }
const query = () => { const q = new URLSearchParams(); if (sel.a) q.set("a", sel.a); if (sel.b) q.set("b", sel.b); return q.toString(); };
let n = 0;

const openKeys = () => new Set([...document.querySelectorAll("#cs-sum details[open]")].map((d) => d.id));
const allBtn = $("cs-all");
const syncAll = () => {
  const ds = [...document.querySelectorAll("#cs-sum details")];
  allBtn.hidden = !ds.length;
  allBtn.textContent = ds.length && ds.every((d) => d.open) ? "Close every subject" : "Open every subject";
};

const draw = async (keepOpen) => {
  form.elements.a.value = sel.a; form.elements.b.value = sel.b;
  const me = ++n, open = keepOpen ? openKeys() : new Set();
  let A, B;
  try { [A, B] = await Promise.all([get(sel.a), get(sel.b)]); } catch (e) { $("cs-status").textContent = "Those lines did not load. Check the connection and pick again."; return; }
  if (me !== n) return;
  const title = A && B ? `${A.n} and ${B.n}` : A || B ? `${(A || B).n}, and a second state to pick` : "Two states, side by side";
  $("cs-title").textContent = title;
  for (const [st, k] of [[A, "a"], [B, "b"]]) { const x = side(D.subjects, st); $(`cs-shape-${k}`).innerHTML = x.shape; $(`cs-tot-${k}`).textContent = x.tot; }
  $("cs-sum").innerHTML = summary(D.subjects, A, B);
  for (const id of open) { const d = document.getElementById(id); if (d && d.tagName === "DETAILS") d.open = true; }
  syncAll();
  const q = query();
  const plain = sel.a === first.a && sel.b === first.b && !fromUrl;
  history.replaceState(null, "", location.pathname + (plain ? "" : "?" + q) + location.hash);
  try { localStorage.setItem(KEY, JSON.stringify(sel)); } catch (e) {}
  $("cs-status").textContent = `Showing ${title}.`;
};
form.addEventListener("change", (e) => { if (e.target.name === "a" || e.target.name === "b") { sel[e.target.name] = e.target.value; draw(true); } });
form.addEventListener("submit", (e) => e.preventDefault());
$("cs-swap").addEventListener("click", () => {
  sel = { a: sel.b, b: sel.a };
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) for (const k of ["a", "b"]) { const el = $(`cs-shape-${k}`); el.classList.remove("is-swap"); void el.offsetWidth; el.classList.add("is-swap"); }
  draw(true);
});
document.addEventListener("toggle", (e) => { if (e.target.closest?.("#cs-sum")) syncAll(); }, true);
allBtn.addEventListener("click", () => {
  const ds = [...document.querySelectorAll("#cs-sum details")], to = !ds.every((d) => d.open);
  for (const d of ds) d.open = to;
  syncAll();
});

// Copy a link: the full address with both picks, even for the first pair.
const copy = $("cs-copy");
copy.hidden = false;
let copyT = 0;
copy.addEventListener("click", async () => {
  const q = query(), url = location.origin + location.pathname + (q ? "?" + q : "");
  let ok = false;
  try { await navigator.clipboard.writeText(url); ok = true; } catch (e) {
    const ta = document.createElement("textarea"); ta.value = url; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
    try { ok = document.execCommand("copy"); } catch (e2) {}
    ta.remove();
  }
  const l = copy.querySelector(".cs-cl");
  l.textContent = ok ? "Link copied" : "Copy did not work: use the address bar";
  copy.classList.toggle("is-copied", ok);
  $("cs-status").textContent = ok ? "Link copied." : "Copy did not work in this browser. Copy the address bar instead.";
  clearTimeout(copyT); copyT = setTimeout(() => { l.textContent = "Copy a link to this pair"; copy.classList.remove("is-copied"); }, 1800);
});

syncAll();
if (sel.a !== first.a || sel.b !== first.b || fromUrl) draw(false);
// Print gives every subject open, then puts them back.
let wasOpen = [];
addEventListener("beforeprint", () => { const ds = [...document.querySelectorAll("#cs-sum details")]; wasOpen = ds.map((d) => d.open); ds.forEach((d) => (d.open = true)); });
addEventListener("afterprint", () => { document.querySelectorAll("#cs-sum details").forEach((d, i) => (d.open = !!wasOpen[i])); syncAll(); });
