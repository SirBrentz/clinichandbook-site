// Pay explorer (sprint: tools, 2026-12-20). The page arrives drawn for registered nurses (tools/tool-pages.mjs, with the same
// model as here); this script redraws it on each pick. Bars and tiles keep their elements, so a change slides them (CSS,
// transform only) instead of rebuilding; reduced motion gets the end state at once.
import { model, usd, esc, barLabel, rangeHtml, indHtml, alsoHtml, toQuery, fromQuery } from "/tool-pay-core.js?v=08aba014";

const D = JSON.parse(document.getElementById("pe-data").textContent);
const $ = (id) => document.getElementById(id);
const form = $("pe-form");
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const base = { role: "registered-nurse", state: "", mode: "none", vs: "", vsRole: "" };
const KEY = "ch:/tools/pay-explorer/";
let sel = { ...base };
try { const saved = JSON.parse(localStorage.getItem(KEY) || "null"); if (saved && !location.search) sel = { ...base, ...saved }; } catch (e) {}
sel = fromQuery(D, location.search, sel);

const tiles = new Map([...document.querySelectorAll(".pe-t")].map((t) => [t.dataset.s, t]));
const cols = new Map([...document.querySelectorAll(".pe-c")].map((c) => [c.dataset.s, c]));
const motion = import("/motion.js?v=196f01ba").catch(() => null);
let lastRole = sel.role, first = true;

const syncForm = () => {
  form.elements.role.value = sel.role;
  form.elements.state.value = sel.state;
  for (const r of form.querySelectorAll('input[name="mode"]')) r.checked = r.value === sel.mode;
  form.elements.vs.value = sel.vs;
  form.elements.vsRole.value = sel.vsRole;
  $("pe-vs").closest(".pe-f").hidden = sel.mode !== "state";
  $("pe-vsRole").closest(".pe-f").hidden = sel.mode !== "role";
  // A role cannot be compared with itself.
  for (const o of form.elements.vsRole.options) o.disabled = o.value === sel.role;
};

const draw = () => {
  const M = model(D, sel);
  const big = $("pe-big"), before = big.textContent;
  $("pe-title").textContent = M.title;
  big.textContent = M.big;
  big.classList.toggle("is-none", M.big === "No figure");
  if (!first && !calm() && before !== M.big && /^\$/.test(M.big) && /^\$/.test(before)) motion.then((m) => m && m.roll(big, before));
  $("pe-label").textContent = M.label;
  const sub = [M.hourly, M.jobs].filter(Boolean).join(". ");
  $("pe-sub").textContent = sub; $("pe-sub").hidden = !sub;

  // Comparison rows: kept by position, so a bar that stays grows or shrinks to its new length.
  const ul = $("pe-rows");
  while (ul.children.length < M.rows.length) { const li = document.createElement("li"); li.innerHTML = '<span class="pe-rn"></span><span class="pe-rb" aria-hidden="true"><i style="transform:scaleX(0)"></i></span><span class="pe-rv"></span>'; ul.append(li); }
  while (ul.children.length > M.rows.length) ul.lastElementChild.remove();
  M.rows.forEach((x, k) => {
    const li = ul.children[k];
    li.className = `pe-r pe-r--${x.on}`;
    li.querySelector(".pe-rn").textContent = x.name;
    li.querySelector(".pe-rv").innerHTML = x.v == null ? "No figure" : x.href ? `<a href="${esc(x.href)}" rel="noopener nofollow" title="${esc(x.src)}">${usd(x.v)}</a>` : usd(x.v);
    requestAnimationFrame(() => (li.querySelector("i").style.transform = `scaleX(${x.w.toFixed(3)})`));
  });
  $("pe-diff").innerHTML = M.diff.map((d) => `<p>${esc(d)}</p>`).join("") + (M.diff.length ? `<p class="pe-note">A difference of two BLS figures, nothing more.</p>` : "");

  for (const [i, s] of D.states.entries()) {
    const t = M.tiles[i], el = tiles.get(s.s);
    el.className = `pe-t pe-b${t.band < 0 ? "x" : t.band}${t.on ? " is-" + t.on : ""}`;
    const c = M.cols[i], col = cols.get(s.s), v = D.v[M.R.slug][i][0];
    col.className = `pe-c pe-k${c.band < 0 ? "x" : c.band}${c.on ? " is-" + c.on : ""}${typeof v === "number" ? "" : " is-none"}${c.lab ? " has-lab lab-" + c.al : ""}`;
    col.querySelector(".pe-cl").textContent = barLabel(D, i, v);
    col.style.setProperty("--i", c.i);
    col.style.setProperty("--v", c.v.toFixed(4));
    col.querySelector(".pe-cv").textContent = typeof v === "number" ? usd(v) : "No figure";
  }
  $("pe-key").innerHTML = M.bands.map(([a, z], k) => `<li><b class="pe-b${k}" aria-hidden="true"></b>${usd(a)} to ${usd(z)}</li>`).join("") + `<li><b class="pe-bx" aria-hidden="true"></b>No BLS figure</li>`;
  $("pe-nat").style.setProperty("--n", M.natV.toFixed(4));
  $("pe-nat").className = `pe-nat is-${M.natSide}`;
  $("pe-nat").querySelector("b").textContent = M.natLabel;
  $("pe-words").textContent = M.words;
  $("pe-natsrc").href = M.R.nat.url;
  $("pe-counts").href = M.R.page + "#what-pay-counts";
  if (M.R.slug !== lastRole || first) {
    $("pe-range").innerHTML = rangeHtml(M.R);
    $("pe-ind").innerHTML = indHtml(M.R);
    $("pe-also").innerHTML = alsoHtml(M.R);
    const go = $("pe-go").querySelector("a");
    go.href = M.R.page; go.textContent = `Open the ${M.R.short.toLowerCase()} career page`;
    lastRole = M.R.slug;
  }
  const q = toQuery(sel);
  if (!first || location.search) history.replaceState(null, "", location.pathname + (q === "?role=registered-nurse" ? "" : q) + location.hash);
  try { localStorage.setItem(KEY, JSON.stringify(sel)); } catch (e) {}
  first = false;
};

