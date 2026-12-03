// FDA record lookup: the shared core. Used by the reader's browser (tool-fda-lookup.js), by the nightly data tool
// (tools/data-fda.mjs) and by the build, so the saved snapshot and a live search show the same thing the same way.
// It shows FDA's own records, quoted and linked. It never shows dosing or administration text, and it never turns
// "no record came back" into "not approved".

export const API = "https://api.fda.gov";
const MAX = { drug: 6, label: 4, pma: 6, k510: 5, recall: 5 };

// Device types a clinic searches by what the device does, not by brand. Each maps to the FDA product codes its devices are
// cleared or approved under. The codes were picked from FDA's own 510(k) records on 2026-12-02 (the codes most of the
// matching clearances carry), and the classification record for each code is fetched live, so the name, class and
// regulation shown are FDA's.
export const DEVICE_TYPES = [
  { re: /\b(rf|radio ?frequency) micro ?needl/, label: "radiofrequency microneedling", codes: ["GEI", "QAI"], k510: 'product_code:QAI OR (product_code:GEI AND device_name:(microneedle OR microneedling OR "micro needle" OR "fractional rf"))' },
  { re: /\bmicro ?needl/, label: "microneedling", codes: ["QAI"] },
  { re: /\b(laser hair|hair removal)\b/, label: "laser and light hair removal", codes: ["GEX", "OHT"] },
  { re: /^ipl$|\bintense pulsed light\b|\bphotofacial\b/, label: "intense pulsed light (IPL)", codes: ["ONF"] },
  { re: /\bcryolipolysis\b|\bfat freezing\b/, label: "cryolipolysis", codes: ["OOK"] },
  { re: /\bfractional laser\b/, label: "fractional laser", codes: ["ONG"] },
  { re: /^(medical |aesthetic |surgical )?lasers?$/, label: "surgical and aesthetic lasers", codes: ["GEX"] },
];
export const deviceType = (q) => { const s = clean(q).toLowerCase(); return DEVICE_TYPES.find((t) => t.re.test(s)) || null; };

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ymd = (s) => (s && /^\d{8}$/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null);
export const fmtDate = (d) => (d ? new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }) : "");
const out = (href, text, cls = "") => `<a${cls ? ` class="${cls}"` : ""} href="${esc(href)}" target="_blank" rel="noopener nofollow">${text}<span class="vh"> (opens in a new tab)</span></a>`;
const uniq = (a) => [...new Set(a.filter(Boolean))];
const title = (s) => String(s || "").replace(/\s+/g, " ").trim();

