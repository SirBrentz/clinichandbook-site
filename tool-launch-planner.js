// Clinic launch planner. Every task links to the page of this site that states the fact and its source.
// Tasks only restate lines that are already on those pages. Answers and ticks stay in this browser.
import DATA from "/tool-launch-data.js?v=4d08172f";
import { roll, swapButton } from "/motion.js?v=2175c5ba";

const SITE = "https://clinichandbook.com";
const G = {
  open: ["Federal checklist", "/guides/opening-a-clinic/"],
  osha: ["Bloodborne pathogens guide", "/guides/osha-bloodborne-pathogens/"],
  clia: ["CLIA guide", "/guides/clia-waiver/"],
  dea: ["DEA guide", "/guides/dea-and-controlled-substances/"],
  hipaa: ["HIPAA guide", "/guides/hipaa-basics/"],
  fda: ["Toxins and fillers guide", "/guides/fda-injectables-status/"],
  glp: ["Compounded GLP-1 guide", "/guides/compounded-glp1/"],
  iv: ["IV therapy guide", "/guides/iv-therapy/"],
  ads: ["Advertising guide", "/guides/health-advertising/"],
  inj: ["Injection safety lesson", "/training/injection-safety/"],
  fdarep: ["Reporting to FDA lesson", "/training/reporting-to-fda/"],
  photos: ["Patient photos lesson", "/training/patient-photos-and-authorization/"],
  budget: ["Startup budget planner", "/tools/startup-budget/"],
  even: ["Break-even calculator", "/tools/break-even/"],
  claims: ["Claims checker", "/tools/claims-checker/"],
  own: ["Ownership by state", "/rules/ownership/"],
  who: ["Who can inject Botox and fillers, by state", "/rules/who-may-inject/"],
  sup: ["Supervision by state", "/rules/supervision/"],
  exam: ["Exam before treatment, by state", "/rules/good-faith-exam/"],
  tele: ["Telehealth exam, by state", "/rules/telehealth-exam/"],
};
const T = (slug, label) => [label, `/glossary/${slug}/`];
const OWNER = { md: "a physician", np: "an NP", pa: "a PA", rn: "an RN", lay: "not a clinician" };
const OWNER_AS = { np: "an NP", pa: "a PA", rn: "an RN", lay: "an owner who is not a clinician" };
const NON_MD = (a) => a.owner in OWNER_AS;
const TREAT = { md: "physicians", np: "NPs", pa: "PAs", rn: "RNs", lpn: "LPNs or LVNs", est: "estheticians", ma: "medical assistants" };
const C = (slug, label) => [label, `/training/tracks/${slug}/`];
const S = (slug, label) => [label, `/training/${slug}/`];

const PHASES = ["Before you sign a lease", "Structure and oversight", "Licenses and registrations", "Safety and training", "Records and privacy", "Marketing", "Opening week"];

