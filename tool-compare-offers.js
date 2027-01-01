// Compare offers (2026-12-31). Everything typed stays in this browser: no form is sent, nothing goes in the address, and no
// field that is typed in has a name. The address may carry #membership or #program, which only picks the kind of offer.
import { MODES, rowsOf, nameOf, readNum, usd, isEmpty, sum, verdict, questions, message, figure, plain, boardHtml, tableHtml, escHtml as H, EXAMPLE } from "/tool-offer-core.js?v=c1b1300d";

const $ = (id) => document.getElementById(id);
const KEY = "ch:/tools/compare-offers/";
const KINDS = Object.keys(MODES);
const blank = () => Object.fromEntries(KINDS.map((m) => [m, [{}, {}]]));
let all = blank(), mode = "treatment", example = false, drawn = "treatment";
const tidy = (o, m) => { const r = {}; if (o && typeof o === "object") for (const k of ["name", ...rowsOf(m).map(([k]) => k)]) if (typeof o[k] === "string") r[k] = o[k].slice(0, 160); return r; };
const load = (raw) => { all = blank(); try { const s = JSON.parse(raw || "null"); if (s?.all) { for (const m of KINDS) if (Array.isArray(s.all[m]) && s.all[m].length > 1) all[m] = s.all[m].slice(0, 3).map((o) => tidy(o, m)); return s.mode; } } catch (e) {} };
try { const m = load(localStorage.getItem(KEY)); if (KINDS.includes(m)) mode = m; } catch (e) {}
const fromHash = () => { const h = location.hash.slice(1); return KINDS.includes(h) ? h : null; };
mode = fromHash() || mode;
const offers = () => (example ? EXAMPLE[mode] : all[mode]);
const any = () => KINDS.some((m) => all[m].some((o) => !isEmpty(m, o) || (o.name || "").trim()));
const save = () => { if (example) return; try { if (any()) localStorage.setItem(KEY, JSON.stringify({ mode, all })); else localStorage.removeItem(KEY); } catch (e) {} };

const board = $("of-board"), rows = $("of-rows"), fit = (t) => { t.style.height = "auto"; t.style.height = t.scrollHeight + 2 + "px"; }, fitAll = () => board.querySelectorAll("textarea").forEach(fit);
const unreadable = (el) => el.inputMode === "decimal" && Number.isNaN(readNum(el.value));
const flag = (el) => {
  const bad = unreadable(el), c = el.parentElement; let p = c.querySelector(".of-bad");
  if (bad) el.setAttribute("aria-invalid", "true"); else el.removeAttribute("aria-invalid");
  if (bad && !p) { p = document.createElement("p"); p.className = "of-bad"; p.textContent = "Numbers only"; c.append(p); } else if (!bad) p?.remove();
};

// The whole board again: a new kind of offer, one more column, the example, a clear.
const drawBoard = (openMore) => {
  const list = offers(), n = list.length;
  if (drawn !== mode) { rows.innerHTML = boardHtml(mode, n); drawn = mode; $("of-more").addEventListener("toggle", fitAll); }
  board.style.setProperty("--n", n);
  board.classList.toggle("is-three", n === 3);
  for (const c of board.querySelectorAll("[data-col]")) c.hidden = +c.dataset.col >= n;
  for (const el of board.querySelectorAll("[data-k]")) { const o = list[+el.dataset.i]; el.value = o?.[el.dataset.k] ?? ""; if (el.tagName === "SELECT") el.disabled = example; else el.readOnly = example; flag(el); }
  for (const r of document.querySelectorAll("input[data-kind]")) r.checked = r.value === mode;
  $("of-more").open = openMore ?? list.some((o) => MODES[mode].groups.slice(2).some(([, , g]) => g.some(([k]) => o[k])));
  fitAll();
  $("of-exbar").hidden = !example; $("of-example").hidden = example; board.classList.toggle("is-example", example);
  $("of-add").hidden = example || n === 3; $("of-less").hidden = example || n !== 3; $("of-clear").hidden = example;
  drawResult();
};

