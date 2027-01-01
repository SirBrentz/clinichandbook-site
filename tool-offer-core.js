// Offer comparer (2026-12-31): the rows, the arithmetic, the questions and the plain-text copy, with no page in sight.
// tools/tool-pages.mjs draws the empty board from ROWS at build time; tool-compare-offers.js runs the page; tests/run.py checks the sums.
// Rules: a blank is "not stated" and is never counted as 0. Money is counted in cents. Nothing here ranks anything but a total.
const PICK = {
  basis: [["whole", "Everything quoted"], ["unit", "One unit"], ["syringe", "One syringe"], ["vial", "One vial"], ["session", "One session"], ["area", "One area"], ["pack", "A package of sessions"]],
  every: [["month", "Month"], ["week", "Week"], ["2weeks", "2 weeks"], ["4weeks", "4 weeks"], ["quarter", "3 months"], ["year", "Year"]],
  yn: [["y", "Yes"], ["n", "No"]],
};
PICK.pay = [["once", "Once"], ...PICK.every];
const PER_YEAR = { month: 12, week: 52, "2weeks": 26, "4weeks": 13, quarter: 4, year: 1, once: 1 };
const MANY = { unit: "units", syringe: "syringes", vial: "vials", session: "sessions", area: "areas", pack: "sessions" };

const ZERO = "Type 0 if it is free, included or not needed. Leave it blank if nobody said.";
// A row: [key, type, label, the question to ask when it is blank, small hint]. Types: money, count, text, or a PICK list.
const TERMS = [
  ["term", "count", "Minimum term, in months", "Is there a minimum term, and how many months is it?", "0 if there is none"],
  ["notice", "text", "Notice needed to cancel", "How do I cancel, how much notice do you need, and does this renew by itself?"],
  ["leave", "text", "Cost of leaving early", "What do I pay if I leave before the term ends?"],
  ["lasts", "text", "How long this price lasts", "How long does this price last, and what is it after that?"],
];
const YEAR = (extra, ask) => [
  ["start", "money", "Joining or setup fee", "Is there a joining, enrollment or setup fee?"],
  ["annual", "money", "Yearly fee", "Is there a yearly fee on top of the regular payments, and when is it charged?"],
  ["extra", "money", extra, ask],
  ["off", "money", "Money off in year one", "", "Leave blank if none"],
];
export const MODES = {
  treatment: { name: "Treatment", total: "Total", groups: [
    ["The price", "", [
      ["price", "money", "Price offered", "What is the price?"],
      ["basis", "basis", "That price is for", "What is the price for: one unit, one session, or everything we talked about?"],
      ["n", "count", "How many", "How many units, syringes or sessions is that for?", "As the offer says it"],
    ]],
    ["Costs on top", ZERO, [
      ["consult", "money", "Consultation or exam fee", "Is there a consultation or exam fee, and does it come off the price if I go ahead?"],
      ["member", "money", "Membership this price needs", "Does this price need a membership, and what does that cost?"],
      ["follow", "money", "Follow-up visit fee", "Is a follow-up visit included, or is there a fee?"],
      ["other", "money", "Other required fees", "Are there other required fees, such as numbing, supplies, a room fee or tax?"],
    ]],
    ["What you get", "", [
      ["product", "text", "Product or device", "What is the full name of the product or device?"],
      ["who", "text", "Who does it, and their license", "Who does the treatment, and what license do they hold?"],
      ["after", "yn", "A number to call afterwards", "Who do I call with a problem after the visit?"],
    ]],
    ["The terms", "", [
      ["expiry", "text", "When it expires", "Does the price or package expire, and when?"],
      ["refund", "yn", "Refund if you stop or cancel", "What is refunded if I cancel or stop partway?"],
    ]],
  ] },
  membership: { name: "Membership", total: "First year", groups: [
    ["The price", "", [
      ["price", "money", "Regular payment", "How much is each regular payment?"],
      ["basis", "every", "Charged every", "How often is that charged: every month, or every 4 weeks?"],
    ]],
    ["Costs on top", ZERO, YEAR("Other required costs in year one", "Are there other required costs, such as an exam, a key card or a minimum purchase?")],
    ["What you get", "", [
      ["covers", "text", "What the payment covers", "What exactly does the regular payment cover?"],
      ["carry", "yn", "Unused visits or credits carry over", "Do unused visits or credits carry over, or do they expire?"],
    ]],
    ["The terms", "", TERMS],
  ] },
  program: { name: "Health program", total: "First year", groups: [
    ["The price", "", [
      ["price", "money", "Program payment", "How much is each payment?"],
      ["basis", "pay", "Charged every", "Is that one payment, or charged every month?"],
    ]],
    ["Costs on top", ZERO, YEAR("Tests and visits not included", "Which tests or visits cost extra, and what do they add up to in the first year?")],
    ["What you get", "", [
      ["tests", "text", "Tests included", "Which tests are included, and how often?"],
      ["explain", "text", "Who explains the results", "Who goes over the results with me, what license do they hold, and for how long?"],
      ["care", "yn", "Follow-up when a result needs it", "What happens if a result needs follow-up, and who pays for it?"],
      ["earns", "yn", "Clinic earns from extras it suggests", "Do you earn money from the extra tests, products or referrals you suggest?"],
    ]],
    ["The terms", "", TERMS],
  ] },
};
export const optionsOf = (type) => PICK[type] || null;
export const rowsOf = (mode) => MODES[mode].groups.flatMap(([, , rows]) => rows);
export const LETTER = ["A", "B", "C"];
export const nameOf = (o, i) => (o.name || "").trim() || `Offer ${LETTER[i]}`;