// when(a) decides if a task is on your list. detail adds the lines on record for your state.
const TASKS = [
  // Before you sign a lease
  { id: "own", p: 0, t: (a) => (NON_MD(a) ? `First: find out if ${a.name || "your state"} lets ${OWNER_AS[a.owner]} own a clinic that offers medical treatments.` : `Find out who may own a clinic in ${a.name || "your state"}.`), l: [G.own, T("corporate-practice-of-medicine", "Corporate practice of medicine")], d: "ownership" },
  { id: "cpom", p: 0, t: () => "Learn what corporate practice of medicine means before you set up the company.", l: [T("corporate-practice-of-medicine", "Corporate practice of medicine")] },
  { id: "mso", p: 0, w: (a) => ["np", "pa", "rn", "lay", ""].includes(a.owner), t: () => "If a company will run the business side, read what a management services organization is, and the limits California's medical board sets. Ask your state board about yours.", l: [T("management-services-organization", "Management services organization")] },
  { id: "sites", p: 0, w: (a) => a.lab || a.cs, t: (a) => `Plan for each site: ${[a.lab && "a CLIA certificate of waiver is applied for at each location", a.cs && "DEA needs a separate registration for each place where controlled substances are dispensed"].filter(Boolean).join(", and ")}. ${a.lab && a.cs ? "Each rule lists exceptions." : "The rule lists exceptions."}`, l: [G.clia, G.dea], lw: (a) => [a.lab && G.clia, a.cs && G.dea].filter(Boolean) },
  { id: "money", p: 0, t: () => "Price the opening, and the month the clinic pays for itself.", l: [G.budget, G.even] },
  { id: "fed", p: 0, t: () => "Read the federal checklist once, end to end.", l: [G.open] },

  // Structure and oversight
  { id: "md", p: 1, t: () => "Read what a medical director is, and whether a non-owner physician may hold the role in your state.", l: [T("medical-director", "Medical director")] },
  { id: "np", p: 1, w: (a) => a.owner === "np" || a.treat.has("np"), t: (a) => `Check the nurse practitioner practice environment in ${a.name || "your state"}.`, l: [T("full-practice-authority", "What the practice labels mean")], d: "np" },
  { id: "cpa", p: 1, w: (a) => ["np", "pa"].includes(a.owner) || a.treat.has("np") || a.treat.has("pa"), t: () => "Find out if your NPs or PAs need a collaborative practice agreement.", l: [T("collaborative-practice-agreement", "Collaborative practice agreement")] },
  { id: "inject", p: 1, w: (a) => a.inj || a.treat.size > 0, t: (a) => `Check who may inject in ${a.name || "your state"}.`, l: [G.who], d: "who_may_inject" },
  { id: "sup", p: 1, w: (a) => [...a.treat].some((x) => x !== "md"), t: (a) => `Check supervision and delegation rules in ${a.name || "your state"}.`, l: [G.sup, T("delegation", "Delegation"), T("standing-order", "Standing order")], d: "supervision" },
  { id: "exam", p: 1, w: (a) => a.rx, t: () => "Find out what your state says about the exam before treatment, and about doing it by telehealth.", l: [G.exam, G.tele, T("good-faith-exam", "Good faith exam")], d: "exam" },
  { id: "scope", p: 1, w: (a) => ["rn", "lpn", "est", "ma"].some((x) => a.treat.has(x)), t: () => "Check each person's scope of practice with the board that licenses them.", l: [T("scope-of-practice", "Scope of practice")], d: "boards" },
  { id: "laser", p: 1, w: (a) => a.laser, t: (a) => `Read how FDA regulates medical lasers, then the laser lines on record for ${a.name || "your state"}.`, l: [T("medical-lasers", "Medical lasers")], d: "laser" },
  { id: "esth", p: 1, w: (a) => a.skin || a.treat.has("est"), t: () => "Read what an esthetician license covers and where it stops.", l: [C("estheticians", "Estheticians course"), T("microneedling-devices", "Microneedling devices")] },

  // Licenses and registrations
  { id: "boards", p: 2, t: (a) => `Find the boards that license your staff in ${a.name || "your state"}.`, l: [], d: "boards" },
  { id: "clia", p: 2, w: (a) => a.lab, t: () => "If you run only waived tests, apply for a CLIA certificate of waiver on Form CMS-116, through your State Agency.", l: [G.clia, T("clia-certificate-of-waiver", "CLIA certificate of waiver")] },
  { id: "cliadir", p: 2, w: (a) => a.lab, t: () => "Name a laboratory director, and follow the maker's instructions for each test.", l: [G.clia] },
  { id: "dea", p: 2, w: (a) => a.cs, t: () => "Register with DEA if you dispense a controlled substance, unless an exemption applies.", l: [G.dea, T("dea-registration", "DEA registration")] },
  { id: "deastate", p: 2, w: (a) => a.cs, t: () => "Check your state's own controlled substance registration and monitoring program rules.", l: [G.dea, T("prescription-drug-monitoring-program", "Drug monitoring program")] },
  { id: "ivmix", p: 2, w: (a) => a.iv, t: () => "FDA treats adding vitamins to an IV bag as sterile compounding. Ask your state boards of pharmacy, medicine and nursing what applies.", l: [G.iv] },
  // Compounded GLP-1 tasks: under Safety and training (loop 9), not Licenses and registrations.
  { id: "glp", p: 3, w: (a) => a.wl, t: () => "Read FDA's position on compounded semaglutide and tirzepatide, with its dates.", l: [G.glp] },
  { id: "compsrc", p: 3, w: (a) => a.wl || (a.stock && (a.iv || a.inj)), t: () => "If you buy compounded drugs, know the source. One 503A condition is a valid patient-specific prescription. FDA says a 503B outsourcing facility may distribute for office stock.", l: [T("compounding-503a", "503A compounding"), T("outsourcing-facility-503b", "503B outsourcing facility")] },

  // Safety and training
  { id: "ecp", p: 3, w: (a) => a.needles, t: () => "Write an Exposure Control Plan. Review it at least once a year, and when tasks change.", l: [G.osha] },
  { id: "hepb", p: 3, w: (a) => a.needles, t: () => "Make the hepatitis B vaccination available to exposed staff after training and within 10 working days of initial assignment.", l: [G.osha] },
  { id: "bbptrain", p: 3, w: (a) => a.needles, t: () => "Train exposed staff at assignment and at least once a year after.", l: [G.osha] },
  { id: "sharps", p: 3, w: (a) => a.needles, t: () => "Discard contaminated sharps into compliant containers, immediately or as soon as feasible.", l: [G.osha, T("sharps", "Sharps")] },
  { id: "afterstick", p: 3, w: (a) => a.needles, t: () => "Decide who arranges the medical evaluation after an exposure incident, such as a needlestick.", l: [G.osha] },
  { id: "onetime", p: 3, w: (a) => a.rx, t: () => "Teach the rule: one needle, one syringe, only one time.", l: [G.inj] },
  { id: "vials", p: 3, w: (a) => a.stock && a.rx, t: () => "Date opened multi-dose vials. Never keep a single-dose vial for later.", l: [G.inj] },
  { id: "lock", p: 3, w: (a) => a.cs, t: () => "Store controlled substances in a securely locked, substantially constructed cabinet.", l: [G.dea] },
  { id: "source", p: 3, w: (a) => a.inj, t: () => "FDA has warned of counterfeit Botox in multiple states. Know where your toxin comes from.", l: [G.fda] },
  { id: "medwatch", p: 3, w: (a) => a.rx || a.laser, t: () => "Name who decides on a MedWatch report to FDA, and a back-up.", l: [G.fdarep] },
  { id: "sheets-inj", p: 3, w: (a) => a.inj, t: () => "Have injectors read the label sheet for each toxin you use.", l: [["Injectables sheets", "/training/#g-injectables"]] },
  { id: "sheets-wl", p: 3, w: (a) => a.wl, t: () => "Have staff read the label sheet for each weight-loss drug you offer.", l: [["Weight management sheets", "/training/#g-weight-management"]] },
  { id: "sheets-cs", p: 3, w: (a) => a.cs, t: () => "Have staff read the label sheets for controlled drugs, such as testosterone and phentermine.", l: [S("testosterone-cypionate", "Testosterone sheet"), S("phentermine", "Phentermine sheet")] },
  { id: "c-mgr", p: 3, t: () => "Owner and manager: take the Managers and owners course.", l: [C("managers-and-owners", "Managers and owners")] },
  { id: "c-rx", p: 3, w: (a) => a.owner === "md" || ["md", "np", "pa"].some((x) => a.treat.has(x)), t: () => "Prescribers and the medical director: take their course.", l: [C("prescribers-and-medical-directors", "Prescribers and medical directors")] },
  { id: "c-rn", p: 3, w: (a) => ["np", "pa", "rn", "lpn"].some((x) => a.treat.has(x)), t: () => "Nurses and injectors: take their course.", l: [C("nurses-and-injectors", "Nurses and injectors")] },
  { id: "c-est", p: 3, w: (a) => a.skin || a.treat.has("est"), t: () => "Estheticians: take their course.", l: [C("estheticians", "Estheticians")] },

  // Records and privacy
  { id: "hipaa", p: 4, t: (a) => (a.billing ? "You plan to bill a health plan electronically. Sending claims electronically is a common example of what makes a provider a HIPAA covered entity. Confirm it, and do not decide this alone." : "Find out if HIPAA covers your clinic. Sending claims to a health plan electronically is a common example of what makes a provider a covered entity. Do not decide this alone."), l: [G.hipaa, T("hipaa-covered-entity", "Covered entity")] },
  { id: "baa", p: 4, t: () => "If HIPAA covers you: get satisfactory assurance, in a written contract or arrangement, from each business associate before you share patient information with it.", l: [G.hipaa, T("business-associate", "Business associate")] },
  { id: "npp", p: 4, t: () => "If HIPAA covers you: give each patient your notice of privacy practices no later than the date of the first service, and post it at your site. HHS has changed what the notice must contain, with compliance by July 19, 2027.", l: [G.hipaa] },
  { id: "risk", p: 4, t: () => "If HIPAA covers you: do a security risk analysis.", l: [G.hipaa] },
  { id: "breach", p: 4, t: () => "If HIPAA covers you: write down how you would report a breach.", l: [G.hipaa] },
  { id: "bbprec", p: 4, w: (a) => a.needles, t: () => "Keep training records 3 years, and employee medical records for the length of employment plus 30 years.", l: [G.osha] },
  { id: "dearec", p: 4, w: (a) => a.cs, t: () => "Keep controlled substance inventories and records for at least 2 years.", l: [G.dea] },
  { id: "photoform", p: 4, w: (a) => a.photos, t: () => "If HIPAA covers you: get a written authorization before you use patient photos or stories in marketing. A separate form is the simple way.", l: [G.photos] },
  { id: "photokeep", p: 4, w: (a) => a.photos, t: () => "Keep each signed authorization for six years from when it was created or last in effect, whichever is later.", l: [G.photos] },

  // Marketing
  { id: "evidence", p: 5, t: () => "Have evidence before you make a health or safety claim.", l: [G.ads, T("advertising-substantiation", "Substantiation")] },
  { id: "checker", p: 5, t: () => "Run your ads, posts and website text through the claims checker.", l: [G.claims] },
  { id: "endorse", p: 5, t: () => "Disclose clearly a material connection with anyone who endorses you, such as payment or a free treatment.", l: [G.ads] },
  { id: "typical", p: 5, w: (a) => a.photos, t: () => "If a testimonial shows results that are not typical, disclose what customers can generally expect. A \"results not typical\" line does not fix it.", l: [G.ads] },
  { id: "fullface", p: 5, w: (a) => a.photos, t: () => "Treat a full-face photo as identifying, even without a name.", l: [G.photos] },
  { id: "compclaim", p: 5, w: (a) => a.wl, t: () => "Do not call a compounded drug FDA-approved, or the same as a brand. FDA lists that claim as a warning sign.", l: [G.glp, S("semaglutide-wegovy", "Wegovy sheet")] },
  { id: "toxname", p: 5, w: (a) => a.inj, t: () => "Name the toxin product you use. Not every toxin is Botox.", l: [S("botox-cosmetic", "Botox Cosmetic sheet")] },
  { id: "ivclaim", p: 5, w: (a) => a.iv, t: () => "Have competent and reliable scientific evidence before you make a health claim about a drip.", l: [G.iv] },

  // Opening week
  { id: "c-front", p: 6, t: () => "Front desk: finish the Front desk course.", l: [C("front-desk", "Front desk")] },
  { id: "walk", p: 6, w: (a) => a.rx, t: () => "Walk each treatment room with the injection safety checklist.", l: [G.inj] },
  { id: "mwpost", p: 6, w: (a) => a.rx || a.laser, t: () => "Post the MedWatch link and FDA's number where the nurses can find them.", l: [G.fdarep] },
  { id: "dates", p: 6, w: (a) => a.needles || a.lab || a.cs, t: (a) => `Put the renewal dates on a calendar: ${[a.needles && "plan review and training (yearly)", a.lab && "CLIA waiver (2 years at most)", a.cs && "DEA inventory (at least every 2 years), DEA registration (36 months, after the first period)"].filter(Boolean).join(", ")}.`, l: [], lw: (a) => [a.needles && G.osha, a.lab && G.clia, a.cs && G.dea].filter(Boolean) },
  { id: "track", p: 6, t: () => "Track the first month against your break-even point.", l: [G.even] },
];