form.addEventListener("change", (e) => {
  const n = e.target.name;
  if (n === "role") sel.role = e.target.value;
  if (n === "state") sel.state = e.target.value;
  if (n === "mode") sel.mode = e.target.value;
  if (n === "vs") sel.vs = e.target.value;
  if (n === "vsRole") sel.vsRole = e.target.value;
  if (sel.vsRole === sel.role) sel.vsRole = "";
  syncForm(); draw();
});
form.addEventListener("submit", (e) => e.preventDefault());
form.addEventListener("reset", (e) => { e.preventDefault(); sel = { ...base }; try { localStorage.removeItem(KEY); } catch (er) {} syncForm(); draw(); history.replaceState(null, "", location.pathname); });

// Picking from the pictures: the map and the bars set the state (or the second state, when comparing states).
const pick = (slug) => {
  if (!slug) return;
  if (sel.mode === "state" && sel.state && slug !== sel.state) sel.vs = slug; else sel.state = slug;
  syncForm(); draw();
};
document.querySelector(".pe-tiles").addEventListener("click", (e) => pick(e.target.closest(".pe-t")?.dataset.s));
const plot = document.querySelector(".pe-bars"), read = $("pe-read");
plot.addEventListener("click", (e) => pick(e.target.closest(".pe-c")?.dataset.s));
const hover = (e) => { const c = e.target.closest(".pe-c"); if (!c) return; read.textContent = `${c.querySelector(".pe-cn").textContent}: ${c.querySelector(".pe-cv").textContent}`; };
plot.addEventListener("pointerover", hover);
document.querySelector(".pe-tiles").addEventListener("pointerover", (e) => { const t = e.target.closest(".pe-t"); if (!t) return; const c = cols.get(t.dataset.s); $("pe-mapread").textContent = `${c.querySelector(".pe-cn").textContent}: ${c.querySelector(".pe-cv").textContent}`; });

// Copy a link: the address with the role, state and comparison picked.
const copy = $("pe-copy");
copy.hidden = false;
let copyT = 0;
copy.addEventListener("click", async () => {
  const url = location.origin + location.pathname + toQuery(sel);
  let ok = false;
  try { await navigator.clipboard.writeText(url); ok = true; } catch (e) {
    const ta = document.createElement("textarea"); ta.value = url; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
    try { ok = document.execCommand("copy"); } catch (e2) {}
    ta.remove();
  }
  const l = copy.querySelector(".pe-cpl");
  l.textContent = ok ? "Link copied" : "Copy did not work: use the address bar";
  copy.classList.toggle("is-copied", ok);
  clearTimeout(copyT); copyT = setTimeout(() => { l.textContent = "Copy a link to this view"; copy.classList.remove("is-copied"); }, 1800);
});

syncForm();
draw();