// "$1,250.50" -> 1250.5; "" -> null (not stated); anything unreadable, negative or above ten million -> NaN.
export const readNum = (s) => {
  const t = String(s ?? "").trim().replace(/^\$\s*/, "");
  if (!t) return null;
  if (!/^(\d+|\d{1,3}(,\d{3})+)?(\.\d*)?$/.test(t) || !/\d/.test(t)) return NaN;
  const n = parseFloat(t.replace(/,/g, ""));
  return n <= 1e7 ? n : NaN;
};
const val = (s) => { const n = readNum(s); return Number.isFinite(n) ? n : null; };
const cents = (s) => { const n = val(s); return n === null ? null : Math.round(n * 100); };
export const usd = (c) => "$" + (c / 100).toLocaleString("en-US", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
const plural = (n, one, many) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
export const isEmpty = (mode, o) => !rowsOf(mode).some(([k]) => String(o[k] ?? "").trim());

// One offer. lines: what was added, in order. missing: the costs nobody stated. total is null while the price itself is open.
export const sum = (mode, o) => {
  const p = cents(o.price), b = o.basis || "", lines = [], missing = [], notes = [];
  let base = null, why = "", each = null, amount = null;
  if (p === null) why = "no price yet";
  else if (!b) why = mode === "treatment" ? "the offer does not say what the price is for" : "the offer does not say how often it is charged";
  else if (mode === "treatment") {
    const n = val(o.n), kind = b === "pack" ? "session" : b;
    if (b === "whole") { base = p; lines.push(["Price offered", p]); amount = { kind: "whole", n: 1, words: "everything quoted" }; }
    else if (b === "pack") {
      base = p; lines.push([n ? `Package of ${plural(n, "session", "sessions")}` : "Package", p]);
      if (n) { each = Math.round(p / n); notes.push(`${usd(p)} ÷ ${n} = ${usd(each)} a session`); }
      amount = { kind, n: n || null, words: n ? plural(n, "session", "sessions") : "a package, number of sessions not stated" };
    } else if (!n) why = `the offer does not say how many ${MANY[b]}`;
    else { base = Math.round(p * n); each = p; lines.push([`${n} × ${usd(p)}`, base]); amount = { kind, n, words: plural(n, b, MANY[b]) }; }
  } else {
    const t = PER_YEAR[b]; base = p * t;
    lines.push([b === "once" ? "One payment" : t === 1 ? "One payment a year" : `${t} payments × ${usd(p)}`, base]);
  }
  for (const [k, type, label] of rowsOf(mode)) {
    if (type !== "money" || k === "price" || k === "off") continue;
    const c = cents(o[k]);
    lines.push([label, c]);
    if (c === null) missing.push(label);
  }
  let total = base === null ? null : lines.reduce((a, [, c]) => a + (c || 0), 0);
  const off = mode === "treatment" ? null : cents(o.off);
  if (off && total !== null) { const used = Math.min(off, total); lines.push(["Money off in year one", -used]); total -= used; }
  if (mode !== "treatment" && base !== null && b !== "once") {
    const annual = cents(o.annual), m = val(o.term);
    notes.push(`Each later year at the same prices: ${usd(base + (annual || 0))}${annual === null ? ", plus any yearly fee" : ""}`);
    if (m) { const c = Math.round((base / 12) * m); notes.push(`Regular payments over the ${m}-month minimum: ${["month", "quarter", "year"].includes(b) ? "" : "about "}${usd(c)}`); }
  }
  return { total, why, lines, missing, notes, each, amount, complete: total !== null && !missing.length };
};

// What may be said about the totals, in words. It names a lower total only when every cost is stated and the offers are for
// the same amount (and, for units, the same named product). It never says which offer is better.
const list = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a.at(-1));
export const verdict = (mode, offers) => {
  const q = offers.map((o, i) => ({ o, n: nameOf(o, i), s: sum(mode, o) })).filter((x) => !isEmpty(mode, x.o));
  if (!q.length) return "";
  const open = q.filter((x) => x.s.total === null);
  if (open.length) return `No total yet for ${list(open.map((x) => `${x.n} (${x.s.why})`))}.`;
  const part = q.filter((x) => x.s.missing.length);
  const say = (x) => `${x.n} leaves ${plural(x.s.missing.length, "cost", "costs")} unstated`;
  if (q.length === 1) return part.length ? `${say(q[0])}, so the real total can be higher.` : "Every cost on this offer is stated.";
  if (part.length) return `${list(part.map(say))}, so ${part.length === 1 ? "its total" : "those totals"} can still go up. Ask before you compare.`;
  if (mode === "treatment") {
    const a = q.map((x) => x.s.amount);
    if (a.some((x) => x.kind !== a[0].kind || x.n !== a[0].n || x.n === null)) return `The offers are for different amounts (${list(q.map((x) => `${x.n}: ${x.s.amount.words}`))}), so these totals do not compare like for like.`;
    const pr = q.map((x) => (x.o.product || "").trim().toLowerCase());
    if (a[0].kind === "unit" && (pr.includes("") || new Set(pr).size > 1)) return "These offers are priced by the unit and do not name the same product. Units of different products are not the same size, so the totals do not compare like for like.";
    if (!pr.includes("") && new Set(pr).size > 1) return "The offers name different products or devices, so these totals do not compare like for like.";
  }
  const r = [...q].sort((x, y) => x.s.total - y.s.total), lo = r[0], next = r[1], of = mode === "treatment" ? "total" : "first-year cost";
  if (r.at(-1).s.total === lo.s.total) return `On these numbers each offer has the same ${of}, ${usd(lo.s.total)}.`;
  if (next.s.total === lo.s.total) return `On these numbers ${lo.n} and ${next.n} have the same ${of}, ${usd(r[2].s.total - lo.s.total)} less than ${r[2].n}.`;
  return `On these numbers the ${of} of ${lo.n} is ${list(r.slice(1).map((x) => `${usd(x.s.total - lo.s.total)} less than ${x.n}`))}.`;
};