const KEY = "ch:" + location.pathname;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const form = $("plan-form"), list = $("plan-list");
const byState = Object.fromEntries(DATA.states.map((s) => [s.s, s]));

const sel = form.elements.state;
sel.insertAdjacentHTML("beforeend", DATA.states.map((s) => `<option value="${esc(s.s)}">${esc(s.n)}</option>`).join(""));

let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) {}
let done = saved.done || {};
const restore = (v) => {
  if (!v) return;
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === "checkbox") el.checked = (v[el.name] || []).includes(el.value);
    else if (el.type === "radio") el.checked = v[el.name] === el.value;
    else if (el.tagName === "SELECT" && v[el.name] != null) el.value = v[el.name];
  }
};
restore(saved.form);
// Arriving from a state page (?state=<slug>): that state is picked; the other answers stay as saved.
const fromState = (() => { const q = new URLSearchParams(location.search).get("state"); return q && byState[q] ? q : null; })();
if (fromState) sel.value = fromState;

const readForm = () => {
  const v = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === "checkbox") { v[el.name] = v[el.name] || []; if (el.checked) v[el.name].push(el.value); }
    else if (el.type === "radio") { if (el.checked) v[el.name] = el.value; else v[el.name] = v[el.name] || ""; }
    else v[el.name] = el.value;
  }
  return v;
};
const answers = (v) => {
  const svc = new Set(v.svc), st = byState[v.state] || null;
  const a = { st, name: st ? st.n : "", owner: v.owner || "", treat: new Set(v.treat), inj: svc.has("inj"), wl: svc.has("wl"), iv: svc.has("iv"), laser: svc.has("laser"), skin: svc.has("skin"), lab: svc.has("lab"), cs: svc.has("cs"), sharp: svc.has("sharp"), photos: v.more.includes("photos"), stock: v.more.includes("stock"), billing: v.more.includes("billing") };
  a.rx = a.inj || a.wl || a.iv || a.cs;
  a.needles = a.rx || a.lab || a.sharp;
  return a;
};

