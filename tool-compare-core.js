// Compare two states, the part with no DOM (sprint: tools, 2026-12-20; tools-polish, 2026-12-20). The build writes the first
// pair with it; the page script redraws with it from /state-lines/<slug>.json. Every line is the state page's own line, word
// for word, with its source, date and quote. A subject with no line says so, and that is never read as permission.

export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fmt = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
export const NONE = "No line on record for this subject. That is not permission and not a prohibition.";
export const nm = (st) => (st.s === "district-of-columbia" ? "D.C." : st.n);
// The subjects every pair shows, even when neither state has a line on them.
const CORE = ["exam", "telehealth_exam", "who_may_inject", "supervision", "ownership"];

// The state's own shape in dots: the fine hex grid of tools/state-shapes.json, the same drawing as the state page's head.
// Each run of dots in a row is one stroked line with round, zero-length dashes one unit apart (one circle per dot).
// Edge dots get class "e", the rest "b"; the page colours them per side (CSS).
export const shape = (st, cls = "cs-shp") => {
  const s = st && st.sh;
  if (!s || !s.d || !s.d.length) return st ? `<span class="${cls} cs-shp--tile" aria-hidden="true">${esc(st.abbr)}</span>` : `<span class="${cls} cs-shp--empty" aria-hidden="true"></span>`;
  const has = new Set();
  for (const [r, c0, n] of s.d) for (let c = c0; c < c0 + n; c++) has.add(r * 1000 + c);
  const edge = (r, c) => { const o = r % 2 ? [0, 1] : [-1, 0]; return [[r, c - 1], [r, c + 1], [r - 1, c + o[0]], [r - 1, c + o[1]], [r + 1, c + o[0]], [r + 1, c + o[1]]].some(([y, x]) => !has.has(y * 1000 + x)); };
  const f = (x) => +x.toFixed(3);
  const p = { e: "", b: "" };
  for (const [r, c0, n] of s.d) {
    let run = null;
    const flush = () => { if (run) p[run.k] += `M${f(run.c + 0.5 + (r % 2) * 0.5)} ${f(r * 0.866 + 0.5)}h${f(run.n - 1 + 0.01)}`; run = null; };
    for (let c = c0; c < c0 + n; c++) { const k = edge(r, c) ? "e" : "b"; if (run && run.k === k) run.n++; else { flush(); run = { k, c, n: 1 }; } }
    flush();
  }
  const W = f(s.c + 1), H = f((s.r - 1) * 0.866 + 1);
  return `<svg class="${cls}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false"><g fill="none" stroke-width=".86" stroke-linecap="round" stroke-dasharray="0 1">${p.e ? `<path class="e" d="${p.e}"/>` : ""}${p.b ? `<path class="b" d="${p.b}"/>` : ""}</g></svg>`;
};

const lineHtml = (st, key, l) => {
  const [text, pick, general, name, title, url, checked, quote] = l;
  return `<li class="cs-l"><p class="cs-t">${esc(text)}${general ? ` <span class="gen-tag">General law</span>` : ""}</p>
<p class="cs-src"><a href="/rules/${st.s}/#l-${key}-${pick}" data-cta="state-page" data-placement="compare-states-line">Line on the ${esc(nm(st))} page</a> <span aria-hidden="true">·</span> Source: <a href="${esc(url)}" rel="noopener nofollow">${esc(name)}</a>, checked ${esc(fmt(checked))}</p>
<details class="cs-q"><summary>Read the quote</summary><blockquote>${esc(quote)}</blockquote>${title ? `<p class="cs-qt">${esc(title)}</p>` : ""}</details></li>`;
};
const cell = (st, key) => {
  if (!st) return `<p class="cs-none">Pick a state.</p>`;
  if (!st.on) return `<p class="cs-none">This site has no lines on record for ${esc(nm(st))} yet. <a href="/rules/${st.s}/">Its boards</a> are listed on its page.</p>`;
  const sub = st.subs[key];
  if (!sub || !sub.l.length) return `<p class="cs-none">${NONE}</p>`;
  return `${sub.note ? `<p class="cs-note">${esc(sub.note)}</p>` : ""}<ol class="cs-lines">${sub.l.map((l) => lineHtml(st, key, l)).join("")}</ol>`;
};
export const count = (st, key) => (st && st.on && st.subs[key] ? st.subs[key].l.length : 0);
const total = (subjects, st) => subjects.reduce((a, [key]) => a + count(st, key), 0);
const rowsOf = (subjects, A, B) => subjects.filter(([key]) => count(A, key) || count(B, key) || CORE.includes(key));

