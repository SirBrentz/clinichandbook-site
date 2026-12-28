// The claims check itself: text in, matches out. Used by the claims checker and by the box on the home page. No network call.
import RULES, { CONTEXT } from "/tool-claims-rules.js?v=bc4e02e2";

export const MAX = 100000;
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