const link = ([label, href]) => `<a href="${esc(href)}" data-url="${esc(SITE + href)}">${esc(label)}</a>`;
const boardLinks = (st) => st.b.map(([n, u]) => `<a href="${esc(u)}" rel="noopener">${esc(n)}</a>`).join("");
const stateLink = (st) => `<a href="/rules/${esc(st.s)}/" data-url="${esc(SITE)}/rules/${esc(st.s)}/">Sources on the ${esc(st.n)} page</a>`;
const linesBox = (st, lines, note) => `<details class="rec"><summary>On record for ${esc(st.n)}: ${lines.length} ${lines.length === 1 ? "line" : "lines"}</summary><ul>${lines.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>${note ? `<p class="rec-note">${esc(note)}</p>` : ""}<p class="rec-src">${stateLink(st)}</p></details>`;
const none = (st, what) => `<div class="rec rec--none"><p>Not on record yet for ${esc(st.n)}: ${what}. Ask the board:</p><p class="rec-boards">${boardLinks(st)}</p></div>`;
const pickState = `<p class="rec rec--none">Pick your state above to see what is on record.</p>`;

const detail = (kind, a) => {
  const st = a.st;
  if (!kind) return "";
  if (!st) return pickState;
  if (kind === "boards") return `<div class="rec"><p class="rec-boards">${boardLinks(st)}</p><p class="rec-src">${stateLink(st)}</p></div>`;
  if (kind === "np") {
    const c = DATA.np[st.np];
    return c ? `<div class="rec"><p><strong>${esc(c[0])}</strong> (AANP's summary of state law). ${esc(c[1])}</p><p class="rec-src">${stateLink(st)}</p></div>` : none(st, "NP practice environment");
  }
  if (kind === "laser") {
    const lines = ["who_may_inject", "supervision", "exam"].flatMap((k) => (st.r[k] ? st.r[k].l : [])).filter((x) => /laser|IPL|light based/i.test(x));
    return lines.length ? linesBox(st, lines, "") : none(st, "laser lines");
  }
  const rec = st.r[kind];
  if (kind === "exam") {
    const lines = [...(rec ? rec.l : []), ...(st.r.telehealth_exam ? st.r.telehealth_exam.l : [])];
    const note = [rec && rec.n, st.r.telehealth_exam && st.r.telehealth_exam.n].filter(Boolean)[0] || "";
    return lines.length ? linesBox(st, lines, note) : none(st, "the exam before treatment");
  }
  const what = { ownership: "who may own a clinic", who_may_inject: "who may inject", supervision: "supervision" }[kind];
  // Who may inject: the lines travel with the same reading note as the state page, so a quoted line is never read as permission.
  const note = kind === "who_may_inject" ? [rec && rec.n, "Being named in a line is not permission. Read each line and its source. Your board decides."].filter(Boolean).join(" ") : rec && rec.n;
  return rec ? linesBox(st, rec.l, note) : none(st, what);
};

