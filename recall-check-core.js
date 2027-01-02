// The lot check on /recalls/ (2027-01-02): compares what a reader types with the lot numbers, NDCs, firms and product names in the
// recall records on that page. Pure functions: the page's script and the gate use the same ones.
// It reports what FDA's record says. "Nothing found" is never turned into "not recalled", and a doubtful match is called similar, never exact.

export const squash = (s) => String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const digits = (s) => s.replace(/\D/g, "");
// Characters that are easily misread on a label.
const alike = (s) => s.replace(/O/g, "0").replace(/[IL]/g, "1").replace(/S/g, "5").replace(/B/g, "8").replace(/Z/g, "2");
const DATE = /^(\d{1,2}[/.-]\d{1,2}[/.-](\d{2}|\d{4})|\d{1,2}[/-](20)?\d{2}|20\d\d[/-]\d{1,2}([/-]\d{1,2})?|\d{1,2}-[A-Z]{3}-\d{2,4}|[A-Z]{3}-\d{4})$/i;
const YEAR = /^(19|20)\d\d$/;
export const allLots = (text) => /^\s*all lots/i.test(String(text ?? ""));

// The lot numbers in FDA's text: [the piece as written, squashed]. FDA writes them in many ways ("Lot #: 25431, 25431A, Exp Date: 10/31/2027"),
// so every piece with a number in it counts, once dates, product numbers and label words are out. "201727/A/B & F" is 201727A, 201727B, 201727F.
export function lotTokens(text) {
  const out = [];
  let s = String(text ?? "").replace(/product\s*#\s*\d+/gi, " ").replace(/\b(BUD|exp(iry|ires?)?|date)\b\.?\s*:?/gi, " ");
  s = s.replace(/\b(\d{4,})((?:\/[A-Z])+)(?:\s*&\s*([A-Z])\b)?/g, (m, n, ls, last) => { for (const l of ls.replace(/\//g, "") + (last || "")) out.push([n, n + l]); return " "; });
  for (const raw of s.split(/[\s,;&]+/)) {
    const w = raw.replace(/^(lots?|batch)\s*[#:]+/i, "").replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, ""), k = squash(w);
    if (k.length < 4 || digits(k).length < 2 || DATE.test(w) || YEAR.test(k) || /^\d+(ST|ND|RD|TH)$/.test(k)) continue;
    out.push([w, k]);
  }
  return out;
}

export const ndcTokens = (text) => [...new Set(String(text ?? "").match(/(?<![\d-])\d{4,5}-\d{3,4}-\d{1,2}(?!\d)/g) || [])];
// An NDC typed with hyphens may leave out the package part; typed without, it has its 10 digits or the 11 a billing system prints.
const ndcHit = (word, ndc) => {
  const w = word.toUpperCase().replace(/O/g, "0").replace(/\./g, "-"), p = ndc.split("-"), pad = (x, n) => x.padStart(n, "0");
  if (/^\d{4,5}-\d{3,4}(-\d{1,2})?$/.test(w)) { const q = w.split("-"); return pad(q[0], 5) === pad(p[0], 5) && pad(q[1], 4) === pad(p[1], 4) && (q.length < 3 || +q[2] === +p[2]); }
  return /^\d{10}$/.test(w) ? w === digits(ndc) : /^\d{11}$/.test(w) ? w === pad(p[0], 5) + pad(p[1], 4) + pad(p[2], 2) : false;
};

const swapped = (a, b) => { if (a.length !== b.length || a.length < 5) return false; const d = [...a].map((c, i) => (c === b[i] ? -1 : i)).filter((i) => i >= 0); return d.length === 2 && d[1] === d[0] + 1 && a[d[0]] === b[d[1]] && a[d[1]] === b[d[0]]; };
// How a typed number stands to one lot number: "same", "near" or null. whole: the typed words were joined, so only the whole number counts.
export function lotHit(q, t, whole = false) {
  if (q === t) return "same";
  const a = alike(q), b = alike(t);
  if (a === b) return "near";
  if (whole) return null;
  if (q.length >= 4 && !YEAR.test(q) && b.includes(a)) return "near";
  if (t.length >= 5 && digits(t).length >= 4 && q.includes(t)) return "near";
  const x = digits(q), y = digits(t);
  return (x.length >= 5 && x === y) || swapped(q, t) ? "near" : null;
}

// A word that is a number from a label: four characters or more with two digits in it (one is enough in a long one: an O typed for a 0).
export const isNumber = (w) => { const k = squash(w); return k.length >= 4 && (digits(k).length >= 2 || (digits(k).length === 1 && k.length >= 6)); };
const LABEL = /^(LOT|LOTS|BATCH|NDC|NUMBER|NUMBERS|NO|NOS|EXP|EXPIRY|EXPIRES|BUD|DATE|THE|AND|OF|FOR|VITAMIN|INJECTION)$/;
// Words on any label that name neither a firm nor a product.
const GENERAL = new Set("VIAL VIALS SYRINGE SYRINGES PEN PENS CARTON CARTONS BOX BOTTLE BOTTLES PACK PACKAGE KIT TRAY DOSE MULTI MULTIDOSE SINGLE STERILE INJECTABLE INJECTABLES INJECT INJ COMPOUND COMPOUNDED COMPOUNDING PHARMACY PHARMACIES PHARMA PHARMACEUTICAL PHARMACEUTICALS DRUG DRUGS PRODUCT PRODUCTS MEDICAL MEDICINE MEDICATION CENTER CLINIC HEALTH WELLNESS SERVICES SOLUTION SOLUTIONS SOLN POWDER CAPSULE CAPSULES USP REF SKU ITEM INC LLC LTD CORP THERAPY INGREDIENTS RECALL RECALLED ONLY FROM WITH".split(" "));
const DRUGS = new Set("WEGOVY OZEMPIC RYBELSUS ZEPBOUND MOUNJARO SAXENDA VICTOZA GLUTATHIONE ASCORBIC NICOTINAMIDE NAD".split(" "));
const tell = (names) => { const own = names.filter((n) => !GENERAL.has(n)); return own.length ? own : names; };
const SPELL = { TIRZEPITIDE: "TIRZEPATIDE", TRIZEPATIDE: "TIRZEPATIDE", SEMIGLUTIDE: "SEMAGLUTIDE", SEMAGLUTIDES: "SEMAGLUTIDE" };

const MONTH = "(?:JAN|FEB|MAR|APR|MAY|JUNE?|JULY?|AUG|SEPT?|OCT|NOV|DEC)[A-Z]*";
const MONTHS = new RegExp(`(?<![A-Z0-9])(?:\\d{1,2}[\\s-]?)?${MONTH}[\\s.-]*(?:\\d{1,2},?\\s+)?(?:20)?\\d\\d(?![A-Z0-9])`, "g");
const EXP = /(?:EXP(?:IRY|IRES|IRATION)?|BUD)(?:\s*DATE)?[\s.:]*(?:\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{1,2}[/-](?:20)?\d{2}|20\d\d[/-]\d{1,2}(?:[/-]\d{1,2})?|\d{8}|\d{6})(?![A-Z0-9])/g;
const toNames = (words) => words.filter((w) => !isNumber(w)).flatMap((w) => w.split(/[^A-Z0-9]+/)).filter((w) => w.length >= 3).map((w) => SPELL[w] || w);

// What was typed, taken apart: numbers and names in their order; dates, strengths and label words left out. "B12" is cyanocobalamin, vitamin C is ascorbic acid.
export function read(typed) {
  let date = false;
  const gone = () => { date = true; return " "; };
  let s = String(typed ?? "").trim().toUpperCase().replace(/\bB[\s-]?12\b/g, "CYANOCOBALAMIN").replace(/\bVITAMIN[\s-]?C\b/g, "ASCORBIC").replace(/\bNAD PLUS\b/g, "NAD");
  s = s.replace(EXP, gone).replace(MONTHS, gone).replace(/\/(?=\d{1,2}[/-]\d{1,2}[/-]\d{2,4}(?!\d))/g, " ").replace(/\(10\)/g, " ");
  s = s.replace(/(?<![A-Z0-9])(LOT|BATCH)?[\s-]*(NO|NR|NUMBER)\s*[.:#]+/g, " ");
  s = s.replace(/(?<![A-Z0-9-])[\d.,]{1,6}\s*(MG|MCG|ML|IU|UNITS)\b(\s*\/\s*[\d.]*\s*(MG|ML)\b)?/g, " ");
  const words = [];
  for (let w of s.split(/[\s,;]+/)) {
    w = w.replace(/^(LOTS?|BATCH|NDC|EXP|BUD)?\.?[#:]+/, "").replace(/^#|[.,:/]+$/g, "");
    const cut = w.replace(/^(LOT|BATCH)(NO)?[-.]?(?=[A-Z0-9-]*\d)|^NDC[-.]?(?=\d|O)/, ""); if (isNumber(cut)) w = cut;
    if (!w || LABEL.test(w)) continue;
    if (DATE.test(w)) { date = true; continue; }
    words.push(w);
  }
  // Neighbours joined: "AP 202640", "254 31", "0517 0031 25".
  const runs = [];
  for (let i = 0; i < words.length; i++) for (let j = i + 2; j <= Math.min(words.length, i + 4); j++) { const r = words.slice(i, j); if (isNumber(r.join(""))) runs.push(r); }
  return { words, nums: words.filter(isNumber), names: toNames(words), runs, date };
}

const RANK = { lot: 0, ndc: 1, near: 2, all: 3, name: 4, group: 5 };
const named = (r, names) => { const has = (hay) => names.every((n) => hay.includes(n)); const own = `${r.firm} ${r.desc}`.toUpperCase(); return has(own) ? "name" : has(`${own} ${r.groups}`.toUpperCase()) ? "group" : null; };
// recs: [{ rn, firm, desc, lots, groups }]. Returns { kind, hits: [{ rec, how, found }], exact, missing, other }, best first.
// kind: "number", "name", "date" (only a date was typed) or "short". how: lot and ndc are exact; near is similar; all is a named record that covers all lots; name and group matched words.
// exact: each typed number found as it is, with the count of its records. missing: typed numbers with no exact match. other: firm or product names typed that the exact records do not carry.
export function check(typed, recs) {
  const { words, nums, names, runs, date } = read(typed);
  const sort = (hits) => hits.sort((a, b) => RANK[a.how] - RANK[b.how]);
  if (nums.length || runs.length) {
    const hits = [], exact = new Map();
    const tries = [...nums.map((q) => [q, [q]]), ...runs.map((r) => [r.join(" "), r])];
    for (const rec of recs) {
      let best = null;
      const ndcs = ndcTokens(rec.desc + " " + rec.lots), lots = lotTokens(rec.lots);
      for (const [text, parts] of tries) {
        let how = null, found = "";
        for (const [w, k] of lots) { const h = lotHit(squash(parts.join("")), k, parts.length > 1); if (h === "same") { how = "lot"; found = w; break; } if (h && !how) { how = "near"; found = w; } }
        if (how !== "lot") for (const n of ndcs) if (ndcHit(parts.join("-"), n)) { how = "ndc"; found = n; }
        if (!how) continue;
        if (how !== "near") { const e = exact.get(text) || { typed: text, how, n: 0, parts }; e.n++; exact.set(text, e); }
        if (!best || RANK[how] < RANK[best.how]) best = { rec, how, found };
      }
      if (best) hits.push(best);
    }
    const used = new Set([...exact.values()].flatMap((e) => e.parts));
    const missing = nums.filter((q) => !used.has(q));
    // Firm or product names typed beside the matched numbers that no exact record carries. Each name is judged alone, as a whole word; other words are passed over.
    const word = (text) => new Set(String(text).toUpperCase().split(/[^A-Z0-9]+/));
    const names1 = new Set(recs.flatMap((r) => [...word(r.firm), ...word(r.groups)]).filter((n) => n.length >= 3 && !GENERAL.has(n)).concat([...DRUGS]));
    const carried = hits.filter((h) => h.how !== "near").map((h) => `${h.rec.firm} ${h.rec.desc} ${h.rec.groups}`.toUpperCase());
    const other = exact.size ? [...new Set(toNames(words.filter((w) => !used.has(w))))].filter((n) => names1.has(n) && !carried.some((c) => c.includes(n))) : [];
    // A named record still counts when the number is not in it, above all one that covers every lot.
    const by = exact.size ? other : tell(names).filter((n) => !GENERAL.has(n));
    if (by.length) for (const rec of recs) if (!hits.some((h) => h.rec === rec)) { const h = named(rec, by); if (h) hits.push({ rec, how: allLots(rec.lots) ? "all" : h, found: "" }); }
    return { kind: "number", hits: sort(hits), exact: [...exact.values()], missing, other };
  }
  const none = { exact: [], missing: [], other: [] };
  if (!names.length) return { kind: date ? "date" : "short", hits: [], ...none };
  const hits = recs.map((rec) => ({ rec, how: named(rec, tell(names)), found: "" })).filter((h) => h.how);
  if (!hits.length) for (const rec of recs) for (const [w, k] of lotTokens(rec.lots)) { const q = squash(names.join("")); if (q.length >= 4 && k.includes(q)) { hits.push({ rec, how: "near", found: w }); break; } }
  return { kind: hits[0]?.how === "near" ? "number" : "name", hits: sort(hits), ...none };
}
