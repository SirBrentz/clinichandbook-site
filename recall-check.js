// The lot check on /recalls/: reads the records from the page itself, so nothing typed here leaves the browser.
import { check, read, allLots } from "/recall-check-core.js?v=60cc236a";

const form = document.getElementById("lc-form"), input = document.getElementById("lc-q"), out = document.getElementById("lc-out");
const label = document.querySelector(".lc-label");
const text = (el) => (el ? el.textContent.trim() : "");
let recs = null;
const load = () => {
  if (recs) return recs;
  const by = new Map();
  for (const li of document.querySelectorAll(".rc-prods li[data-rn]")) {
    const fam = text(li.closest(".rc-fam").querySelector("h2").firstChild), had = by.get(li.dataset.rn);
    if (had) { had.groups += " " + fam; continue; }
    const rc = li.closest(".rc");
    by.set(li.dataset.rn, { rn: li.dataset.rn, id: li.closest(".rc-fam").id, href: li.querySelector(".rc-no").href, name: text(li.querySelector("summary")), desc: text(li.querySelector(".rc-full")), lots: text(li.querySelector(".rc-lots")), firm: text(rc.querySelector(".rc-firm strong")), cls: text(rc.querySelector(".rc-class")), why: text(rc.querySelector(".rc-why > b")), date: text(rc.querySelector(".rc-date time")), groups: fam });
  }
  return (recs = [...by.values()]);
};
const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids); return n; };
const marked = (s, f) => { const i = f ? s.indexOf(f) : -1; return i < 0 ? [s] : [s.slice(0, i), el("mark", "", f), s.slice(i + f.length)]; };
const HOW = { lot: "This lot number is in the record", ndc: "This NDC is in the record", near: "A similar number is in the record", all: "This record covers all lots within expiry", name: "The name is in the record", group: "In this product group" };