let current = [], ans = null, shown = new Set(), lastOwner = null;
// On a phone the list folds: "Do first" stays open, later phases show their heading and count until tapped.
// Which phases are open is kept in this browser. Copy and Print always give every task.
const NARROW = matchMedia("(max-width: 640px)");
const OPEN_KEY = KEY + ":open";
let openPh = (() => { try { const v = JSON.parse(localStorage.getItem(OPEN_KEY)); return new Set((Array.isArray(v) ? v : [0]).map(String)); } catch (e) { return new Set(["0"]); } })();

// A block only the picked state has (Indiana's medical spa chapter): its own phase, right after Licenses and registrations,
// one task per line in the state page's order. A task is the line as written there, linked to that line and its source.
// Ticks are kept per state (the id carries the state), and a state without such a block gets no phase at all.
const xTasks = (a) => (a.st && a.st.x ? a.st.x.flatMap((x) => x.l.map(([text, anchor]) => ({ id: `${a.st.s}-${anchor}`, p: "x-" + x.k, t: () => text, l: [[`Its line on the ${a.st.n} page`, `/rules/${a.st.s}/#${anchor}`]] }))) : []);
const phases = (a) => {
  const list = PHASES.map((name, i) => ({ id: String(i), name }));
  const extra = a.st && a.st.x ? a.st.x.map((x) => ({ id: "x-" + x.k, name: `${a.st.n}: ${x.h}`, x })) : [];
  list.splice(3, 0, ...extra);
  return list.map((ph) => ({ ...ph, tasks: current.filter((t) => String(t.p) === ph.id) })).filter((ph) => ph.tasks.length);
};
const phIntro = (x, st) => `<div class="ph-intro">${x.d.length ? `<ul class="ph-dates">${x.d.map(([date, who, text, anchor]) => `<li><strong>${esc(date)}.</strong> ${esc(who)}: ${esc(text)} <a href="/rules/${esc(st.s)}/#${esc(anchor)}" data-url="${esc(SITE)}/rules/${esc(st.s)}/#${esc(anchor)}">The line</a></li>`).join("")}</ul>` : ""}<p class="rec-note">Each task below is one line on the ${esc(st.n)} page, as written there. Follow its link to read the source.</p></div>`;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ form: readForm(), done })); } catch (e) {} };

