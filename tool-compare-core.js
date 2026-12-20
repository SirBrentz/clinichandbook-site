// Compare two states, the part with no DOM (sprint: tools, 2026-12-20). The build writes the first pair with it; the page
// script redraws with it from /state-lines/<slug>.json. Every line is the state page's own line, word for word, with its
// source, date and quote. A subject with no line says so, and that is never read as permission.

export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fmt = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
const NONE = "No line on record for this subject. That is not permission and not a prohibition.";
export const nm = (st) => (st.s === "district-of-columbia" ? "D.C." : st.n);

// The state's own shape, in the dots of the site's map (us-dots.json).
export const shape = (st, cls = "cs-shape") => {
  const d = st.dots || [];
  if (d.length < 4) return `<span class="${cls} cs-shape--tile" aria-hidden="true">${esc(st.abbr)}</span>`;
  const W = Math.max(...d.map((p) => p[0])), H = Math.max(...d.map((p) => p[1]));
  return `<svg class="${cls}" viewBox="-1 -1 ${(W + 2).toFixed(2)} ${(H + 2).toFixed(2)}" aria-hidden="true" focusable="false">${d.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.82"/>`).join("")}</svg>`;
};

const lineHtml = (st, key, l) => {
  const [text, pick, general, name, title, url, checked, quote] = l;
  return `<li class="cs-l"><p class="cs-t">${esc(text)}${general ? ` <span class="gen-tag">General law</span>` : ""}</p>
<p class="cs-src"><a href="/rules/${st.s}/#l-${key}-${pick}" data-cta="state-page" data-placement="compare-states-line">Line on the ${esc(nm(st))} page</a> <span aria-hidden="true">·</span> Source: <a href="${esc(url)}" rel="noopener nofollow">${esc(name)}</a>, checked ${esc(fmt(checked))}</p>
<details class="cs-q"><summary>Read the quote</summary><blockquote>${esc(quote)}</blockquote>${title ? `<p class="cs-qt">${esc(title)}</p>` : ""}</details></li>`;
};
const cell = (st, key) => {
  if (!st) return `<div class="cs-cell cs-cell--empty"><p class="cs-none">Pick a state.</p></div>`;
  if (!st.on) return `<div class="cs-cell cs-cell--off"><p class="cs-none">This site has no lines on record for ${esc(nm(st))} yet. <a href="/rules/${st.s}/">Its boards</a> are listed on its page.</p></div>`;
  const sub = st.subs[key];
  if (!sub || !sub.l.length) return `<div class="cs-cell cs-cell--none"><p class="cs-none">${NONE}</p></div>`;
  return `<div class="cs-cell">${sub.note ? `<p class="cs-note">${esc(sub.note)}</p>` : ""}<ol class="cs-lines">${sub.l.map((l) => lineHtml(st, key, l)).join("")}</ol></div>`;
};
const count = (st, key) => (st && st.on && st.subs[key] ? st.subs[key].l.length : 0);

// The summary picture: both shapes, then one row per subject with a square per line on record.
export function summary(subjects, A, B) {
  const sq = (n) => (n ? `<span class="cs-sq" aria-hidden="true">${'<i></i>'.repeat(Math.min(n, 12))}</span><span class="cs-n">${n} ${n === 1 ? "line" : "lines"}</span>` : `<span class="cs-n cs-n--0">None on record</span>`);
  const head = (st, k) => `<div class="cs-who cs-who--${k}">${st ? shape(st) : ""}<p class="cs-name">${st ? esc(st.n) : "Pick a state"}</p><p class="cs-tot">${st ? (st.on ? `${subjects.reduce((a, [key]) => a + count(st, key), 0)} lines on record` : "No lines on record yet") : ""}</p></div>`;
  const rows = subjects.filter(([key]) => count(A, key) || count(B, key) || ["exam", "telehealth_exam", "who_may_inject", "supervision", "ownership"].includes(key));
  return `<div class="cs-pair">${head(A, "a")}<span class="cs-vs" aria-hidden="true">and</span>${head(B, "b")}</div>
<table class="cs-sum"><caption class="vh">Lines on record by subject</caption><thead><tr><th scope="col">Subject</th><th scope="col">${A ? esc(nm(A)) : "First state"}</th><th scope="col">${B ? esc(nm(B)) : "Second state"}</th></tr></thead><tbody>${rows.map(([key, label]) => `<tr><th scope="row"><a href="#cs-${key}">${esc(label)}</a></th><td class="cs-a">${sq(count(A, key))}</td><td class="cs-b">${sq(count(B, key))}</td></tr>`).join("")}</tbody></table>`;
}

// The side by side: one block per subject, the two states' lines in two columns.
export function detail(subjects, A, B) {
  const rows = subjects.filter(([key]) => count(A, key) || count(B, key) || ["exam", "telehealth_exam", "who_may_inject", "supervision", "ownership"].includes(key));
  const boards = (st) => (st ? `<div class="cs-cell"><ul class="cs-boards">${st.boards.map(([n, u]) => `<li><a href="${esc(u)}" rel="noopener nofollow">${esc(n)}</a></li>`).join("")}</ul></div>` : cell(null));
  return `<div class="cs-cols cs-heads" aria-hidden="true"><p>${A ? esc(A.n) : ""}</p><p>${B ? esc(B.n) : ""}</p></div>
${rows.map(([key, label]) => `<section class="cs-sub" id="cs-${key}" aria-labelledby="cs-h-${key}"><h3 id="cs-h-${key}">${esc(label)}</h3><div class="cs-cols"><div class="cs-col"><p class="cs-colname">${A ? esc(A.n) : ""}</p>${cell(A, key)}</div><div class="cs-col"><p class="cs-colname">${B ? esc(B.n) : ""}</p>${cell(B, key)}</div></div></section>`).join("")}
<section class="cs-sub" id="cs-boards" aria-labelledby="cs-h-boards"><h3 id="cs-h-boards">The boards</h3><div class="cs-cols"><div class="cs-col"><p class="cs-colname">${A ? esc(A.n) : ""}</p>${boards(A)}</div><div class="cs-col"><p class="cs-colname">${B ? esc(B.n) : ""}</p>${boards(B)}</div></div></section>`;
}