const row = (h) => {
  const r = h.rec, a = el("a", "", r.rn), long = r.lots.length > 320, i = h.found ? r.lots.indexOf(h.found) : 0;
  a.href = r.href; a.target = "_blank"; a.rel = "noopener nofollow"; a.append(el("span", "vh", ", official record in openFDA (opens in a new tab)"));
  const from = long ? Math.max(0, i - 120) : 0, cut = long ? (from ? "…" : "") + r.lots.slice(from, from + 300) + "…" : r.lots;
  return el("li", "lc-hit",
    el("p", "lc-how", HOW[h.how]),
    el("p", "lc-name", r.name),
    el("p", "lc-who", `${r.firm.replace(/\.$/, "")}. ${r.cls}. Reported ${r.date}.`),
    el("p", "lc-desc", el("span", "", "Product, as FDA wrote it"), ...marked(r.desc, h.how === "ndc" ? h.found : "")),
    el("p", "lc-lots", el("span", "", "Lots, as FDA wrote it"), ...marked(cut, h.how === "lot" || h.how === "near" ? h.found : "")),
    el("p", "lc-why", el("span", "", "Reason, as FDA wrote it"), r.why),
    el("p", "lc-rec", "Recall ", a));
};
const MAX = 5;
const say = (w) => w.toLowerCase().replace(/^./, (c) => c.toUpperCase());
const many = (n, one, more) => (n === 1 ? one : `${n} ${more}`);
const show = (raw) => {
  const q = raw.trim().slice(0, 60), { kind, hits, exact, missing, other } = check(q, load()), { scope, fda } = form.dataset;
  const h = el("h3", "lc-h"), note = el("p", "lc-note");
  h.tabIndex = -1;
  const miss = () => { const a = el("a", "", "FDA Enforcement Report"); a.href = fda; a.target = "_blank"; a.rel = "noopener nofollow"; a.append(el("span", "vh", " (opens in a new tab)")); return ["This does not show that a product is not recalled. Check each character and type the whole number. ", scope + " FDA's own search of all its enforcement reports: ", a, "."]; };
  const n = hits.length, same = hits.filter((x) => x.how === "lot" || x.how === "ndc"), near = hits.filter((x) => x.how === "near"), rest = n - same.length - near.length;
  const open = load().filter((r) => allLots(r.lots) && !hits.some((x) => x.rec === r));
  let more = false;
  if (kind === "short") { h.textContent = "Type a little more"; note.textContent = "A lot number needs four characters or more, two of them digits. A name needs three letters."; }
  else if (kind === "date") { h.textContent = "That reads as a date"; note.textContent = "Type the lot number. Where a pharmacy builds its lot numbers from a date, type all of it, with what follows the date."; }
  else if (!n) { h.textContent = `No record here names “${q}”`; note.append(...miss()); more = true; }
  else if (kind === "name") { h.textContent = `“${q}”: ${many(n, "1 recalled product", "recalled products")}`; note.textContent = "A name is not a match by itself. A recall covers the lots in its record."; }
  else if (same.length) {
h.textContent = exact.map((e, k) => `“${e.typed}” ${k ? "" : "is "}in ${many(e.n, "a recall record", "recall records")}`).join(", ");
    const and = (xs) => xs.join(" and ");
    if (missing.length) note.append(`${and(missing.map((m) => `“${m}”`))} is not in any record here as typed. That does not show that a product is not recalled. `);
    if (other.length) note.append(`No record with this number names ${other.map(say).join(" ")}. ${n > same.length + near.length ? "The records that do are listed too. " : ""}`);
    note.append(exact.some((e) => e.how === "lot") ? "The number alone is not enough. The firm and the product in the record have to be the same too." : "An NDC names a product, not a lot. The recall covers the lots in its record.");
    more = missing.length > 0 || other.length > 0;
  }
  else { h.textContent = near.length ? `No exact match for “${q}”, but a similar number` : `No record here has that number, but ${many(rest, "1 product fits", "products fit")} the name`; note.append(...miss()); more = true; }
  out.replaceChildren(h, note);
  const ol = el("ol", "lc-hits"), add = (label, list) => { const b = el("button", "btn btn--line lc-more", label); b.type = "button"; b.addEventListener("click", () => { const at = ol.children.length; if (!ol.isConnected) b.before(ol); ol.append(...list.map(row)); b.remove(); ol.children[at].querySelector("a").focus({ preventScroll: true }); }); out.append(b); };
  if (n) { ol.append(...hits.slice(0, MAX).map(row)); out.append(ol); if (n > MAX) add(`Show ${n - MAX} more`, hits.slice(MAX)); }
  // A record that covers all lots names no number, so no number can find it: say so whenever there is no exact match.
  if (more && open.length) { out.append(el("p", "lc-open", `No number can match a record that covers all lots within expiry. This page has ${many(open.length, "1 such product", `${n ? "more " : ""}such products`)}, from ${[...new Set(open.map((r) => r.firm))].join(" and ")}.`)); add(many(open.length, "Show it", "products: show them").replace(/^(\d+) products: show them/, "Show those $1 products"), open.map((rec) => ({ rec, how: "all", found: "" }))); }
  out.hidden = false; h.focus({ preventScroll: true });
  const top = out.getBoundingClientRect().top; if (top > innerHeight * 0.6 || top < 80) out.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
};
// What is typed appears on the carton, on the line it belongs to.
const print = () => {
  const v = input.value.trim().slice(0, 40), parts = read(v), num = parts.nums.length + parts.runs.length > 0;
  const found = (parts.nums.length < 2 && !parts.names.length && parts.runs.length ? parts.runs.at(-1).join(" ") : parts.nums[0]) || (parts.runs[0] || []).join(" ");
  const at = !v ? "" : /^[\dO]{4,5}-[\dO]{3,4}(-[\dO]{1,2})?$/.test(found) ? "ndc" : num ? "lot" : parts.date && !parts.names.length ? "exp" : "name", shown = num ? found : v;
  for (const l of label.querySelectorAll("[data-l]")) { const on = l.dataset.l === at; l.classList.toggle("is-on", on); l.querySelector("b").textContent = on ? shown : ""; }
};
input.addEventListener("input", () => { print(); if (!input.value.trim()) { out.hidden = true; out.replaceChildren(); } });
form.addEventListener("submit", (e) => { e.preventDefault(); show(input.value); });
print();