// One bar per offer on one scale: the price, the costs on top, and an open end for each offer with a cost nobody stated.
const bar = (x, max) => {
  if (x.s.total === null) return "";
  const off = -x.s.lines.reduce((a, [, c]) => a + Math.min(0, c || 0), 0), base = Math.max(0, (x.s.lines[0][1] || 0) - off);
  return `<div class="of-bar" aria-hidden="true"><i class="of-b1" style="--w:${(base / max).toFixed(4)}"></i><i class="of-b2" style="--w:${((x.s.total - base) / max).toFixed(4)}"></i>${x.s.missing.length ? '<i class="of-b3"></i>' : ""}</div>`;
};
const sub = (s, M) => s.total === null ? s.why[0].toUpperCase() + s.why.slice(1) + "." : s.missing.length ? `Known so far, not complete: ${s.missing.length} ${s.missing.length === 1 ? "cost" : "costs"} not stated.` : `${M.total}, every cost stated.`;
const card = (x, M, max, open) => `<section class="of-card" aria-labelledby="of-cn-${x.i}"><h3 id="of-cn-${x.i}">${H(x.n)}</h3><p class="of-fig${x.s.total === null ? " is-none" : ""}">${figure(x.s)}</p><p class="of-sub">${H(sub(x.s, M))}</p>${bar(x, max)}${x.s.total === null ? "" : `<details class="of-sum" data-sum="${x.i}"${open ? " open" : ""}><summary>The sum</summary><dl>${x.s.lines.map(([l, c]) => `<div${c === null ? ' class="is-open"' : ""}><dt>${H(l)}</dt><dd>${c === null ? "Not stated" : c < 0 ? "-" + usd(-c) : usd(c)}</dd></div>`).join("")}<div class="of-tot"><dt>${x.s.missing.length ? "So far" : M.total}</dt><dd>${usd(x.s.total)}</dd></div></dl></details>`}${x.s.notes.map((t) => `<p class="of-note">${H(t)}</p>`).join("")}</section>`;
const ask = (x) => { const q = questions(mode, x.o); return `<section class="of-q" aria-labelledby="of-qn-${x.i}"><h3 id="of-qn-${x.i}">${H(x.n)} <span>${q.length} ${q.length === 1 ? "question" : "questions"}</span></h3><ol>${q.map((t) => `<li>${H(t)}</li>`).join("")}</ol><button class="btn btn--line" type="button" data-ask="${x.i}" data-cta="offers-copy-questions" data-placement="compare-offers"><span>Copy these questions</span></button></section>`; };
// On a phone the sums sit under the board, so the calculators' slim bar leads there while the board is on screen.
const peek = document.createElement("button");
peek.type = "button"; peek.className = "calc-peek"; peek.dataset.cta = "offers-result"; peek.dataset.placement = "compare-offers";
peek.innerHTML = '<span class="cp-k">Result</span> <span class="cp-v"></span> <span class="cp-l">and the sum</span><svg viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M6 2v8M2.5 6.5L6 10l3.5-3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
document.body.append(peek);
let boardIn = false, outIn = false, filled = false;
const showPeek = () => peek.classList.toggle("is-in", filled && boardIn && !outIn && matchMedia("(max-width: 899px)").matches);
new IntersectionObserver((es) => { boardIn = es.at(-1).isIntersecting; showPeek(); }, { rootMargin: "0px 0px -80px 0px" }).observe(board);
new IntersectionObserver((es) => { outIn = es.at(-1).isIntersecting; showPeek(); }, { rootMargin: "0px 0px -120px 0px" }).observe($("of-out"));
addEventListener("resize", () => showPeek());
peek.addEventListener("click", () => { $("of-out").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); $("of-oh").focus({ preventScroll: true }); });
let sayT = 0, said = "";
const drawResult = () => {
  const list = offers(), M = MODES[mode];
  const on = list.map((o, i) => ({ o, i, n: nameOf(o, i), s: sum(mode, o) })).filter((x) => !isEmpty(mode, x.o));
  list.forEach((o, i) => { $(`of-t-${i}`).textContent = isEmpty(mode, o) ? "" : figure(sum(mode, o)); });
  $("of-empty").hidden = on.length > 0;
  for (const id of ["of-res", "of-ask", "of-take"]) $(id).hidden = !on.length;
  const shut = new Set([...document.querySelectorAll(".of-sum:not([open])")].map((d) => +d.dataset.sum)), max = Math.max(...on.map((x) => x.s.total || 0), 1);
  $("of-cards").innerHTML = on.map((x) => card(x, M, max, !shut.has(x.i))).join("");
  $("of-qs").innerHTML = on.map(ask).join("");
  $("of-key").hidden = !on.some((x) => x.s.total !== null);
  // "Everything quoted" needs no number.
  if (mode === "treatment") list.forEach((o, i) => { board.querySelector(`[data-k="n"][data-i="${i}"]`).placeholder = o.basis === "whole" ? "Not needed" : "Not stated"; });
  const v = verdict(mode, list), nq = on.reduce((a, x) => a + questions(mode, x.o).length, 0);
  filled = on.length > 0; peek.querySelector(".cp-v").textContent = `${nq} ${nq === 1 ? "question" : "questions"}`; showPeek();
  $("of-verdict").textContent = v;
  $("of-print").innerHTML = on.length ? tableHtml(mode, list) + `<p>${H(v)}</p>` + on.map((x) => `<h3>Ask ${H(x.n)}</h3><ol>${questions(mode, x.o).map((t) => `<li>${H(t)}</li>`).join("")}</ol>`).join("") : "";
  clearTimeout(sayT);
  sayT = setTimeout(() => { const t = (on.map((x) => `${x.n}: ${figure(x.s)}.`).join(" ") + " " + v).trim(); if (t !== said) $("of-status").textContent = said = t; }, 900);
};