// A reader's words to a safe openFDA phrase: letters, digits, spaces, hyphens. Returns "" when nothing usable is left.
export const clean = (q) => String(q || "").normalize("NFKD").replace(/[^\p{L}\p{N}\s-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60);

export function urls(q) {
  const p = `"${clean(q).toLowerCase()}"`;
  const u = (path, search, extra = "") => `${API}${path}?search=${encodeURIComponent(search)}${extra}`;
  return {
    drug: u("/drug/drugsfda.json", `products.brand_name:${p} OR openfda.generic_name:${p} OR products.active_ingredients.name:${p}`, "&limit=25"),
    label: u("/drug/label.json", `openfda.brand_name:${p} OR openfda.generic_name:${p}`, "&limit=25&sort=effective_time:desc"),
    pma: u("/device/pma.json", `(trade_name:${p} OR generic_name:${p} OR applicant:${p}) AND supplement_number:""`, "&limit=25&sort=decision_date:desc"),
    pmaSupp: u("/device/pma.json", `trade_name:${p} AND decision_code:"APPR"`, "&limit=100&sort=decision_date:desc"),
    k510: u("/device/510k.json", `device_name:${p} OR applicant:${p}`, "&limit=25&sort=decision_date:desc"),
    drugRecall: u("/drug/enforcement.json", `product_description:${p} AND status:"Ongoing"`, "&limit=25&sort=report_date:desc"),
    deviceRecall: u("/device/enforcement.json", `product_description:${p} AND status:"Ongoing"`, "&limit=25&sort=report_date:desc"),
    // A device type ("laser hair removal"): FDA's classification record for its product codes, and the newest 510(k)s under them.
    ...(() => { const t = deviceType(q); if (!t) return {}; const codes = `product_code:(${t.codes.join(" OR ")})`; return { cls: u("/device/classification.json", codes, "&limit=10"), k510Code: u("/device/510k.json", t.k510 || codes, "&limit=6&sort=decision_date:desc") }; })(),
  };
}
// The label for one application. openFDA's label index does not tag every label with its application number (in December
// 2026 the current Wegovy and Zepbound labels had no openfda block at all), so the search also takes labels whose own
// product data names one of the application's brands; normalize() keeps only labels that carry this application number
// or carry none.
export function labelUrl(appl, brands) {
  const names = brands.map((b) => clean(b).toLowerCase()).filter((b) => b.length > 2).slice(0, 3);
  const s = [`openfda.application_number:"${appl}"`, ...names.map((b) => `spl_product_data_elements:"${b}"`)].join(" OR ");
  return `${API}/drug/label.json?search=${encodeURIComponent(s)}&limit=10&sort=effective_time:desc`;
}

// openFDA answers 404 NOT_FOUND when nothing matches: that is an empty result, not a failure.
// The applications a search shows, in the order it shows them (non-generic first, newest first).
const rankApps = (rs) => [...rs].map((a) => ({ a, type: ((a.application_number || "").match(/^[A-Z]+/) || [""])[0], orig: (a.submissions || []).filter((s) => s.submission_type === "ORIG" && s.submission_status === "AP").map((s) => s.submission_status_date).sort()[0] || "" }))
  .sort((x, y) => (x.type === "ANDA") - (y.type === "ANDA") || y.orig.localeCompare(x.orig)).map((x) => x.a);
export async function fetchAll(q, fetcher = fetch) {
  const list = urls(q);
  const res = {};
  await get(list, res, fetcher);
  // Second step: one label search per application shown (not for generics), so a brand's own label is never crowded out
  // by repackager copies in the name search.
  if (res.drug?.ok) {
    const more = {};
    for (const a of rankApps(res.drug.results).slice(0, MAX.drug)) {
      if (/^ANDA/.test(a.application_number || "")) continue;
      more["label:" + a.application_number] = labelUrl(a.application_number, (a.products || []).map((p) => p.brand_name));
    }
    Object.assign(list, more);
    await get(more, res, fetcher);
  }
  return { q: clean(q), urls: list, res };
}
async function get(list, res, fetcher) {
  await Promise.all(Object.entries(list).map(async ([k, url]) => {
    try {
      const r = await fetcher(url, { headers: { Accept: "application/json" } });
      if (r.status === 404) { res[k] = { ok: true, results: [] }; return; }
      if (r.status === 429) { res[k] = { ok: false, why: "limit" }; return; }
      if (!r.ok) { res[k] = { ok: false, why: "http " + r.status }; return; }
      const j = await r.json();
      res[k] = { ok: true, results: j.results || [], total: j.meta?.results?.total || (j.results || []).length, last_updated: j.meta?.last_updated || "" };
    } catch (e) {
      res[k] = { ok: false, why: "network" };
    }
  }));
}

const APPL = { NDA: "New drug application (NDA)", BLA: "Biologics license application (BLA)", ANDA: "Abbreviated new drug application (ANDA, a generic)" };
const STATUS_SAYS = { Prescription: "Prescription", "Over-the-counter": "Over the counter", Discontinued: "Discontinued", "None (Tentative Approval)": "Tentative approval only" };

// Label text: the section heading is dropped, and the quote stops before anything that reads as a dose or strength.
const DOSE = /\b\d+(?:[.,]\d+)?\s?(?:(?:mg|mcg|µg|units?|U|mL|IU|g)\b|%)|\bdos(?:e|es|ing|age)\b|\binject(?:ed|ion)? (?:once|twice|every|daily|weekly)\b/i;
// Injection and infusion routes: the indications quote stops before them too (review, round 6: a hyaluronidase label names
// "subcutaneous fluid administration" in its indications). "Subcutaneous fat" is anatomy, not a route, and stays.
const ROUTE = /\b(?:subcutaneous(?!\s+fat)|intramuscular|intravenous|intradermal|intra-articular|intralesional|intravitreal|epidural)(?:ly)?\b|\bby mouth\b/i;
// Product names as FDA records them can carry strengths ("... 0.2% in Dextrose 5%", "Restylane-L 1 mL"). Every name the
// lookup shows passes through this, so no strength or volume appears beside a product (review, round 6).
const STRENGTH = /\s*\(?\b\d+(?:[.,]\d+)?\s?(?:%|(?:mg|mcg|µg|units?|U|mL|IU|g|L)\b)(?:\s?\/\s?\d*(?:[.,]\d+)?\s?(?:mL|g|L|units?)\b)?\)?/gi;
export const noStrength = (s) => String(s || "").replace(STRENGTH, "").replace(/\s{2,}/g, " ").replace(/\s+([,;)])/g, "$1").replace(/[\s,;:(]+$/, "").trim();
export function indications(text, max = 520) {
  let t = title(text).replace(/^\d+(\.\d+)?\.?\s+INDICATIONS\s*(&|AND)\s*USAGE\s*/i, "").replace(/^INDICATIONS\s*(&|AND)\s*USAGE:?\s*/i, "");
  let cutAt = t.length, why = "";
  // openFDA joins the full section and the Highlights summary; the Highlights restart with the name ("X is an ...").
  const first = (t.match(/^[A-Za-z][\w-]*/) || [""])[0];
  if (first.length > 2) {
    const re = new RegExp(String.raw`\s${first}\s(?:[\w-]+\s)?(?:\([^)]*\)\s)?is an?\s`, "g");
    for (const m of t.matchAll(re)) if (m.index > 40) { cutAt = m.index; why = "long"; break; }
  }
  const d = t.search(DOSE);
  if (d >= 0 && d < cutAt) { cutAt = d; why = "dose"; }
  const rt = t.search(ROUTE);
  if (rt >= 0 && rt < cutAt) { cutAt = rt; why = "dose"; }
  let midWord = false;
  if (cutAt > max) { cutAt = max; why = why || "long"; midWord = true; }
  let s = t.slice(0, cutAt);
  if (midWord) s = s.replace(/\s+\S*$/, "");
  if (cutAt < t.length) s = s.replace(/(?:\s+(?:•|o))+\s*$/, "").replace(/[\s,;:(]+$/, "");
  if (s.length < 25) return null;
  return { text: s, cut: cutAt < t.length, why };
}
// The boxed warning's own heading: the capitalised run at its start ("WARNING: RISK OF THYROID C-CELL TUMORS").
export function boxedHeading(text) {
  const words = title(text).split(" ");
  const head = [];
  for (const w of words) {
    if (!/[A-Z]/.test(w) && !/^[\d:;,&()/-]+$/.test(w)) break;
    if (/[a-z]/.test(w)) break;
    if (w === "•") break;
    head.push(w);
    if (head.length >= 18) break;
  }
  const h = head.join(" ").replace(/[\s:;,]+$/, "");
  return /^WARNING/.test(h) && h.length > 8 ? h : "";
}

const k510Of = (r) => ({ id: r.k_number, name: title(r.device_name), applicant: title(r.applicant), date: ymd(r.decision_date), decision: title(r.decision_description), product_code: r.product_code, cls: r.openfda?.device_class || "", type: title(r.clearance_type) });
export function normalize(raw) {
  const { res } = raw;
  const ok = (k) => res[k] && res[k].ok;
  const failed = Object.entries(res).filter(([, v]) => !v.ok).map(([k, v]) => ({ part: k, why: v.why }));
  const labels = ok("label") ? res.label.results : [];
  // The application's brands named in a label's own product data (for labels openFDA has not tagged).
  const brandIn = (l, brands) => { const el = (l.spl_product_data_elements || []).join(" ").toLowerCase(); return brands.filter((b) => b && el.includes(b.toLowerCase())); };
  const labelFor = (appl, brands) => {
    const seen = new Set();
    const own = ok("label:" + appl) ? res["label:" + appl].results : [];
    const fits = (l) => { const ap = l.openfda?.application_number; return ap ? ap.includes(appl) : brandIn(l, brands).length > 0; };
    // Newest label per brand name first (repackagers file older copies under the same application).
    const brandOf = (l) => uniq(l.openfda?.brand_name || []).join(", ") || brandIn(l, brands).join(", ");
    const key = (l) => brandOf(l).toLowerCase();
    return [...own, ...labels].filter(fits).filter((l, i, a) => a.findIndex((x) => x.set_id === l.set_id) === i).sort((a, b) => String(b.effective_time || "").localeCompare(String(a.effective_time || ""))).filter((l) => (seen.has(key(l)) ? false : seen.add(key(l)))).slice(0, 2).map((l) => {
      const ind = l.indications_and_usage ? indications(l.indications_and_usage[0]) : null;
      return { set_id: l.set_id, brand: brandOf(l), effective: ymd(l.effective_time), indications: ind, boxed: l.boxed_warning ? boxedHeading(l.boxed_warning[0]) || "Boxed warning (heading not read)" : "", has_boxed: !!l.boxed_warning };
    });
  };
  const drugs = (ok("drug") ? res.drug.results : []).map((a) => {
    const appl = a.application_number || "";
    const type = (appl.match(/^[A-Z]+/) || [""])[0];
    const orig = (a.submissions || []).filter((s) => s.submission_type === "ORIG" && s.submission_status === "AP").map((s) => ymd(s.submission_status_date)).filter(Boolean).sort()[0] || null;
    const products = a.products || [];
    return {
      appl, type, type_name: APPL[type] || type, sponsor: title(a.sponsor_name),
      brands: uniq(products.map((p) => title(p.brand_name).toUpperCase())).slice(0, 4),
      generic: [...(a.openfda?.generic_name || []), ...products.flatMap((p) => (p.active_ingredients || []).map((i) => i.name))].map(title).filter((x, i, arr) => x && arr.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i).slice(0, 3),
      status: uniq(products.map((p) => STATUS_SAYS[p.marketing_status] || p.marketing_status)),
      approved: orig,
      labels: labelFor(appl, uniq(products.map((p) => title(p.brand_name)))),
    };
  }).sort((x, y) => (x.type === "ANDA") - (y.type === "ANDA") || (y.approved || "").localeCompare(x.approved || "")).slice(0, MAX.drug);
  const nDrug = ok("drug") ? res.drug.results.length : 0;
  const pma = (ok("pma") ? res.pma.results : []).map((r) => ({ id: r.pma_number, trade: title(r.trade_name), generic: title(r.generic_name), applicant: title(r.applicant), date: ymd(r.decision_date), code: r.decision_code, product_code: r.product_code, panel: title(r.advisory_committee_description) }))
    .filter((r, i, a) => a.findIndex((x) => x.id === r.id) === i);
  // A name that appears only in supplements (a later approved change, such as a new product name under the same PMA).
  const supp = [];
  for (const r of ok("pmaSupp") ? res.pmaSupp.results : []) {
    if (!r.supplement_number || pma.some((x) => x.id === r.pma_number)) continue;
    let g = supp.find((x) => x.id === r.pma_number);
    if (!g) supp.push((g = { id: r.pma_number, trades: [], n: 0, newest: ymd(r.decision_date), reason: title(r.supplement_reason), applicant: title(r.applicant), generic: title(r.generic_name) }));
    g.n++;
    if (g.trades.length < 3 && !g.trades.some((t) => t.toLowerCase() === title(r.trade_name).toLowerCase())) g.trades.push(title(r.trade_name));
  }
  const k510 = (ok("k510") ? res.k510.results : []).map(k510Of);
  const recalls = [...(ok("drugRecall") ? res.drugRecall.results.map((r) => ({ ...r, ep: "drug" })) : []), ...(ok("deviceRecall") ? res.deviceRecall.results.map((r) => ({ ...r, ep: "device" })) : [])]
    .map((r) => ({ no: r.recall_number, ep: r.ep, cls: r.classification, status: r.status, firm: title(r.recalling_firm), date: ymd(r.report_date), reason: title(r.reason_for_recall), product: title(r.product_description) }))
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const updated = uniq(Object.values(res).map((v) => v.last_updated)).sort().at(-1) || "";
  // A device type: FDA's classification of it, and the newest 510(k) clearances under its product codes.
  const dt = deviceType(raw.q);
  const cls = dt && ok("cls") ? res.cls.results.map((r) => ({ code: r.product_code, name: title(r.device_name), cls: String(r.device_class || ""), reg: title(r.regulation_number), specialty: title(r.medical_specialty_description) })).sort((a, b) => dt.codes.indexOf(a.code) - dt.codes.indexOf(b.code)) : [];
  const k510c = dt && ok("k510Code") ? res.k510Code.results.map(k510Of) : [];
  return { q: raw.q, urls: raw.urls, failed, updated, dtype: dt ? { label: dt.label, codes: dt.codes } : null, cls, k510c, nK510c: dt && ok("k510Code") ? res.k510Code.total : 0, drugs, nDrug, pma: pma.slice(0, MAX.pma), nPma: pma.length, supp: supp.slice(0, 3), k510: k510.slice(0, MAX.k510), nK510: k510.length, recalls: recalls.slice(0, MAX.recall), nRecalls: recalls.length };
}

const LINK = {
  drug: (appl) => `https://www.accessdata.fda.gov/scripts/cder/daf/index.cfm?event=overview.process&ApplNo=${appl.replace(/\D/g, "")}`,
  label: (setid) => `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${setid}`,
  pma: (id) => `https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfpma/pma.cfm?id=${id}`,
  k510: (id) => `https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfpmn/pmn.cfm?ID=${id}`,
  cls: (code) => `https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfPCD/classification.cfm?id=${encodeURIComponent(code)}`,
  cfr: (reg) => `https://www.ecfr.gov/current/title-21/section-${encodeURIComponent(reg)}`,
  recall: (ep, no) => `${API}/${ep}/enforcement.json?search=recall_number:%22${encodeURIComponent(no)}%22`,
};
export const DBS = [
  ["Drugs@FDA", "https://www.accessdata.fda.gov/scripts/cder/daf/index.cfm"],
  ["Purple Book (biologics)", "https://purplebooksearch.fda.gov/"],
  ["510(k) database", "https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfpmn/pmn.cfm"],
  ["PMA database", "https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfpma/pma.cfm"],
  ["De Novo database", "https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfpmn/denovo.cfm"],
  ["DailyMed (labels)", "https://dailymed.nlm.nih.gov/dailymed/"],
];
const kv = (rows) => `<dl class="fl-kv">${rows.filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
const more = (n, shown, what, url) => (n > shown ? `<p class="fl-more">${n} ${what} came back; the ${shown} shown are the newest. ${out(url, "See every record in openFDA")}.</p>` : "");

function drugCard(d) {
  const labels = d.labels.map((l) => `<div class="fl-label"><p class="fl-lh">Label${l.brand ? `: ${esc(noStrength(l.brand))}` : ""}${l.effective ? ` <span>version dated ${fmtDate(l.effective)} in openFDA</span>` : ""}</p>
${l.indications ? `<p class="fl-qk">Indications, as the label words them</p><blockquote class="fl-q">${esc(l.indications.text).replace(/\s+• /g, "<br>• ")}${l.indications.cut ? " […]" : ""}</blockquote>${l.indications.cut ? `<p class="fl-cut">${l.indications.why === "dose" ? "The quote stops before dose, strength or route wording, which this site does not show." : "Shortened."} Read the whole section on DailyMed.</p>` : ""}` : `<p class="fl-cut">The indications section could not be read from this record. Read it on DailyMed.</p>`}
<p class="fl-box${l.has_boxed ? " fl-box--yes" : ""}">${l.has_boxed ? `<strong>Boxed warning:</strong> ${esc(l.boxed)}` : "This label has no boxed warning section in openFDA."}</p>
<p class="fl-links">${out(LINK.label(l.set_id), "Full label on DailyMed")}</p></div>`).join("");
  return `<li class="fl-card"><p class="fl-kind">${esc(d.type_name)}</p><p class="fl-name">${esc(noStrength(d.brands.join(", ")) || noStrength(d.generic.join(", ")) || d.appl)}</p>
${kv([["Application", out(LINK.drug(d.appl), esc(d.appl.replace(/^([A-Z]+)/, "$1 ")))], ["Application first approved", d.approved ? `<time datetime="${d.approved}">${fmtDate(d.approved)}</time>` : "Date not in this record"], ["Active ingredient", esc(noStrength(d.generic.join(", ")))], ["Sponsor", esc(d.sponsor)], ["Marketing status", esc(d.status.join(", "))]])}
${d.brands.length > 1 || d.type !== "ANDA" ? `<p class="fl-cut">One application can cover several products and later uses, each approved by a supplement. The first approval date is the application's, not each product's.</p>` : ""}
${labels || (d.type === "ANDA" ? "" : `<p class="fl-cut">No label for this application came back from openFDA with this search. ${out("https://dailymed.nlm.nih.gov/dailymed/search.cfm?query=" + encodeURIComponent(d.brands[0] || d.generic[0] || ""), "Search DailyMed")}.</p>`)}</li>`;
}
const pmaCard = (r) => `<li class="fl-card"><p class="fl-kind">Premarket approval (PMA), original</p><p class="fl-name">${esc(noStrength(r.trade))}</p>
${kv([["PMA number", out(LINK.pma(r.id), esc(r.id))], ["Decision", `${r.code === "APPR" ? "Approved" : esc(r.code)}, <time datetime="${r.date}">${fmtDate(r.date)}</time>`], ["Device type", esc(r.generic)], ["Applicant", esc(r.applicant)], ["Review panel", esc(r.panel)]])}
<p class="fl-cut">Later changes come as supplements to this PMA. The approved uses are in the PMA record and its labeling.</p></li>`;
const suppCard = (r) => `<li class="fl-card"><p class="fl-kind">Name found in PMA supplements</p><p class="fl-name">${esc(uniq(r.trades.map(noStrength)).join("; "))}</p>
${kv([["PMA number", out(LINK.pma(r.id), esc(r.id))], ["Approved supplements naming it", String(r.n)], ["Newest of these", `<time datetime="${r.newest}">${fmtDate(r.newest)}</time>${r.reason ? `, “${esc(r.reason)}”` : ""}`], ["Device type", esc(r.generic)], ["Applicant", esc(r.applicant)]])}
<p class="fl-cut">A supplement approves a change to a device already approved under that PMA, such as a new product name, use or design. Open the PMA record for the original approval.</p></li>`;
const short = (s, n = 140) => (s.length > n ? s.slice(0, n - 3).replace(/[\s,;:(]+\S*$/, "") + " […]" : s);
const k510Card = (r) => `<li class="fl-card"><p class="fl-kind">510(k) premarket notification</p><p class="fl-name">${esc(short(noStrength(r.name)))}</p>
${kv([["510(k) number", out(LINK.k510(r.id), esc(r.id))], ["Decision", `${esc(r.decision)}, <time datetime="${r.date}">${fmtDate(r.date)}</time>`], ["Applicant", esc(r.applicant)], ["Device class", r.cls ? `Class ${esc(r.cls)}` : ""], ["Product code", esc(r.product_code)]])}
<p class="fl-cut">The cleared use is the "Indications for Use" in the 510(k) record, linked above.</p></li>`;
// A recalled product's name only: the description stops before any strength, unit or route wording.
const prodName = (p) => {
  const i = p.search(new RegExp(DOSE.source + String.raw`|\bfor (?:subcutaneous|intramuscular|intravenous|intradermal|oral|topical)\b|,`, "i"));
  if (i === 0) return "See the record for the product";
  const s = (i > 0 ? p.slice(0, i) : p).replace(/[\s,;:(]+$/, "");
  return s.length > 140 ? s.slice(0, 137).replace(/\s+\S*$/, "") + " […]" : s;
};
const CLASS_NAME = { 1: "Class I", 2: "Class II", 3: "Class III", N: "Not classified", U: "Unclassified" };
const clsCard = (r) => `<li class="fl-card fl-card--cls"><p class="fl-kind">Device classification (product code)</p><p class="fl-name">${esc(r.name)}</p>
${kv([["Product code", out(LINK.cls(r.code), esc(r.code))], ["Device class", esc(CLASS_NAME[r.cls] || r.cls)], ["Regulation", r.reg ? out(LINK.cfr(r.reg), `21 CFR ${esc(r.reg)}`) : "None listed"], ["Medical specialty", esc(r.specialty)]])}</li>`;
const recallCard = (r) => `<li class="fl-card fl-card--recall"><p class="fl-kind">${esc(r.cls || "Recall, not yet classified")} · ${esc(r.status)} · reported <time datetime="${r.date}">${fmtDate(r.date)}</time></p><p class="fl-name">${esc(r.firm)}</p>
<p class="fl-qk">Reason, as FDA wrote it</p><blockquote class="fl-q">${esc(r.reason)}</blockquote>
<p class="fl-prod">${esc(prodName(r.product))} <span>(product as FDA lists it, shortened; lots and strengths are in the record)</span></p>
<p class="fl-links">${out(LINK.recall(r.ep, r.no), `${esc(r.no)}, official record in openFDA`)}</p></li>`;

const PART = { cls: "device classification", k510Code: "510(k) clearances by product code", drug: "Drugs@FDA", label: "drug labels", pma: "device approvals (PMA)", pmaSupp: "PMA supplements", k510: "device clearances (510(k))", drugRecall: "drug recalls", deviceRecall: "device recalls" };
export function failNote(n) {
  if (!n.failed.length) return "";
  const limit = n.failed.some((f) => f.why === "limit");
  const parts = uniq(n.failed.map((f) => (/^label:/.test(f.part) ? "drug labels" : PART[f.part] || f.part))).join(", ");
  return `<p class="fl-warn" role="alert">${limit ? "openFDA's limit on searches from one connection was reached." : "openFDA did not answer part of this search."} Missing: ${esc(parts)}. ${limit ? "Wait a minute, then search again." : "Try again in a moment."} Nothing below is a finding about the missing part.</p>`;
}
export function noRecord(q, what) {
  return `<p class="fl-none">No ${what} record came back from openFDA for “${esc(q)}”. <strong>That is not a finding that the product is unapproved or uncleared.</strong> The search matches names as FDA recorded them, spellings and brand names vary, and openFDA does not hold every record.</p>`;
}

// One product's whole answer. `open` adds the open-recall section (live searches and the snapshot both show it).
export function render(n, lvl = 3) {
  const anyApproval = n.drugs.length || n.pma.length || n.k510.length || (n.supp || []).length || (n.cls || []).length || (n.k510c || []).length;
  const sec = (h, body) => `<section class="fl-sec"><h${lvl} class="fl-sh">${h}</h${lvl}>${body}</section>`;
  const parts = [];
  if ((n.cls || []).length) parts.push(sec(`Device type: ${esc(n.dtype.label)}`, `<p class="fl-cut">How FDA classifies this type of device, from its product classification records. The class sets the controls; each device still needs its own clearance or approval, and the cleared use is in its own record.</p><ul class="fl-list">${n.cls.map(clsCard).join("")}</ul>`));
  if ((n.k510c || []).length) parts.push(sec(`Newest 510(k) clearances of this device type`, `<ul class="fl-list">${n.k510c.map(k510Card).join("")}</ul>${more(n.nK510c, n.k510c.length, "510(k) records", n.urls.k510Code.replace("&limit=6", "&limit=100"))}`));
  if (n.drugs.length) parts.push(sec("Drug and biologic approvals", `<ul class="fl-list">${n.drugs.map(drugCard).join("")}</ul>${more(n.nDrug, n.drugs.length, "application records", n.urls.drug.replace("&limit=25", "&limit=100"))}`));
  if (n.pma.length) parts.push(sec("Device approvals (PMA)", `<ul class="fl-list">${n.pma.map(pmaCard).join("")}</ul>${more(n.nPma, n.pma.length, "original PMA records", n.urls.pma.replace("&limit=25", "&limit=100"))}`));
  if ((n.supp || []).length) parts.push(sec(n.pma.length ? "Also named in PMA supplements" : "Device approvals (PMA supplements)", `<ul class="fl-list">${n.supp.map(suppCard).join("")}</ul>`));
  if (n.k510.length) parts.push(sec("Device clearances (510(k))", `<ul class="fl-list">${n.k510.map(k510Card).join("")}</ul>${more(n.nK510, n.k510.length, "510(k) records", n.urls.k510.replace("&limit=25", "&limit=100"))}`));
  if (!anyApproval) parts.push(`${noRecord(n.q, "approval or clearance")}<p class="fl-tips">Try the generic name, the company name or a shorter name, or search FDA's own databases: ${DBS.map(([t, u]) => out(u, esc(t))).join(", ")}.</p>`);
  const failedRecall = n.failed.some((f) => /Recall/.test(f.part));
  parts.push(sec("Open recalls", n.recalls.length ? `<ul class="fl-list">${n.recalls.map(recallCard).join("")}</ul>${n.nRecalls > n.recalls.length ? `<p class="fl-more">${n.nRecalls} open recall records came back; the ${n.recalls.length} newest are shown.</p>` : ""}<p class="fl-cut">A recall covers only the firm, product and lots it names.</p>`
    : failedRecall ? `<p class="fl-cut">The recall search did not finish.</p>` : `<p class="fl-none">No open (“Ongoing”) recall naming “${esc(n.q)}” came back from FDA's enforcement reports. Closed recalls are not shown here; see <a href="/recalls/">Recalls</a>.</p>`));
  return failNote(n) + parts.join("");
}

// The one-line summary for a product in the saved list.
export function summary(n) {
  // Every brand application, oldest first (a name can sit under two applications, such as an injection and a tablet), and a
  // plain note when one application covers several products: its first approval date is not each product's (review, round 6).
  const ds = n.drugs.filter((x) => x.type !== "ANDA");
  const use = (ds.length ? ds : n.drugs.slice(0, 1)).slice().sort((a, b) => (a.approved || "9").localeCompare(b.approved || "9"));
  if (use.length) {
    const shown = use.slice(0, 2);
    const one = (x) => `${x.appl.replace(/^([A-Z]+)/, "$1 ")}${x.approved ? `, application first approved ${fmtDate(x.approved)}` : ""}`;
    const multi = shown.some((x) => x.brands.length > 1);
    return `${shown.map(one).join("; ")}${use.length > shown.length ? `; ${use.length - shown.length} more` : ""}${multi ? " (the application's date, not each product's)" : ""}${use.some((x) => x.labels.some((l) => l.has_boxed)) ? "; boxed warning" : ""}`;
  }
  if (n.pma.length) return n.nPma === 1 ? `PMA ${n.pma[0].id}, approved ${fmtDate(n.pma[0].date)}` : `${n.nPma} original PMAs, newest approved ${fmtDate(n.pma[0].date)}`;
  if ((n.supp || []).length) return `Named in supplements to ${n.supp.map((s) => s.id).join(", ")}`;
  if ((n.cls || []).length) return `Device type: ${n.cls.map((c) => `product code ${c.code}, ${CLASS_NAME[c.cls] || c.cls}`).join("; ")}`;
  if (n.k510.length) return `${n.nK510} 510(k) ${n.nK510 === 1 ? "record" : "records"}, newest ${fmtDate(n.k510[0].date)}`;
  return "No record came back";
}
