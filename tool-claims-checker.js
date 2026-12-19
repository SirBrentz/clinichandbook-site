// Claims checker. Runs only in this browser: no network call, nothing saved.
import RULES, { CONTEXT } from "/tool-claims-rules.js?v=4a93214b";
import { roll, plain } from "/motion.js?v=196f01ba";

// Sample texts, written for this site. The clinics are made up.
const SAMPLES = [
  "New year, new you at Northlake Wellness! Our compounded semaglutide is the same as Wegovy, at half the price. It's FDA approved and the results are guaranteed. Real patients lost 30 lbs in 8 weeks! Results may vary.",
  "Botox party this Friday at Harbor Aesthetics! We carry Dysport and Xeomin too, and a unit is a unit. Zero risk, no side effects, and results are permanent. See our before and after photos. Free lip filler for every 5-star review!",
  "Hi from Cedar Wellness! Our IV drips detox your body and boost your immune system. B12 shots boost your energy and help you lose weight. Our TRT program reverses aging and is clinically proven. No prescription needed.",
];
const MAX = 100000;
// A negator in the same clause, up to six words before the phrase ("We never say our semaglutide is the same as Ozempic").
// Punctuation ends a clause, and so do "and", "or", "but", "plus", "yet", "so". "Not only", "no more", "no need" and the
// like are not denials, so they never clear a phrase.
const NEG = /(^|[^a-z'])(not|no|never|cannot|can't|won't|isn't|aren't|don't|doesn't|didn't|wasn't|weren't|without|nor)(?!\s+(?:only|just|more|wonder|doubt|longer|need|needed|matter|been|wait|miss|hesitate|delay|forget|settle|worry)\b)((\s+(?!and\b|or\b|but\b|plus\b|yet\b|so\b)[a-z0-9'-]+){0,6})?\s+$/i;

const compiled = RULES.map((r) => ({
  ...r,
  re: new RegExp(`(^|[^a-z0-9_])(${r.match.join("|")})(?![a-z0-9_])`, "gi"),
  whenRe: r.when ? new RegExp(r.when, "i") : null,
  unlessRe: r.unless ? new RegExp(r.unless, "i") : null,
  more: (r.more || []).map((m) => ({ re: new RegExp(m.when, "i"), links: m.links })),
}));
const contexts = CONTEXT.map((c) => ({ re: new RegExp(c.when, "i"), links: c.links }));

export function check(text) {
  const hits = [];
  const taken = [];
  const overlaps = (s, e) => taken.some(([a, b]) => s < b && e > a);
  for (const r of compiled) {
    if (r.whenRe && !r.whenRe.test(text)) continue;
    if (r.unlessRe && r.unlessRe.test(text)) continue;
    r.re.lastIndex = 0;
    let m;
    while ((m = r.re.exec(text))) {
      const start = m.index + m[1].length, end = start + m[2].length;
      if (m[2].length === 0) { r.re.lastIndex++; continue; }
      if (r.negatable && NEG.test(text.slice(Math.max(0, start - 90), start).replace(/’/g, "'"))) continue;
      if (overlaps(start, end)) continue;
      taken.push([start, end]);
      hits.push({ rule: r, start, end, phrase: text.slice(start, end) });
    }
  }
  hits.sort((a, b) => a.start - b.start);
  const groups = [];
  for (const h of hits) {
    let g = groups.find((x) => x.rule === h.rule);
    if (!g) { g = { rule: h.rule, phrases: [], count: 0, first: h.start }; groups.push(g); }
    g.count++;
    if (!g.phrases.some((p) => p.toLowerCase() === h.phrase.toLowerCase())) g.phrases.push(h.phrase);
    h.n = groups.indexOf(g) + 1;
  }
  // Every product named in the text adds its pages, in the order the products first appear.
  const ctx = contexts.map((c) => ({ c, i: text.search(c.re) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i).flatMap((x) => x.c.links);
  for (const g of groups) {
    const extra = [...(g.rule.ctx ? ctx : []), ...g.rule.more.filter((m) => m.re.test(text)).flatMap((m) => m.links)];
    const seen = new Set();
    // One link per page: a second link to the same page (another section of it) is dropped.
    g.links = [...g.rule.links, ...extra].filter(([, href]) => { const p = href.split("#")[0]; return seen.has(p) ? false : seen.add(p); }).slice(0, 6);
  }
  return { hits, groups };
}

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const box = $("claims-text");
$("claims-form")?.addEventListener("submit", (e) => e.preventDefault());
if (box) {
  const out = $("flags"), chip = $("flag-chip"), status = $("claims-status"), big = $("flag-n"), bigLabel = $("flag-label"), preview = $("preview"), previewWrap = $("preview-wrap"), clean = $("clean"), hint = $("flags-hint"), cut = $("cut"), looks = $("looks");

  let seenFlags = new Set(), seenMarks = new Set();
  // The box starts at six rows and grows with its text, up to most of the screen (CSS field-sizing where supported).
  const fits = CSS.supports?.("field-sizing", "content");
  const grow = () => { if (fits) return; box.style.height = "auto"; box.style.height = Math.min(box.scrollHeight + 2, Math.max(220, innerHeight * 0.6)) + "px"; };
  const run = () => {
    grow();
    const full = box.value;
    const text = full.slice(0, MAX);
    cut.hidden = full.length <= MAX;
    const has = text.trim().length > 0;
    const { hits, groups } = has ? check(text) : { hits: [], groups: [] };
    out.replaceChildren();
    let fresh = 0;
    groups.forEach((g, i) => {
      const li = el("li", "flag");
      li.id = "flag-" + (i + 1);
      li.dataset.n = String(i + 1);
      if (!seenFlags.has(g.rule.id)) { li.classList.add("is-new"); li.style.setProperty("--i", String(Math.min(fresh++, 8))); }
      const head = el("p", "flag-head");
      head.append(el("span", "flag-n", String(i + 1)), el("small", null, g.rule.family));
      const ph = el("p", "flag-phrase");
      g.phrases.slice(0, 6).forEach((p, k) => { if (k) ph.append(", "); ph.append(el("q", null, p.length > 80 ? p.slice(0, 80) + "..." : p)); });
      if (g.phrases.length > 6) ph.append(` and ${g.phrases.length - 6} more`);
      if (g.count > g.phrases.length) ph.append(el("span", "flag-count", ` (${g.count} times)`));
      const why = el("p", "flag-why", g.rule.note ? `${g.rule.why} ${g.rule.note}` : g.rule.why);
      const links = el("p", "flag-links");
      for (const [label, href] of g.links) { const a = el("a", null, label); a.href = href; links.append(a); }
      li.append(head, ph, why, links);
      out.append(li);
    });
    seenFlags = new Set(groups.map((g) => g.rule.id));
    preview.replaceChildren();
    delete preview.dataset.hot;
    let pos = 0, freshMk = 0;
    const occ = {}, marks = new Set();
    for (const h of hits) {
      if (h.start > pos) preview.append(document.createTextNode(text.slice(pos, h.start)));
      const mk = el("mark", null, text.slice(h.start, h.end));
      mk.dataset.n = String(h.n);
      mk.title = h.rule.family;
      const key = h.rule.id + "|" + h.phrase.toLowerCase() + "|" + (occ[h.rule.id + h.phrase.toLowerCase()] = (occ[h.rule.id + h.phrase.toLowerCase()] || 0) + 1);
      marks.add(key);
      if (!seenMarks.has(key)) { mk.className = "is-new"; mk.style.setProperty("--k", String(Math.min(freshMk++, 12))); }
      preview.append(mk);
      pos = h.end;
    }
    if (pos < text.length) preview.append(document.createTextNode(text.slice(pos)));
    seenMarks = marks;
    previewWrap.hidden = !hits.length;
    const was = plain(big);
    big.textContent = String(groups.length);
    roll(big, was);
    bigLabel.textContent = groups.length === 1 ? "flag to review" : "flags to review";
    clean.hidden = !(has && !groups.length);
    if (looks) looks.hidden = has;
    hint.hidden = !groups.length;
    chip.hidden = !has;
    chip.textContent = groups.length ? `${groups.length} ${groups.length === 1 ? "flag" : "flags"}, see below` : "No flags";
    chip.classList.toggle("is-clear", !groups.length);
    status.textContent = !has ? "Paste text or load a sample." : groups.length ? `${groups.length} ${groups.length === 1 ? "flag" : "flags"} to review.` : "Checked. No flags.";
    card.classList.remove("is-checking");
  };
  // On a phone the result sits below the text box: after a paste or a sample, bring the count into view.
  const card = big.closest(".tool-out");
  const narrow = () => matchMedia("(max-width: 899px)").matches;
  const reveal = () => { if (narrow()) card.querySelector("h2").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); };

  let timer;
  box.addEventListener("input", (e) => { clearTimeout(timer); card.classList.add("is-checking"); const pasted = e.inputType === "insertFromPaste"; timer = setTimeout(() => { run(); if (pasted) reveal(); }, pasted ? 60 : 280); });
  for (const b of document.querySelectorAll("[data-sample]")) b.addEventListener("click", () => { box.value = SAMPLES[+b.dataset.sample]; run(); reveal(); });
  chip.addEventListener("click", (e) => { e.preventDefault(); card.querySelector("h2").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); $("flags-h").focus({ preventScroll: true }); });
  // "What it looks for": an example phrase goes into the box and is checked like a sample.
  for (const b of document.querySelectorAll("[data-try]")) b.addEventListener("click", () => { box.value = b.dataset.try; run(); reveal(); });
  $("claims-clear").addEventListener("click", () => { box.value = ""; run(); box.focus(); });

  // Pairs: pointing at a flag lifts its phrases in the marked text, and pointing at a phrase lifts its flag.
  // Tapping a phrase goes to its flag. Opacity and transform only, in CSS.
  const hot = (n) => {
    if (n) preview.dataset.hot = n; else delete preview.dataset.hot;
    for (const m of preview.querySelectorAll("mark")) m.classList.toggle("is-hot", m.dataset.n === n);
    for (const f of out.children) f.classList.toggle("is-hot", f.dataset.n === n);
  };
  const nOf = (e, sel) => e.target.closest?.(sel)?.dataset.n || null;
  // After a tap goes to a flag, the scroll moves the page under a still pointer; hover waits a moment so the pair holds.
  let pinned = 0;
  const mouse = (e) => (e.pointerType === "mouse" || e.pointerType === "pen") && performance.now() > pinned;
  preview.addEventListener("pointerover", (e) => { if (mouse(e)) hot(nOf(e, "mark")); });
  preview.addEventListener("pointerleave", (e) => { if (mouse(e)) hot(null); });
  out.addEventListener("pointerover", (e) => { if (mouse(e)) hot(nOf(e, ".flag")); });
  out.addEventListener("pointerleave", (e) => { if (mouse(e)) hot(null); });
  out.addEventListener("focusin", (e) => hot(nOf(e, ".flag")));
  out.addEventListener("focusout", () => hot(null));
  preview.addEventListener("click", (e) => {
    const n = nOf(e, "mark");
    if (!n) return;
    hot(n);
    pinned = performance.now() + 900;
    $("flag-" + n)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
  });
  run();
  // Back from a flag's link, a restored page (back-forward cache) or a box the browser refilled: check again whenever the
  // box has text, so the count never reads 0 beside text that has flags.
  const again = () => { if (box.value.trim()) run(); };
  addEventListener("pageshow", again);
  addEventListener("load", again);
  requestAnimationFrame(again);
}