board.addEventListener("input", (e) => {
  const el = e.target, k = el.dataset?.k;
  if (!k || example) return;
  const o = all[mode][+el.dataset.i];
  if (el.value.trim()) o[k] = el.value; else delete o[k];
  if (el.tagName === "TEXTAREA") fit(el);
  if (el.hasAttribute("aria-invalid") && !unreadable(el)) flag(el);
  save(); drawResult();
});
board.addEventListener("change", (e) => { if (e.target.dataset?.k) flag(e.target); });
// Enter goes down the same offer: there is no form to send.
board.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || e.isComposing || !e.target.matches("input[data-k], textarea[data-k]")) return;
  e.preventDefault();
  const f = [...board.querySelectorAll("[data-k]")].filter((x) => x.offsetParent && x.dataset.i === e.target.dataset.i);
  f[f.indexOf(e.target) + 1]?.focus();
});
for (const r of document.querySelectorAll("input[data-kind]")) r.addEventListener("change", () => { mode = r.value; if (location.hash) history.replaceState(null, "", location.pathname + location.search); save(); drawBoard(); });
addEventListener("hashchange", () => { const h = fromHash(); if (h && h !== mode) { mode = h; drawBoard(); } });
$("of-example").addEventListener("click", () => { example = true; drawBoard(true); $("of-exit").focus({ preventScroll: true }); });
$("of-exit").addEventListener("click", () => { example = false; drawBoard(); board.querySelector('[data-k="price"]').focus({ preventScroll: true }); });
$("of-add").addEventListener("click", () => { all[mode].push({}); save(); drawBoard($("of-more").open); $("of-n-2").focus(); });
$("of-less").addEventListener("click", () => { all[mode].pop(); save(); drawBoard($("of-more").open); $("of-add").focus(); });
// Clear asks once, in place: the second press within four seconds does it.
let armed = 0;
const clearBtn = $("of-clear"), calm = () => { armed = 0; clearBtn.textContent = "Clear all"; };
clearBtn.addEventListener("click", () => {
  if (!armed && any()) { clearBtn.textContent = "Press again to clear"; armed = setTimeout(calm, 4000); return; }
  clearTimeout(armed); calm(); all = blank(); save(); drawBoard(false); clearTimeout(sayT); said = ""; $("of-status").textContent = "Cleared.";
});

const copy = async (text, btn) => {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
    const ta = document.createElement("textarea"); ta.value = text; ta.readOnly = true; ta.style.cssText = "position:fixed;opacity:0"; document.body.append(ta); ta.select();
    try { ok = document.execCommand("copy"); } catch (e2) {}
    ta.remove(); btn.focus({ preventScroll: true });
  }
  const s = btn.querySelector("span"), was = btn.dataset.was || (btn.dataset.was = s.textContent);
  s.textContent = ok ? "Copied" : "Copy did not work"; said = "";
  $("of-status").textContent = ok ? "Copied." : "Copy did not work in this browser.";
  clearTimeout(btn._t); btn._t = setTimeout(() => { s.textContent = was; }, 1800);
};
$("of-qs").addEventListener("click", (e) => { const b = e.target.closest("[data-ask]"); if (b) copy(message(questions(mode, offers()[+b.dataset.ask])), b); });
$("of-copy").addEventListener("click", (e) => copy(plain(mode, offers()), e.currentTarget));
$("of-printb").addEventListener("click", () => window.print());
addEventListener("resize", fitAll);
$("of-more").addEventListener("toggle", fitAll);
// Another tab of this page writes the same record: show the newer one.
addEventListener("storage", (e) => { if (e.key === KEY && !example) { load(e.newValue); drawBoard($("of-more").open); } });
drawBoard();