const render = () => {
  ans = answers(readForm());
  current = [...TASKS.filter((t) => !t.w || t.w(ans)), ...xTasks(ans)];
  const openDetails = new Set([...list.querySelectorAll("details[open]")].map((d) => d.closest("[data-id]").dataset.id));
  list.innerHTML = phases(ans).map((ph, i) => {
    const ts = ph.tasks, first = ph.id === "0";
    const fold = NARROW.matches, shut = fold && !openPh.has(ph.id);
    const head = `<span class="ph-n"><b>${i + 1}</b><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.2 10.4l3.3 3.3 6.4-6.6"/></svg></span><span class="ph-name">${esc(ph.name)}</span>${first ? `<span class="ph-first">Do first</span>` : ""}<small class="ph-count"></small>`;
    return `<section class="phase${first ? " phase--first" : ""}${ph.x ? " phase--state" : ""}${shut ? " is-shut" : ""}" data-phase="${esc(ph.id)}"><h3>${fold ? `<button type="button" class="ph-toggle" aria-expanded="${!shut}" aria-controls="ph-${esc(ph.id)}">${head}<span class="ph-chev" aria-hidden="true"></span></button>` : head}</h3>${ph.x ? phIntro(ph.x, ans.st) : ""}<ul class="tasks" id="ph-${esc(ph.id)}">${ts.map((t) => {
      const links = t.lw ? t.lw(ans) : t.l;
      return `<li class="task${done[t.id] ? " is-done" : ""}${shown.has(t.id) ? "" : " is-new"}${t.id === "own" && NON_MD(ans) ? " is-key" : ""}" data-id="${t.id}"><label><input type="checkbox" ${done[t.id] ? "checked" : ""}><span class="box" aria-hidden="true"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.2 10.4l3.3 3.3 6.4-6.6"/></svg></span><span class="tt"><span class="tx">${esc(t.t(ans))}</span></span></label>${links.length ? `<p class="task-links">${links.map(link).join("")}</p>` : ""}${detail(t.d, ans)}</li>`;
    }).join("")}</ul></section>`;
  }).join("");
  // The roadmap (tools-polish, 2026-12-20): one stop per stage, the same stages as the list below, each with its count.
  // A stop opens its stage and goes to it. Ticks fill each stop (progress()).
  $("lp-road").innerHTML = phases(ans).map((ph, i) => `<li class="lp-stop${ph.id === "0" ? " lp-stop--first" : ""}" data-phase="${esc(ph.id)}"><a class="lp-go" href="#ph-${esc(ph.id)}"><span class="lp-node" aria-hidden="true"><b>${i + 1}</b><svg viewBox="0 0 20 20"><path d="M5.2 10.4l3.3 3.3 6.4-6.6"/></svg></span><span class="lp-nm">${esc(ph.name).replace("registrations", "regis&shy;trations")}</span><span class="lp-ct"></span><span class="lp-bar" aria-hidden="true"><i></i></span></a></li>`).join("");
  shown = new Set(current.map((t) => t.id));
  for (const id of openDetails) { const d = list.querySelector(`[data-id="${id}"] details`); if (d) d.open = true; }
  // An owner who is not a physician sees the ownership lines open: it is the question that decides the rest.
  if (NON_MD(ans) && ans.owner !== lastOwner) { const d = list.querySelector('[data-id="own"] details'); if (d) d.open = true; }
  lastOwner = ans.owner;
  progress();
};

// The count rolls digit by digit to its new figure, like the other figures on the site (motion.js).
let shownK = null;
const setCount = (k) => {
  const el = $("done-n");
  const from = shownK === null ? String(k) : String(shownK);
  shownK = k;
  el.textContent = String(k);
  roll(el, from);
};
let barReady = false, barW = "0%";
const progress = () => {
  const n = current.length, k = current.filter((t) => done[t.id]).length;
  setCount(k);
  $("total-n").textContent = String(n);
  const bar = $("bar"), w = (n ? (k / n) * 100 : 0) + "%";
  barW = w;
  // The hairline advances by transform only, so a tick never moves the layout.
  const sx = (v) => `scaleX(${parseFloat(v) / 100})`;
  if (barReady) bar.style.transform = sx(w); else { barReady = true; requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.transform = sx(barW); })); }
  const pb = $("progress");
  pb.setAttribute("aria-valuenow", String(k)); pb.setAttribute("aria-valuemax", String(n));
  $("plan-out").classList.toggle("is-complete", n > 0 && k === n);
  $("plan-fin").hidden = !(n > 0 && k === n);
  for (const sec of list.querySelectorAll(".phase")) {
    const ids = [...sec.querySelectorAll("[data-id]")].map((li) => li.dataset.id);
    const k2 = ids.filter((id) => done[id]).length, full = k2 === ids.length;
    sec.classList.toggle("is-complete", full);
    sec.querySelector(".ph-count").textContent = full ? "Done" : `${k2} of ${ids.length}`;
    // The phase head's hairline fills in brand to the share ticked (transform only, CSS).
    sec.querySelector("h3").style.setProperty("--pf", ids.length ? String(k2 / ids.length) : "0");
    const stop = $("lp-road").querySelector(`[data-phase="${CSS.escape(sec.dataset.phase)}"]`);
    if (stop) {
      stop.classList.toggle("is-complete", full);
      stop.classList.toggle("is-started", k2 > 0);
      stop.style.setProperty("--pf", ids.length ? String(k2 / ids.length) : "0");
      stop.querySelector(".lp-ct").textContent = full ? "Done" : `${k2} of ${ids.length}`;
    }
  }
  const a = ans, svc = [a.inj && "injectables", a.wl && "weight-loss medication", a.iv && "IV therapy", a.laser && "lasers or devices", a.skin && "skin care only", a.lab && "lab tests", a.cs && "controlled substances", a.sharp && "other sharps"].filter(Boolean);
  const who = [...a.treat].map((x) => TREAT[x]).filter(Boolean);
  $("summary").textContent = `${a.name || "No state picked"}. Owner: ${OWNER[a.owner] || "not decided"}. Treats: ${who.length ? who.join(", ") : "not picked"}. ${svc.length ? svc.join(", ").replace(/^./, (c) => c.toUpperCase()) : "No services picked"}.`;
};

list.addEventListener("click", (e) => {
  const b = e.target.closest(".ph-toggle");
  if (!b) return;
  const sec = b.closest(".phase"), i = sec.dataset.phase, open = sec.classList.toggle("is-shut") === false;
  b.setAttribute("aria-expanded", String(open));
  if (open) openPh.add(i); else openPh.delete(i);
  try { localStorage.setItem(OPEN_KEY, JSON.stringify([...openPh])); } catch (err) {}
});
// A stop on the roadmap opens its stage (if folded) and goes to it; the link still works without this.
$("lp-road").addEventListener("click", (e) => {
  const a = e.target.closest(".lp-go");
  if (!a) return;
  e.preventDefault();
  const sec = list.querySelector(`.phase[data-phase="${CSS.escape(a.closest(".lp-stop").dataset.phase)}"]`);
  if (!sec) return;
  if (sec.classList.contains("is-shut")) sec.querySelector(".ph-toggle")?.click();
  sec.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  const f = sec.querySelector(".ph-toggle") || sec.querySelector(".task input");
  f?.focus({ preventScroll: true });
});
NARROW.addEventListener?.("change", () => render());
list.addEventListener("change", (e) => {
  const box = e.target.closest(".task input[type=checkbox]");
  if (!box) return;
  const li = box.closest("[data-id]");
  if (box.checked) done[li.dataset.id] = 1; else delete done[li.dataset.id];
  li.classList.toggle("is-done", box.checked);
  if (box.checked) { li.classList.remove("just"); void li.offsetWidth; li.classList.add("just"); setTimeout(() => li.classList.remove("just"), 900); }
  const sec = li.closest(".phase"), was = sec.classList.contains("is-complete");
  save(); progress();
  const k = current.filter((t) => done[t.id]).length;
  $("status").textContent = k === current.length ? "Every task ticked." : !was && sec.classList.contains("is-complete") ? `${sec.querySelector(".ph-name").textContent}: done.` : `${k} of ${current.length} done.`;
});
form.addEventListener("change", () => { render(); save(); });
form.addEventListener("submit", (e) => e.preventDefault());

$("clear-ticks").addEventListener("click", () => {
  if (!Object.keys(done).length) return;
  if (!confirm("Clear every tick on this list?")) return;
  done = {}; save(); render(); $("status").textContent = "Ticks cleared.";
});
$("start-over").addEventListener("click", () => {
  if (!confirm("Clear your answers and every tick?")) return;
  form.reset(); done = {}; try { localStorage.removeItem(KEY); } catch (e) {} render(); $("status").textContent = "Answers and ticks cleared.";
});

const asText = () => {
  const out = ["Clinic launch plan, from clinichandbook.com/tools/launch-planner/", $("summary").textContent, "A starting map, not legal advice. State and local requirements go beyond this list.", `${current.filter((t) => done[t.id]).length} of ${current.length} done.`];
  phases(ans).forEach((ph) => {
    const ts = ph.tasks;
    out.push("", ph.name.toUpperCase());
    if (ph.x) for (const [date, who, text, anchor] of ph.x.d) out.push(`${date}. ${who}: ${text} ${SITE}/rules/${ans.st.s}/#${anchor}`);
    for (const t of ts) {
      out.push(`[${done[t.id] ? "x" : " "}] ${t.t(ans)}`);
      const links = (t.lw ? t.lw(ans) : t.l).map(([, h]) => SITE + h);
      if (t.d && ans.st) links.push(`${SITE}/rules/${ans.st.s}/`);
      for (const h of [...new Set(links)]) out.push("    " + h);
    }
  });
  return out.join("\n");
};
// Copy becomes its result for a moment (motion.js): the label lifts out, "Copied" with a check square takes its place, then
// the label returns. The status line under the buttons says it too, for screen readers.
const copyBtn = $("copy");
const copySwap = swapButton(copyBtn, { lClass: "cp-l", rClass: "cp-ok", doneClass: "is-copied", reserve: ["Copied"] });
$("copy").addEventListener("click", async () => {
  const text = asText();
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
    const ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
    try { ok = document.execCommand("copy"); } catch (e2) {}
    ta.remove();
  }
  $("status").textContent = ok ? "Copied as text." : "Copy did not work in this browser. Use Print instead.";
  if (ok) copySwap.show("Copied");
});
$("print").addEventListener("click", () => print());
if (fromState) save();
let wasOpen = [];
addEventListener("beforeprint", () => { wasOpen = [...list.querySelectorAll("details")].map((d) => d.open); list.querySelectorAll("details").forEach((d) => (d.open = true)); });
addEventListener("afterprint", () => { list.querySelectorAll("details").forEach((d, i) => (d.open = !!wasOpen[i])); });

render();
