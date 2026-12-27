// Site search. Loaded on first use; the index (/search.json, written by the build) is fetched once, when first needed.
// Ranking: an alias or title that matches the whole query first, then prefix matches, then words found anywhere.
// A one-letter typo in a word of four letters or more still matches. Nothing typed here leaves the browser.

const norm = (s) => String(s).toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

let idx = null;
const load = () => (idx ||= fetch("/search.json", { cache: "no-cache" }).then((r) => r.json()).then((d) => {
  const pages = d.p.map(([t, s, desc, u, k, h, w], i) => {
    const nt = norm(t), nk = k ? k.split("|").map(norm) : [], nh = h ? h.split("|").map(norm) : [];
    return { i, t, s, d: desc, u, nt, nk, nd: norm(desc), words: [...new Set((nt + " " + nk.join(" ")).split(" ").filter(Boolean))], hw: new Set(nh.join(" ").split(" ").filter(Boolean)), bw: new Set((w || "").split(" ").filter(Boolean)) };
  });
  const alias = {};
  for (const [k, urls] of Object.entries(d.a)) alias[norm(k)] = urls;
  // States: section 0 pages, by name ("new york") and by code ("NY", matched only as typed in capitals).
  const states = new Map(), codes = new Map();
  for (const p of pages) if (p.s === 0) { states.set(p.nt, p); for (const k of p.nk) if (k.length === 2) codes.set(k, p); }
  return { S: d.s, pages, alias, states, codes };
}));

// Words that carry no meaning in a question ("can a medical assistant inject"). Dropped unless the query is only these.
const STOP = new Set(["can", "a", "an", "the", "is", "are", "who", "what", "do", "does", "i", "my", "how", "much", "to", "in", "for", "of", "it", "be", "may", "me", "we", "our", "you", "your", "allowed", "need"]);
// Words that point at one by-subject page (/rules/<subject>/). "who can" and "who may" point at who may inject, weakly.
const SUBJECT = { inject: "who-may-inject", injector: "who-may-inject", injectors: "who-may-inject", injection: "who-may-inject", injections: "who-may-inject", botox: "who-may-inject", tox: "who-may-inject", filler: "who-may-inject", fillers: "who-may-inject", own: "ownership", owner: "ownership", owners: "ownership", ownership: "ownership", supervise: "supervision", supervision: "supervision", supervising: "supervision", delegate: "supervision", delegation: "supervision" };
// Two-letter codes that are also role short forms here ("MA inject botox": a medical assistant) or everyday words in
// capitals ("IN", "OR", "OK") never count as a state.
const NOT_CODES = new Set(["ma", "pa", "in", "or", "me", "ok", "hi"]);
// A state named in the query: its page goes first, and the state's words leave the query so they do not have to match.
const findState = (X, raw) => {
  const all = norm(raw).split(" ").filter(Boolean);
  for (let i = 0; i < all.length; i++) for (const n of [3, 2, 1]) {
    const name = all.slice(i, i + n).join(" ");
    if (n <= all.length - i && X.states.has(name)) return { p: X.states.get(name), rest: [...all.slice(0, i), ...all.slice(i + n)].join(" ") };
  }
  for (const m of String(raw).matchAll(/(?<![A-Za-z])([A-Z]{2})(?![A-Za-z])/g)) {
    const c = m[1].toLowerCase();
    if (!NOT_CODES.has(c) && X.codes.has(c)) return { p: X.codes.get(c), rest: norm(String(raw).slice(0, m.index) + " " + String(raw).slice(m.index + 2)) };
  }
  return null;
};
const terms = (raw) => { const all = norm(raw).split(" ").filter(Boolean); const kept = all.filter((t) => !STOP.has(t)); return kept.length ? kept : all; };