export const WRITTEN = "Can I have the price and all of these terms in writing before I pay?";
// The questions an offer leaves open: what the total needs first, then the other costs, then the rest, in board order.
export const questions = (mode, o) => rowsOf(mode).filter(([k, type, , q]) => {
  if (!q) return false;
  if (mode === "treatment" && k === "n" && o.basis === "whole") return false;
  const v = String(o[k] ?? "").trim();
  if (type === "money") return cents(v) === null;
  if (type === "count") return val(v) === null || (k === "n" && !val(v));
  return !v;
}).map(([, , , q]) => q).concat(WRITTEN);
export const message = (qs) => `Hello, before I decide on your offer, can you answer ${qs.length === 1 ? "this" : "these"}?\n\n${qs.map((q, i) => `${i + 1}. ${q}`).join("\n")}\n\nThank you.`;

export const cell = (mode, [k, type], o) => {
  if (mode === "treatment" && k === "n" && o.basis === "whole") return "Does not apply";
  const v = String(o[k] ?? "").trim();
  if (k === "off" && !v) return "None";
  if (type === "money") { const c = cents(v); return c === null ? "Not stated" : usd(c); }
  if (type === "count") { const n = val(v); return n === null ? "Not stated" : n.toLocaleString("en-US"); }
  if (PICK[type]) return PICK[type].find(([x]) => x === v)?.[1] || "Not stated";
  return v || "Not stated";
};
export const figure = (s) => (s.total === null ? "No total yet" : s.missing.length ? `${usd(s.total)} or more` : usd(s.total));
export const plain = (mode, offers) => {
  const M = MODES[mode], out = [];
  offers.forEach((o, i) => {
    if (isEmpty(mode, o)) return;
    const s = sum(mode, o);
    out.push(`${nameOf(o, i).toUpperCase()}`, `${M.total}: ${figure(s)}`, ...rowsOf(mode).map((r) => `${r[2]}: ${cell(mode, r, o)}`), ...s.notes, "");
  });
  if (!out.length) return "";
  return `${out.join("\n")}\n${verdict(mode, offers)}\n\nAdded up at clinichandbook.com/tools/compare-offers/`;
};