// One side of a subject at a glance: a square per line on record, and the count in words; or the state's status in words.
const glance = (st, key, side) => {
  if (!st) return `<span class="cs-g cs-g--${side} cs-g--pick"><span class="cs-gw">Pick a state</span></span>`;
  const who = `<span class="vh">${esc(nm(st))}: </span>`;
  if (!st.on) return `<span class="cs-g cs-g--${side} cs-g--off">${who}<span class="cs-gw">No lines on record yet</span></span>`;
  const n = count(st, key);
  if (!n) return `<span class="cs-g cs-g--${side} cs-g--none">${who}<span class="cs-gw">Not on record yet</span></span>`;
  return `<span class="cs-g cs-g--${side}">${who}<span class="cs-sq" aria-hidden="true">${"<i></i>".repeat(Math.min(n, 12))}${n > 12 ? "<b>+</b>" : ""}</span><span class="cs-gw">${n} ${n === 1 ? "line" : "lines"} on record</span></span>`;
};

// The two state cards in the picker: shape, name and the totals (the select itself is in the form, built once).
export function side(subjects, st) {
  if (!st) return { shape: shape(null), tot: "No state picked" };
  const subs = subjects.filter(([key]) => count(st, key)).length;
  return { shape: shape(st), tot: st.on ? `${total(subjects, st)} lines on record, in ${subs} ${subs === 1 ? "subject" : "subjects"}` : "No lines on record yet" };
}

// The answer: one row per subject, the two states side by side. A row opens to the lines, word for word, in two columns
// (stacked on a phone, each under its sticky state label). A row with nothing on either side does not open.
export function summary(subjects, A, B) {
  if (!A && !B) return `<div class="cs-empty"><p><strong>Pick two states above.</strong> Each subject then shows both states side by side, and opens to their lines, word for word.</p></div>`;
  const same = A && B && A.s === B.s;
  const head = `<div class="cs-heads" aria-hidden="true"><span></span><span class="cs-hn cs-hn--a">${A ? esc(nm(A)) : "First state"}</span><span class="cs-hn cs-hn--b">${B ? esc(nm(B)) : "Second state"}</span></div>`;
  const rows = rowsOf(subjects, A, B).map(([key, label]) => {
    const a = count(A, key), b = count(B, key);
    const kind = a && b ? "both" : a || b ? "one" : "neither";
    const sum = `<span class="cs-subj">${esc(label)}</span>${glance(A, key, "a")}${glance(B, key, "b")}`;
    if (kind === "neither") return `<div class="cs-row cs-row--neither" id="cs-${key}"><div class="cs-sumrow">${sum}<span class="cs-open cs-open--off">Nothing to read</span></div></div>`;
    const nOpen = [a && `${a} ${nm(A)}`, b && !same && `${b} ${nm(B)}`].filter(Boolean).join(" and ");
    return `<details class="cs-row cs-row--${kind}" id="cs-${key}"><summary class="cs-sumrow">${sum}<span class="cs-open"><span class="cs-ol">Read ${a + (same ? 0 : b) === 1 ? "the line" : "the lines"}</span><span class="vh"> (${esc(nOpen)})</span></span></summary>
<div class="cs-body"><div class="cs-col cs-col--a"><p class="cs-colname">${A ? esc(A.n) : "First state"}</p>${cell(A, key)}</div><div class="cs-col cs-col--b"><p class="cs-colname">${B ? esc(B.n) : "Second state"}</p>${cell(B, key)}</div></div></details>`;
  }).join("");
  const boards = (st) => (st ? `<ul class="cs-boards">${st.boards.map(([n, u]) => `<li><a href="${esc(u)}" rel="noopener nofollow">${esc(n)}</a></li>`).join("")}</ul><p class="cs-page"><a href="/rules/${st.s}/">Every line on the ${esc(nm(st))} page</a></p>` : `<p class="cs-none">Pick a state.</p>`);
  const bn = (st) => (st ? st.boards.length : 0);
  const boardRow = `<details class="cs-row cs-row--boards" id="cs-boards"><summary class="cs-sumrow"><span class="cs-subj">The boards</span>${[[A, "a"], [B, "b"]].map(([st, k]) => (st ? `<span class="cs-g cs-g--${k} cs-g--boards"><span class="vh">${esc(nm(st))}: </span><span class="cs-gw">${bn(st)} ${bn(st) === 1 ? "board" : "boards"} listed</span></span>` : glance(null, "", k))).join("")}<span class="cs-open"><span class="cs-ol">See the boards</span></span></summary>
<div class="cs-body"><div class="cs-col cs-col--a"><p class="cs-colname">${A ? esc(A.n) : "First state"}</p>${boards(A)}</div><div class="cs-col cs-col--b"><p class="cs-colname">${B ? esc(B.n) : "Second state"}</p>${boards(B)}</div></div></details>`;
  const note = same ? `<p class="cs-same">Both sides are ${esc(A.n)}. Pick a different state for one side.</p>` : !A || !B ? `<p class="cs-same">Pick a ${A ? "second" : "first"} state to see the two side by side. Until then, ${esc((A || B).n)} shows alone.</p>` : "";
  return `${note}${head}<div class="cs-grid">${rows}${boardRow}</div>`;
}