// True when a and b differ by at most one letter (added, dropped, changed, or two neighbours swapped).
const edit1 = (a, b) => {
  if (a === b) return true;
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  if (la === lb) {
    const d = [];
    for (let i = 0; i < la && d.length < 3; i++) if (a[i] !== b[i]) d.push(i);
    return d.length === 1 || (d.length === 2 && d[1] === d[0] + 1 && a[d[0]] === b[d[1]] && a[d[1]] === b[d[0]]);
  }
  const [s, l] = la < lb ? [a, b] : [b, a];
  let i = 0;
  while (i < s.length && s[i] === l[i]) i++;
  return s.slice(i) === l.slice(i + 1);
};

export function search(X, raw) {
  if (!norm(raw)) return [];
  const st = X.states ? findState(X, raw) : null;
  // The rest of the query searches everything but the other states' pages.
  if (st && st.rest) { const rs = search({ ...X, states: null }, st.rest).filter((p) => p.s !== 0); return [st.p, ...rs].slice(0, 12); }
  const full = norm(raw);
  const toks = terms(raw);
  const q = toks.join(" ");
  let alias = X.alias[full] || X.alias[q];
  let fuzzy = false;
  if (!alias && q.length >= 4) { const k = Object.keys(X.alias).find((a) => a.length >= 4 && edit1(a, q)); if (k) { alias = X.alias[k]; fuzzy = true; } }
  // No alias for the whole query: aliases for its parts ("medical assistant" + "inject"), longest first, not overlapping.
  const parts = [];
  if (!alias && toks.length > 1) {
    const used = new Array(toks.length).fill(false);
    for (let n = toks.length - 1; n >= 1; n--) for (let i = 0; i + n <= toks.length; i++) {
      if (used.slice(i, i + n).some(Boolean)) continue;
      const urls = X.alias[toks.slice(i, i + n).join(" ")];
      if (urls) { parts.push({ urls, from: i, to: i + n }); used.fill(true, i, i + n); }
    }
  }
  const res = [];
  for (const p of X.pages) {
    let sc = 0;
    if (alias) { const k = alias.indexOf(p.u); if (k >= 0) sc = (fuzzy ? 800 : 1000) - k * 10; }
    if (p.nt === q) sc = Math.max(sc, 950);
    else if (p.nk.includes(q)) sc = Math.max(sc, 900);
    // A title that starts with the query comes before a subject or keyword match ("botox cos": the Botox Cosmetic sheet);
    // the closer the word it completes, the higher ("bot": Botox before Botulinum).
    else if (q.length > 2 && p.nt.startsWith(q)) { const e = p.nt.indexOf(" ", q.length); sc = Math.max(sc, 920 + Math.max(0, 20 - ((e < 0 ? p.nt.length : e) - q.length))); }
    else if (q.length > 2 && p.nk.some((k) => k.startsWith(q))) sc = Math.max(sc, 650);
    if (!sc) {
      // Each word must be found: in the title or keywords first (worth most), then headings, then body words.
      let part = 0;
      const covered = new Set();
      for (const x of parts) { const k = x.urls.indexOf(p.u); if (k >= 0) { part += 400 - k * 10; for (let i = x.from; i < x.to; i++) covered.add(i); } }
      let tot = 0, ok = true;
      toks.forEach((t, i) => {
        let s = 0;
        if (p.words.includes(t)) s = 120;
        else if (t.length > 2 && p.words.some((w) => w.startsWith(t))) s = 90;
        else if (t.length > 2 && p.nt.includes(t)) s = 60;
        else if (t.length > 2 && p.nk.some((k) => k.includes(t))) s = 50;
        else if (p.hw.has(t) || (t.length > 3 && [...p.hw].some((w) => w.startsWith(t)))) s = 35;
        else if (p.bw.has(t)) s = 25;
        else if (t.length > 3 && p.nd.includes(t)) s = 20;
        else if (t.length > 3 && p.words.some((w) => w.length > 3 && edit1(w, t))) s = 40;
        if (!s && !covered.has(i)) ok = false;
        tot += s;
      });
      sc = part + (ok ? tot : 0);
    }
    // A subject word in a question ("can a nurse own a medspa", "who can do botox") lifts its by-subject page. A lone
    // word ("botox") does not: it still finds its own page first.
    const subj = p.u.match(/^\/rules\/([a-z-]+)\/$/)?.[1];
    if (subj && p.s === 1) {
      const subs = toks.map((t) => SUBJECT[t]).filter(Boolean), who = /\bwho (can|may)\b/.test(full);
      if (subs.includes(subj) && (toks.length > 1 || who)) sc = Math.max(sc, 600) + 300;
      else if (subj === "who-may-inject" && who && !subs.length) sc = Math.max(sc, 500) + 200;
    }
    // A whole question with its own alias goes to the page the alias names first; the lift never puts another page above it.
    if (X.alias[full] && toks.length > 1 && alias[0] !== p.u && X.pages.some((x) => x.u === alias[0])) sc = Math.min(sc, 995);
    // A bare state name ("texas"): after the state page come the by-subject pages that have a line for it (each state
    // with a line is a heading there), before any page that only mentions the state in passing.
    if (p.s === 1 && /^\/rules\/[a-z-]+\/$/.test(p.u) && X.states?.has(q) && q.split(" ").every((w) => p.hw.has(w))) sc = Math.max(sc, 600);
    // Course modules and the "More" pages yield to the main page on the same subject.
    if (sc) res.push({ p, sc: sc * (p.s === 3 && /course\)$/.test(p.t) ? 0.8 : p.s === X.S.length - 1 ? 0.9 : 1) });
  }
  res.sort((a, b) => b.sc - a.sc || a.p.t.length - b.p.t.length);
  // Results show grouped by section, so a weak match (a word in the body only) would sit beside the best answer of its
  // section ("botox": a glossary entry that mentions it, next to the toxin products entry). When three or more pages
  // match strongly, the weak ones are left out.
  const strong = res.filter((r) => r.sc >= 500).length;
  const kept = strong >= 3 ? res.filter((r) => r.sc >= 100) : res;
  const top = kept.slice(0, 12).map((r) => r.p);
  // Modules of one course keep their course order (1, 2, 3), in the places the ranking gave that course.
  const course = (p) => p.u.match(/^\/training\/tracks\/([^/]+)\/[^/]+\/$/)?.[1];
  const byCourse = {};
  top.forEach((p, i) => { const c = course(p); if (c) (byCourse[c] ||= []).push(i); });
  for (const slots of Object.values(byCourse)) { const ps = slots.map((i) => top[i]).sort((a, b) => a.i - b.i); slots.forEach((i, k) => { top[i] = ps[k]; }); }
  return top;
}

