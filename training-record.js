// The training record (2026-12-30): the form fills in the sheet beside it. The entry stays in this browser (localStorage); nothing is sent.
const root = document.querySelector("[data-rec]"), form = document.getElementById("rec-form");
if (root && form) {
  const $ = (id) => document.getElementById(id);
  const KEY = `ch-rec:${root.dataset.rec}`, KEEP = +root.dataset.keep, DUE = +root.dataset.due;
  const people = $("rec-people"), body = $("rec-rows"), need = $("rec-need"), clear = $("rec-clear"), ics = $("rec-ics"), all = $("rec-all");
  const boxes = [...form.querySelectorAll(".rec-box")], empty = body.innerHTML;
  // Safari drops a click when the button's text is written again between press and release, and leaving a field does just that (2026-12-30).
  const label = (b, t) => { if (b.textContent !== t) b.textContent = t; };
  const DAY = 864e5, MAX = 60;
  // Dates are whole days, counted in UTC so that no clock change moves them.
  const day = (s) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ""); return m && +m[1] > 1990 ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3])) : null; };
  const iso = (d) => d.toISOString().slice(0, 10);
  const short = (d) => d.toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "short", day: "numeric" });
  const years = (d, n) => { const x = new Date(Date.UTC(d.getUTCFullYear() + n, d.getUTCMonth(), d.getUTCDate())); return x; }; // February 29 becomes March 1: never a day short
  const today = () => { const n = new Date(); return new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())); };

  let id = 0;
  const addPerson = (v = {}) => {
    const n = ++id, li = document.createElement("li");
    li.innerHTML = `<div class="rec-f"><label for="rp-n${n}">Name</label><input id="rp-n${n}" data-p="n" type="text" maxlength="80" autocomplete="off"></div><div class="rec-f"><label for="rp-j${n}">Job title</label><input id="rp-j${n}" data-p="j" type="text" maxlength="80" autocomplete="off"></div>${DUE ? `<div class="rec-f"><label for="rp-l${n}">Last trained</label><input id="rp-l${n}" data-p="l" type="date"></div>` : ""}<button type="button" class="rec-x" aria-label="Remove this person"><svg viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>`;
    for (const i of li.querySelectorAll("input")) i.value = v[i.dataset.p] || "";
    people.append(li);
    return li;
  };
  const read = () => ({
    f: Object.fromEntries([...form.elements].filter((e) => e.name && e.type !== "checkbox" && e.value.trim()).map((e) => [e.name, e.value.trim()])),
    c: boxes.map((b, i) => (b.checked ? i : -1)).filter((i) => i >= 0),
    p: [...people.children].map((li) => Object.fromEntries([...li.querySelectorAll("input")].map((i) => [i.dataset.p, i.value.trim()]))),
  });
  const used = (v) => Object.keys(v.f).length || v.c.length || v.p.some((x) => x.n || x.j || x.l);
  const fill = (v) => {
    for (const e of form.elements) if (e.name && e.type !== "checkbox") e.value = v.f?.[e.name] || "";
    boxes.forEach((b, i) => { b.checked = !!v.c?.includes(i); });
    people.replaceChildren();
    for (const x of v.p?.length ? v.p.slice(0, MAX) : [{}, {}, {}]) addPerson(x);
  };
  const list = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);

  let due = null, made = null; // made: the day this record was last changed, kept with it
  const draw = () => {
    const v = read(), d = day(v.f.date), here = v.p.filter((x) => x.n || x.j);
    const out = { ...v.f, date: d ? short(d) : "" };
    due = d && DUE ? new Date(+d + DUE * DAY) : null;
    if (due) out.due = short(due);
    if (!used(v)) made = null; else made ||= iso(today());
    v.m = made;
    // A record that has to outlast its own making counts from the later of the two days.
    const from = d && !DUE ? new Date(Math.max(+d, +day(made))) : d;
    if (d) { out.keep = short(years(from, KEEP)); out.made = short(day(made)); }
    for (const o of root.querySelectorAll("[data-o]")) o.textContent = out[o.dataset.o] || "";
    for (const li of root.querySelectorAll("[data-c]")) li.classList.toggle("is-on", v.c.includes(+li.dataset.c));
    let late = false;
    if (here.length) {
      body.replaceChildren(...here.map((x) => {
        const tr = document.createElement("tr"), l = day(x.l), gap = d && l ? Math.round((d - l) / DAY) : 0;
        late ||= DUE > 0 && gap > DUE;
        for (const t of [x.n, x.j, ...(DUE ? [l ? short(l) + (gap > DUE ? ` (${gap} days)` : "") : ""] : [])]) { const td = document.createElement("td"); td.textContent = t; tr.append(td); }
        return tr;
      }));
    } else body.innerHTML = empty;
    if ($("rec-lateset")) { $("rec-lateset").hidden = !late; $("rp-late").hidden = !late; }
    if (all) label(all, boxes.every((b) => b.checked) ? "Clear all" : `Tick all ${boxes.length}`);
    const miss = [];
    if (!d) miss.push("the date");
    if (boxes.length ? !v.c.length : !v.f.text) miss.push("what it covered");
    if (!v.f.trainer) miss.push(root.dataset.rec === "bbp" ? "the trainer's name" : "the trainer or course");
    if (boxes.length && !v.f.qual) miss.push("the trainer's qualifications");
    const half = here.filter((x) => !x.n || !x.j).length;
    if (!here.length) miss.push("who was there"); else if (half) miss.push(half === 1 ? "a name or job title for 1 person" : `a name or job title for ${half} people`);
    if (late && !v.f.late) miss.push("why it was late");
    const any = used(v), not = boxes.length - v.c.length;
    need.classList.toggle("is-done", any && !miss.length);
    need.textContent = !any ? "Fill in the form and the sheet fills with it." : miss.length ? `Still empty: ${list(miss)}.` : `${boxes.length ? "The four parts of the record are filled in" : "The date, trainer or course, content and people are filled in"}, for ${here.length} ${here.length === 1 ? "person" : "people"}.${boxes.length && not ? ` ${not} of the ${boxes.length} elements ${not === 1 ? "is" : "are"} not ticked.` : ""}${d > today() ? " The date of the training is still ahead." : ""}`;
    if (ics) ics.disabled = !due;
    return v;
  };
  let before = null;
  // A changed sheet is a new record: it carries the day of its last change, so one used again never shows an old day (2026-12-30).
  const save = (keep) => {
    if (keep !== true) made = iso(today());
    const v = draw();
    before = null; label(clear, "Clear"); clear.hidden = !used(v);
    try { if (used(v)) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch { /* private mode: it lasts for the visit */ }
  };

  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch { /* unreadable: start empty */ }
  fill(saved); made = day(saved.m) ? saved.m : null;
  form.hidden = false; $("rec-foot").hidden = false; root.classList.add("is-live");
  clear.hidden = !used(draw());

  form.addEventListener("input", save);
  form.addEventListener("change", save);
  form.addEventListener("submit", (e) => e.preventDefault());
  $("rec-add").addEventListener("click", () => { if (people.children.length < MAX) { addPerson().querySelector("input").focus(); draw(); } });
  // Enter goes on to the next person, as on paper.
  people.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || !e.target.matches("input")) return;
    e.preventDefault();
    const li = e.target.closest("li"), next = li.nextElementSibling || (people.children.length < MAX ? addPerson() : li);
    next.querySelector("input").focus();
  });
  people.addEventListener("click", (e) => {
    const x = e.target.closest(".rec-x");
    if (!x) return;
    const li = x.closest("li"), to = li.nextElementSibling || li.previousElementSibling;
    li.remove();
    if (!people.children.length) addPerson();
    (to?.isConnected ? to : people.firstElementChild).querySelector("input").focus();
    save();
  });
  all?.addEventListener("click", () => { const on = !boxes.every((b) => b.checked); for (const b of boxes) b.checked = on; save(); });
  // Clear can be taken back until the next change.
  clear.addEventListener("click", () => {
    if (before) { fill(before); made = before.m; save(true); return; }
    const v = { ...read(), m: made };
    fill({}); save();
    before = v; clear.textContent = "Undo clear"; clear.hidden = false;
  });
  ics?.addEventListener("click", () => {
    if (!due) return;
    const d = (x) => iso(x).replace(/-/g, ""), t = root.dataset.ics;
    const text = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ClinicHandbook//Training record//EN", "BEGIN:VEVENT", `UID:${root.dataset.rec}-${d(due)}@clinichandbook.com`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, "")}`, `DTSTART;VALUE=DATE:${d(due)}`, `DTEND;VALUE=DATE:${d(new Date(+due + DAY))}`, `SUMMARY:${t}`, "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${t}`, "TRIGGER:-P30D", "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([text], { type: "text/calendar" })), download: "training-due.ics" });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
}