export const EXAMPLE = {
  treatment: [
    { name: "Clinic A", price: "900", basis: "pack", n: "3", consult: "0", follow: "0", product: "", who: "", after: "y", expiry: "12 months", refund: "" },
    { name: "Clinic B", price: "310", basis: "session", n: "3", consult: "75", member: "0", follow: "0", other: "0", product: "Device named in the offer", who: "A registered nurse", after: "y", expiry: "Does not expire", refund: "y" },
  ],
  membership: [
    { name: "Gym A", price: "39", basis: "month", start: "79", annual: "49", extra: "0", covers: "Gym floor and classes", carry: "", term: "12", notice: "30 days, in writing", leave: "", lasts: "" },
    { name: "Gym B", price: "45", basis: "month", start: "0", annual: "0", extra: "0", covers: "Gym floor and classes", carry: "n", term: "0", notice: "Before the next payment", leave: "Nothing", lasts: "One year, then the posted price" },
  ],
  program: [
    { name: "Program A", price: "1,800", basis: "once", start: "0", annual: "0", extra: "", tests: "One blood panel", explain: "", care: "", earns: "", term: "0", notice: "", leave: "", lasts: "" },
    { name: "Program B", price: "129", basis: "month", start: "250", annual: "0", extra: "0", tests: "Two blood panels a year", explain: "A nurse practitioner, 30 minutes", care: "y", earns: "n", term: "6", notice: "30 days", leave: "The rest of the term", lasts: "One year" },
  ],
};

// The board's rows for one kind of offer, as HTML. The build draws the first kind with it; the page redraws with it.
const H = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const escHtml = H;
export const rowHtml = ([k, type, label, , hint], n = 2) => {
  const opts = PICK[type], id = `of-l-${k}`;
  const field = (i) => {
    const at = `data-k="${k}" data-i="${i}" aria-labelledby="${id} of-n-${i}"${hint ? ` aria-describedby="${id}-h"` : ""} autocomplete="off"`;
    if (opts) return `<select ${at}><option value="">Not stated</option>${opts.map(([v, t]) => `<option value="${v}">${H(t)}</option>`).join("")}</select>`;
    if (type === "text") return `<textarea ${at} rows="1" maxlength="160" placeholder="Not stated"></textarea>`;
    return `<input type="text" inputmode="decimal" maxlength="12" ${at} placeholder="${k === "off" ? "None" : "Not stated"}">`;
  };
  return `<div class="of-row of-row--${type === "money" ? "money" : opts ? "pick" : type}"><p class="of-l" id="${id}">${H(label)}${hint ? ` <small id="${id}-h">${H(hint)}</small>` : ""}</p>${[0, 1, 2].map((i) => `<div class="of-c" data-col="${i}"${i < n ? "" : " hidden"}>${field(i)}</div>`).join("")}</div>`;
};
export const boardHtml = (mode, n = 2) => {
  const g = MODES[mode].groups, set = ([h, note, rows], j) => `<div class="of-g" role="group" aria-labelledby="of-g-${j}"><h3 class="of-gh" id="of-g-${j}">${H(h)}</h3>${note ? `<p class="of-gn">${H(note)}</p>` : ""}${rows.map((r) => rowHtml(r, n)).join("")}</div>`;
  return g.slice(0, 2).map(set).join("") + `<details class="of-more" id="of-more"><summary><span>More details</span><small>What you get, and the terms</small></summary>${g.slice(2).map((x, j) => set(x, j + 2)).join("")}</details>`;
};
// The comparison as a real table, for paper.
export const tableHtml = (mode, offers) => {
  const on = offers.map((o, i) => [o, i]).filter(([o]) => !isEmpty(mode, o));
  if (!on.length) return "";
  const M = MODES[mode];
  return `<table class="of-tab"><caption>${H(M.name)}: ${on.length === 1 ? "one offer" : `${on.length} offers`}</caption><thead><tr><td></td>${on.map(([o, i]) => `<th scope="col">${H(nameOf(o, i))}</th>`).join("")}</tr></thead><tbody><tr class="of-tt"><th scope="row">${M.total}</th>${on.map(([o]) => `<td>${figure(sum(mode, o))}</td>`).join("")}</tr>${rowsOf(mode).map((r) => `<tr><th scope="row">${H(r[2])}</th>${on.map(([o]) => `<td>${H(cell(mode, r, o))}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
};