const mark = (text, raw) => {
  const toks = terms(raw).filter((t) => t.length > 1).sort((a, b) => b.length - a.length);
  if (!toks.length) return esc(text);
  const re = new RegExp(`\\b(${toks.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return esc(text).replace(re, "<mark>$1</mark>");
};

const SUGGEST = ["Ozempic", "Botox", "Texas", "Good faith exam", "Who may inject", "HIPAA"];
const SECTIONS = [["/rules/", "Rules by state"], ["/training/", "Training"], ["/guides/", "Guides"], ["/glossary/", "Glossary"], ["/tools/", "Tools"], ["/careers/", "Careers"]];

// One search box: an input and a results list. Used by the header search and by the 404 page.
// opts: suggest(X) groups before typing; none(X, raw) closest matches when nothing is found; live (count announcer);
// icon(groupName) a small mark per group; calm (no row entrance animation); onDraw() after the list changes; wait (ms).
function wire(input, list, hl, empty, onGo, opts = {}) {
  let active = -1, opts_ = [], seq = 0, liveT = 0, t = 0;
  const pool = new Map();
  const say = (msg) => { if (!opts.live) return; clearTimeout(liveT); liveT = setTimeout(() => { opts.live.textContent = msg; }, 350); };
  const setActive = (i, scroll = true) => {
    opts_.forEach((o) => o.firstChild.setAttribute("aria-selected", "false"));
    active = opts_.length ? (i + opts_.length) % opts_.length : -1;
    if (active < 0) { input.removeAttribute("aria-activedescendant"); hl.classList.remove("is-on"); return; }
    const o = opts_[active];
    o.firstChild.setAttribute("aria-selected", "true");
    input.setAttribute("aria-activedescendant", o.firstChild.id);
    hl.style.transform = `translateY(${o.offsetTop}px)`;
    hl.style.height = o.offsetHeight + "px";
    if (!hl.classList.contains("is-on")) { hl.style.transition = "none"; void hl.offsetWidth; hl.style.transition = ""; hl.classList.add("is-on"); }
    if (scroll) o.scrollIntoView({ block: "nearest" });
  };
  // Rows are kept by address and reused, so typing changes text in place instead of rebuilding the list (no flash).
  const draw = (groups, raw, pre) => {
    const nodes = [];
    opts_ = [];
    let n = 0;
    for (const g of groups) {
      let h = pool.get("h:" + g.h);
      if (!h) { h = document.createElement("li"); h.className = "sr-h"; h.setAttribute("role", "presentation"); h.innerHTML = (opts.icon ? opts.icon(g.h) : "") + `<span>${esc(g.h)}</span>`; pool.set("h:" + g.h, h); }
      nodes.push(h);
      for (const p of g.ps) {
        let li = pool.get("o:" + p.u);
        if (!li) { li = document.createElement("li"); li.className = "sr-o"; li.setAttribute("role", "none"); pool.set("o:" + p.u, li); }
        const html = `<a href="${esc(p.u)}" id="${list.id}-${n}" role="option" aria-selected="false" tabindex="-1"><span class="sr-t">${raw ? mark(p.t, raw) : esc(p.t)}</span>${p.d ? `<span class="sr-d">${esc(p.d)}</span>` : ""}</a>`;
        if (li._h !== html) { li.innerHTML = html; li._h = html; }
        li.style.setProperty("--n", String(Math.min(n, 9)));
        nodes.push(li);
        opts_.push(li);
        n++;
      }
    }
    list.replaceChildren(...nodes);
    if (!opts.calm) { list.classList.remove("is-in"); void list.offsetWidth; list.classList.add("is-in"); }
    active = -1;
    if (pre) setActive(0, false); else { hl.classList.remove("is-on"); input.removeAttribute("aria-activedescendant"); }
  };
  const render = async () => {
    const me = ++seq, raw = input.value;
    const X = await load();
    if (me !== seq) return;
    if (!norm(raw)) {
      const sg = opts.suggest ? opts.suggest(X) : null;
      if (sg && sg.length) { empty.hidden = true; draw(sg, "", false); say(`${opts_.length} suggestions`); opts.onDraw?.(); return; }
      draw([], "", false);
      empty.hidden = false;
      empty.innerHTML = `<span class="sr-k">Try</span>${SUGGEST.map((s) => `<button type="button" class="sr-try">${esc(s)}</button>`).join("")}`;
      opts.onDraw?.();
      return;
    }
    const rs = search(X, raw);
    if (!rs.length) {
      const near = opts.none ? opts.none(X, raw) : null;
      draw(near ? near.groups : [], "", false);
      empty.hidden = false;
      empty.innerHTML = near ? near.html : `<span class="sr-none">Nothing found for “${esc(raw.trim())}”. Try a section:</span>${SECTIONS.map(([h, l]) => `<a class="sr-try" href="${h}">${l}</a>`).join("")}`;
      say("No results");
      opts.onDraw?.();
      return;
    }
    empty.hidden = true;
    const groups = [];
    for (const p of rs) { let g = groups.find((x) => x.s === p.s); if (!g) groups.push((g = { s: p.s, h: X.S[p.s], ps: [] })); g.ps.push(p); }
    draw(groups, raw, true);
    say(`${rs.length} ${rs.length === 1 ? "result" : "results"}`);
    opts.onDraw?.();
  };
  // A short wait while typing (about one frame or two), so fast typing does not redraw on every key.
  input.addEventListener("input", () => { clearTimeout(t); if (opts.wait) t = setTimeout(render, opts.wait); else render(); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { if (opts_.length) { e.preventDefault(); setActive(active < 0 && e.key === "ArrowDown" ? 0 : active + (e.key === "ArrowDown" ? 1 : -1)); } }
    else if (e.key === "Enter") { const a = opts_[active]?.querySelector("a"); e.preventDefault(); if (a) { onGo?.(); location.href = a.href; } }
  });
  list.addEventListener("pointermove", (e) => { const o = e.target.closest(".sr-o"); if (o && opts_.indexOf(o) !== active) setActive(opts_.indexOf(o), false); });
  list.addEventListener("click", (e) => { if (e.target.closest("a")) onGo?.(); });
  empty.addEventListener("click", (e) => { const b = e.target.closest("button.sr-try"); if (b) { input.value = b.textContent; render(); input.focus(); } });
  empty.addEventListener("change", (e) => { const sel = e.target.closest("select[data-go]"); if (sel && sel.value) { onGo?.(); location.href = sel.value; } });
  return render;
}

const ICON = `<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="7" cy="7" r="4.6" stroke="currentColor" stroke-width="1.6"/><path d="M10.4 10.4L14 14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;
const box = (id) => `<div class="srch-bar">${ICON}<input type="search" id="${id}-q" role="combobox" aria-expanded="true" aria-controls="${id}-list" aria-autocomplete="list" aria-label="Search the site" placeholder="Search rules, training, terms" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go"></div>
<div class="srch-body"><span class="sr-hl" aria-hidden="true"></span><ul class="sr-list" id="${id}-list" role="listbox" aria-label="Results"></ul><p class="sr-empty"></p></div>`;

// Header search: the field in the bar widens in place; results drop down attached to it. No dialog, no dimmed page.
// Before typing: the reader's recent pages (when there are any), then places most people want.
const PLACES = [["/rules/who-may-inject/", "Who may inject, by state"], ["/tools/state-rules-by-role/", "State rules by role"], ["/training/", "Free courses by role"], ["/guides/how-to-become-a-nurse-injector/", "How to become a nurse injector"]];
const suggest = (X) => {
  const byU = new Map(X.pages.map((p) => [p.u, p]));
  const pick = (u, t) => { const p = byU.get(u); return p ? { u, t: t || p.t, d: p.d } : null; };
  let st = null;
  try { st = JSON.parse(localStorage.getItem("ch:/tools/launch-planner/") || "{}").form?.state; } catch (e) {}
  const mine = st && /^[a-z-]+$/.test(st) ? pick(`/rules/${st}/`, `${byU.get(`/rules/${st}/`)?.t || ""} rules`) : null;
  const top = [mine || pick("/rules/", "Your state's rules"), ...PLACES.map(([u, t]) => pick(u, t))].filter(Boolean);
  let seen = [];
  try { seen = JSON.parse(localStorage.getItem("ch:visited") || "[]"); } catch (e) {}
  const here = location.pathname;
  const recent = seen.slice().reverse().filter((u) => u !== here && u !== "/" && !top.some((x) => x.u === u)).map((u) => pick(u)).filter(Boolean).slice(0, 3);
  return [...(recent.length ? [{ h: "Recent", ps: recent }] : []), { h: "Popular", ps: top }];
};
// Nothing found: the closest titles (the longest word, shortened until something matches) and a state picker.
const none = (X, raw) => {
  const words = terms(raw).sort((a, b) => b.length - a.length);
  let near = [];
  for (const w of words) {
    for (let k = w.length - 1; k >= 3 && !near.length; k--) near = search(X, w.slice(0, k)).slice(0, 4);
    if (near.length) break;
  }
  const states = X.pages.filter((p) => p.s === 0).sort((a, b) => a.t.localeCompare(b.t));
  const html = `<p class="sr-none">Nothing found for “${esc(raw.trim())}”.${near.length ? " Closest matches above." : ""}</p><label class="sr-state"><span>Or open a state's rules</span><select data-go><option value="">Choose a state</option>${states.map((p) => `<option value="${esc(p.u)}">${esc(p.t)}</option>`).join("")}</select></label>`;
  return { groups: near.length ? [{ h: "Closest matches", ps: near }] : [], html };
};
// One line icon per group, from the site's icon set (ICO in build.mjs).
const MARKS = {
  "Recent": "M12 20.2a8.2 8.2 0 1 0 0-16.4 8.2 8.2 0 0 0 0 16.4zM12 7.5V12l3 2",
  "Popular": "M12 14.5a5.3 5.3 0 1 0 0-10.6 5.3 5.3 0 0 0 0 10.6zM8.8 13.5L7.5 20.5l4.5-2.3 4.5 2.3-1.3-7",
  "States": "M12 20.5s6.5-5.7 6.5-10.5a6.5 6.5 0 0 0-13 0c0 4.8 6.5 10.5 6.5 10.5zM12 12.3a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z",
  "Rules": "M4 20h16M5.5 17v-6M10 17v-6M14 17v-6M18.5 17v-6M3.5 8.5L12 4l8.5 4.5z",
  "Training": "M12 11.5a3.7 3.7 0 1 0 0-7.4 3.7 3.7 0 0 0 0 7.4zM5 20c.6-3.7 3.3-5.5 7-5.5s6.4 1.8 7 5.5",
  "Courses": "M12 20.2a8.2 8.2 0 1 0 0-16.4 8.2 8.2 0 0 0 0 16.4zM8.5 12.2l2.5 2.5 4.7-5",
  "Guides": "M7 3.8h6.5L18 8.3v10.2a1.7 1.7 0 0 1-1.7 1.7H7.7A1.7 1.7 0 0 1 6 18.5V5.5A1.7 1.7 0 0 1 7.7 3.8M13.3 3.9v4.6h4.6M9 12.5h6M9 16h4",
  "Glossary": "M6 5h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-6l-4.5 3.5V16H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM8.5 9h7M8.5 12h4.5",
  "Careers": "M9 11a3.2 3.2 0 1 0 0-6.4A3.2 3.2 0 0 0 9 11zM3 19c.5-3.2 2.8-4.8 6-4.8s5.5 1.6 6 4.8M15.5 5a3.2 3.2 0 0 1 0 5.8M17.5 14.5c2 .6 3.2 2.1 3.5 4.5",
  "Tools": "M4 16.5L16.5 4 20 7.5 7.5 20zM8 12.5l1.8 1.8M11 9.5l1.8 1.8M14 6.5l1.8 1.8",
  "More": "M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01",
  "Closest matches": "M12 20.2a8.2 8.2 0 1 0 0-16.4 8.2 8.2 0 0 0 0 16.4zM12 11.5v4.7M12 8v.01" };
const icon = (name) => `<svg class="sr-m li" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${MARKS[name] || MARKS.More}"/></svg>`;

let hs = null;
export function header(root, { nav, from, phone, openLayer, closeLayer }) {
  if (!hs) {
    const input = root.querySelector(".hs-input"), box = root.querySelector(".hs-box"), panel = root.querySelector(".hs-panel"), size = root.querySelector(".hs-size"), scroll = root.querySelector(".hs-scroll"), live = root.querySelector(".hs-live");
    // The panel's height follows its content smoothly: the outer box takes the inner box's measured height.
    const fit = () => { if (!panel.hidden) size.style.height = scroll.offsetHeight + "px"; };
    const render = wire(input, panel.querySelector(".sr-list"), panel.querySelector(".sr-hl"), panel.querySelector(".sr-empty"), () => close({ leaving: true }), { suggest, none, icon, live, calm: true, wait: 50, onDraw: () => requestAnimationFrame(fit) });
    let layered = false, hideT = 0;
    const isOn = () => nav.classList.contains("hs-on");
    const close = ({ focus = false, leaving = false, silent = false } = {}) => {
      if (!isOn()) return;
      nav.classList.remove("hs-on");
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
      size.style.height = "0px";
      clearTimeout(hideT);
      hideT = setTimeout(() => { if (!isOn()) { panel.hidden = true; box.style.removeProperty("--hs-from"); } }, calm() ? 0 : 220);
      if (layered) { layered = false; if (!silent) closeLayer(leaving); }
      if (leaving) return;
      if (hs.phone) { input.value = ""; if (focus) hs.from?.focus({ preventScroll: true }); else if (root.contains(document.activeElement)) document.activeElement.blur(); }
      else if (!focus && root.contains(document.activeElement)) document.activeElement.blur();
    };
    const open = () => {
      clearTimeout(hideT);
      if (!isOn()) {
        // Phone: the field grows from where the search button sits.
        if (hs.phone && hs.from) { const a = root.getBoundingClientRect(), b = hs.from.getBoundingClientRect(); box.style.setProperty("--hs-from", Math.max(0, Math.round(a.right - b.right)) + "px"); void box.offsetWidth; }
        panel.hidden = false;
        size.style.height = "0px";
        void panel.offsetWidth;
        nav.classList.add("hs-on");
        input.setAttribute("aria-expanded", "true");
      }
      if (hs.phone && !layered) { layered = true; openLayer((silent) => close({ silent: true, leaving: silent })); }
      if (document.activeElement !== input) input.focus({ preventScroll: true });
      render();
    };
    // overflow: clip cannot scroll; older engines with overflow: hidden may scroll the box to the caret, so reset it.
    box.addEventListener("scroll", () => { box.scrollLeft = 0; box.scrollTop = 0; });
    input.addEventListener("focus", () => { if (!isOn()) open(); });
    input.addEventListener("input", () => { if (!isOn()) open(); });
    input.addEventListener("click", () => { if (!isOn()) open(); });
    root.addEventListener("click", (e) => { if (!isOn() && !hs.phone && !e.target.closest(".hs-panel, .hs-cancel")) input.focus(); });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); if (isOn()) close({ focus: true }); else if (input.value) input.value = ""; }
      else if (e.key === "ArrowDown" && !isOn()) open();
    });
    root.querySelector(".hs-cancel").addEventListener("click", () => close({ focus: true }));
    addEventListener("resize", () => { if (isOn()) fit(); }, { passive: true });
    // Tab or a click elsewhere leaves the search: the panel closes, the page stays where it was.
    root.addEventListener("focusout", (e) => { if (!e.relatedTarget || !root.contains(e.relatedTarget)) setTimeout(() => { if (!root.contains(document.activeElement)) close(); }, 0); });
    document.addEventListener("pointerdown", (e) => { if (isOn() && !root.contains(e.target) && !e.target.closest?.("[data-search-open]")) close(); });
    hs = { input, open, close };
  }
  hs.from = from;
  hs.phone = phone;
  hs.open();
  return hs;
}

export function inline(host, q) {
  host.innerHTML = `<div class="srch-inline">${box("srch404")}</div>`;
  const input = host.querySelector("input");
  input.value = q;
  wire(input, host.querySelector(".sr-list"), host.querySelector(".sr-hl"), host.querySelector(".sr-empty"))();
}
