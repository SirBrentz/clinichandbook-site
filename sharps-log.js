// The sharps injury log (2026-12-30): three questions say if the clinic needs one, then the form fills the sheet. It stays in this browser; nothing is sent.
const root = document.querySelector("[data-log]"), form = document.getElementById("lg-form"), check = document.getElementById("lg-check");
if (root && form && check) {
  const $ = (id) => document.getElementById(id);
  const KEY = "ch-sharps-log", MAX = 60, F = JSON.parse(root.dataset.log), cases = $("lg-cases"), sheet = $("lg-sheet"), clear = $("lg-clear"), need = $("lg-need");
  const day = (s) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ""); return m && +m[1] > 1990 ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3])) : null; };
  const short = (d) => d.toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "short", day: "numeric" });
  const clock = (s) => { const m = /^(\d\d):(\d\d)/.exec(s || ""); return m ? `${+m[1] % 12 || 12}:${m[2]} ${+m[1] < 12 ? "AM" : "PM"}` : ""; };
  const list = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const picked = (k) => check.querySelector(`[name="lg-${k}"]:checked`)?.value || "";
  // Safari drops a click when the button's text is written again between press and release, and leaving a field does just that (2026-12-30).
  const label = (b, t) => { if (b.textContent !== t) b.textContent = t; };
  const isCa = () => picked("ca") === "y";
  const mine = () => F.filter((f) => f[4] !== "ca" || isCa());

  let id = 0;
  const addCase = (v = {}) => {
    const n = ++id, li = el("li");
    li.innerHTML = `<div class="lg-ch"><h3></h3><button type="button" class="rec-x" aria-label="Remove this case"><svg viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button></div><div class="lg-fs"></div>`;
    for (const [k, label, , kind, ca, wide] of F) {
      const w = el("div", `rec-f${wide ? " lg-w" : ""}`), l = el("label", "", label);
      if (ca) w.dataset.ca = "";
      if (k === "area") w.dataset.area = "";
      const i = el(kind === "area" ? "textarea" : Array.isArray(kind) ? "select" : "input");
      if (Array.isArray(kind)) i.append(new Option("Choose one", ""), ...kind.map((x) => new Option(x, x))); else if (kind === "area") { i.rows = 3; i.maxLength = 600; } else { i.type = kind; if (kind === "text") i.maxLength = 200; }
      i.id = l.htmlFor = `lg-${k}${n}`; i.dataset.k = k; i.autocomplete = "off"; i.value = v[k] || "";
      w.append(l, i); li.querySelector(".lg-fs").append(w);
    }
    cases.append(li);
    return li;
  };
  const read = () => ({
    q: { ca: picked("ca"), size: picked("size"), ind: picked("ind") }, clinic: $("lg-clinic").value.trim(),
    c: [...cases.children].map((li) => Object.fromEntries([...li.querySelectorAll("[data-k]")].map((i) => [i.dataset.k, i.value.trim()]).filter((x) => x[1]))),
  });
  const typed = (v) => !!v.clinic || v.c.some((x) => Object.keys(x).length);
  const fill = (v, q) => {
    if (q) for (const r of check.querySelectorAll("input")) r.checked = v.q?.[r.name.slice(3)] === r.value;
    $("lg-clinic").value = v.clinic || "";
    cases.replaceChildren();
    for (const x of v.c?.length ? v.c.slice(0, MAX) : [{}]) addCase(x);
  };

  const draw = () => {
    const v = read(), ca = isCa(), fs = mine();
    // The answer: one question leads to the next, and only the outcome that applies is on the page.
    const has = (k) => check.querySelector(`[data-q="${k}"]`);
    has("size").hidden = v.q.ca !== "n"; has("ind").hidden = v.q.ca !== "n" || v.q.size !== "y";
    const out = ca ? "ca" : v.q.ca !== "n" ? "" : v.q.size === "n" ? "small" : v.q.size !== "y" ? "" : { y: "exempt", n: "need", u: "find" }[v.q.ind] || "";
    for (const o of root.querySelectorAll("[data-out]")) o.hidden = o.dataset.out !== out;
    for (const o of root.querySelectorAll("[data-for]")) o.hidden = (o.dataset.for === "ca") !== ca;
    for (const o of cases.querySelectorAll("[data-ca]")) o.hidden = !ca;
    for (const o of cases.querySelectorAll("[data-k=op1]")) if (o.closest("li").querySelector("[data-k=prot]").value !== "It had none" && !o.value) o.closest(".rec-f").hidden = true;
    for (const o of cases.querySelectorAll("[data-area]")) o.classList.toggle("lg-w", !ca); // alone on its row on the federal form
    $("lg-law").textContent = ca ? "8 CCR 5193(c)(2)" : "29 CFR 1910.1030(h)(5)";

    const used = v.c.filter((x) => fs.some((f) => x[f[0]])), dates = used.map((x) => day(x.date)), known = dates.filter(Boolean).sort((a, b) => a - b);
    const yrs = [...new Set(known.map((d) => d.getUTCFullYear()))], last = known.at(-1);
    $("lg-o-clinic").textContent = v.clinic;
    $("lg-o-year").textContent = yrs.join(", ");
    // Federal: five years after the end of the year. California: five years from the incident; the last one on the sheet decides. February 29 becomes March 1.
    $("lg-o-keep").textContent = !last ? "" : short(ca ? new Date(Date.UTC(last.getUTCFullYear() + 5, last.getUTCMonth(), last.getUTCDate())) : new Date(Date.UTC(last.getUTCFullYear() + 5, 11, 31)));
    const show = used.length ? used : Array.from({ length: ca ? 1 : 4 }, () => ({}));
    sheet.replaceChildren(...show.map((x, i) => {
      const li = el("li"), dl = el("dl", "rp-d");
      for (const [k, , name, , , wide] of fs) {
        const l = el("div", `rp-l${wide || (k === "area" && !ca) ? " rp-l--w" : ""}`), d = k === "date" ? day(x.date) : null;
        l.append(el("dt", "", name), el("dd", "", k === "date" ? (d ? short(d) : "") : k === "time" ? clock(x.time) : x[k] || "")); dl.append(l);
      }
      li.append(el("p", "rp-k", `Case ${i + 1}`), dl);
      return li;
    }));
    [...cases.children].forEach((li, i) => { li.querySelector("h3").textContent = `Case ${i + 1}`; li.querySelector(".rec-x").hidden = cases.children.length < 2; });

    const NAME = { date: "the date", time: "the time", device: "the device", area: "the work area", how: "how it happened", job: "the job classification", proc: "the procedure", body: "the body part", prot: "the built-in protection", op1: "the employee's opinion on built-in protection", op2: "the employee's opinion on other controls" };
    // The rule asks for the first opinion only when the sharp had no protection.
    const open = (x) => (k) => NAME[k] && !x[k] && (k !== "op1" || x.prot === "It had none");
    const miss = used.map((x, i) => [i + 1, fs.map((f) => f[0]).filter(open(x)).map((k) => NAME[k])]).filter((m) => m[1].length);
    need.classList.toggle("is-done", used.length > 0 && !miss.length && (ca || yrs.length < 2));
    need.textContent = !used.length ? "Fill in the form and the sheet fills with it, or print it empty for a pen."
      : !ca && yrs.length > 1 ? `The dates fall in ${list(yrs)}. The federal log goes by calendar year: keep one sheet for each.`
      : miss.length ? `Still empty in case ${miss[0][0]}: ${list(miss[0][1])}.${miss.length > 1 ? ` ${miss.length - 1} more ${miss.length === 2 ? "case has" : "cases have"} empty lines.` : ""}`
      : `Every line is filled in for ${used.length} ${used.length === 1 ? "case" : "cases"}.`;
    return v;
  };
  let before = null;
  const save = () => {
    const v = draw();
    before = null; label(clear, "Clear"); clear.hidden = !typed(v);
    try { if (typed(v) || v.q.ca) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch { /* private mode: it lasts for the visit */ }
  };

  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch { /* unreadable: start empty */ }
  fill(saved, true);
  check.hidden = form.hidden = $("lg-foot").hidden = false; root.classList.add("is-live");
  clear.hidden = !typed(draw());
  for (const f of [form, check]) { f.addEventListener("input", save); f.addEventListener("change", save); f.addEventListener("submit", (e) => e.preventDefault()); }
  $("lg-add").addEventListener("click", () => { if (cases.children.length < MAX) { const li = addCase(); draw(); li.querySelector("input").focus(); } });
  cases.addEventListener("click", (e) => {
    const x = e.target.closest(".rec-x");
    if (!x) return;
    const li = x.closest("li"), to = li.nextElementSibling || li.previousElementSibling;
    li.remove(); save(); to?.querySelector("input").focus();
  });
  // Clear can be taken back until the next change. The answers about the clinic stay.
  clear.addEventListener("click", () => {
    if (before) { const v = before; fill(v); save(); return; }
    const v = read();
    fill({}); save();
    before = v; clear.textContent = "Undo clear"; clear.hidden = false;
  });
}
