// /lab/next/: the living handbook. The h1 is a sentence with two words to choose ("I'm [your role] in [your state].").
// Choosing one opens a short list under the word (a listbox; the state list has a type-to-filter box, a combobox);
// the clinic answers through world.js (world:go: the room for the role, the map with the state lifted), and the answer
// is written as lines under the sentence. Every line is the site's own: course facts are read from the course page,
// state facts from the state page, and a line whose data is missing is left out. The choice is kept in this browser
// (localStorage "ch:handbook"); an inline script in the page writes the words back before the first paint.
import { roll, calm } from "/motion.js?v=196f01ba";

const root = document.documentElement;
const hero = document.querySelector(".nx-hero");
const copy = hero && hero.querySelector(".nx-copy");
const list = document.getElementById("nx-lines");
const reset = hero && hero.querySelector(".nx-reset");
const KEY = "ch:handbook";
const NX = (window.__next = { ready: false, role: null, state: null, renders: 0 });
const ARROW = '<svg viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M1 7h11M8 3l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/></svg>';

// Roles: the words on the home page's role links, the course each leads to, the room of the clinic that is theirs and
// the two or three pages beside the course (from the home page, the explorer and the course pages).
const ROLES = [
  { k: "new", label: "New to the field", line: "I want to work in a clinic", say: "new to the field", view: "clinic", lead: { name: "Careers", href: "/careers/", v: "Roles, pay and the way in", go: "See the roles" }, links: [["/careers/front-desk/", "Front desk coordinator"], ["/careers/medical-assistant/", "Medical assistant"], ["/careers/registered-nurse/", "Registered nurse (RN)"]] },
  { k: "desk", label: "Front desk", line: "I answer the phone and book visits", say: "on the front desk", view: "front-desk", course: "front-desk", links: [["/training/phone-and-follow-up/", "Phones, messages and follow-up calls"], ["/training/plain-language/", "Plain language and inviting questions"]] },
  { k: "esth", label: "Esthetician", line: "I do the skin care, the devices and often the photos", say: "an esthetician", view: "treatment-room", course: "estheticians", subj: "who_may_inject", links: [["/careers/esthetician/", "Esthetician"], ["/training/patient-photos-and-authorization/", "Patient photos, stories and marketing: the HIPAA authorization"]] },
  { k: "nurse", label: "Nurse or injector", line: "I treat and teach patients", say: "a nurse or injector", view: "treatment-room", course: "nurses-and-injectors", subj: "who_may_inject", links: [["/training/injection-safety/", "Safe injection practices: needles, syringes and vials"], ["/guides/osha-bloodborne-pathogens/", "Bloodborne pathogens: what OSHA requires of a clinic"]] },
  { k: "rx", label: "Prescriber", line: "I examine the patient and write the order", say: "a prescriber", view: "medication-room", course: "prescribers-and-medical-directors", subj: "exam", links: [["/rules/good-faith-exam/", "Good faith exam rules by state"], ["/guides/compounded-glp1/", "Compounded semaglutide and tirzepatide: what FDA says"]] },
  { k: "mgr", label: "Managing", line: "I run the day to day", say: "managing a clinic", view: "office", course: "managers-and-owners", subj: "supervision", links: [["/tools/claims-checker/", "Claims checker"], ["/guides/hipaa-basics/", "HIPAA basics for a clinic"]] },
  { k: "own", label: "Owning", line: "I own or plan to open a clinic", say: "a clinic owner", view: "office", subj: "ownership", lead: { name: "Checklist", href: "/tools/launch-planner/", v: "Clinic launch planner", m: "A checklist by state and service, then the budget.", go: "Build your checklist" }, course: "managers-and-owners", links: [["/tools/startup-budget/", "Startup budget planner"], ["/rules/ownership/", "Who may own a medspa, by state"]] },
];
const ROLE = Object.fromEntries(ROLES.map((r) => [r.k, r]));
// A person in the model, tapped: the role they stand for. A room tapped: the role that works there.
const FIG = { "front-desk": "desk", injector: "nurse", manager: "mgr", owner: "own" };
// And back: the person in the room who stands for the role chosen, stepped up and named.
const FIG_OF = Object.fromEntries(Object.entries(FIG).map(([f, k]) => [k, f]));
const roleGo = (k) => ({ view: ROLE[k].view, fig: FIG_OF[k] || null });
const ROOM = { "front-desk": "desk", "treatment-room": "nurse", "medication-room": "rx", office: "mgr" };

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const docs = new Map();
const page = (url) => {
  if (!docs.has(url)) docs.set(url, fetch(url).then((r) => (r.ok ? r.text() : Promise.reject(new Error(url + " " + r.status)))).then((t) => new DOMParser().parseFromString(t, "text/html")));
  return docs.get(url).catch((e) => { docs.delete(url); throw e; });
};
// The course, as its own page states it: title, "5 modules. 28 questions. About 86 minutes.", and the first module.
const course = async (slug) => {
  const d = await page(`/training/tracks/${slug}/`);
  const m = ((d.querySelector(".meta-line") || {}).textContent || "").match(/(\d+) modules?\. (\d+) questions?\. About (\d+) minutes/);
  const h = d.querySelector("h1"), start = d.querySelector("#course-next");
  return { title: h ? h.textContent.trim() : null, href: `/training/tracks/${slug}/`, start: start ? start.getAttribute("href") : null, modules: m ? +m[1] : null, minutes: m ? +m[3] : null };
};
// The state, as its own page states it: the boards linked, the date they were checked, and each topic at a glance.
const stateFacts = async (name) => {
  const s = STATES[name];
  const d = await page(`/rules/${s.slug}/`);
  const boards = d.querySelectorAll(".boards dd a[href^='http']").length;
  const note = [...d.querySelectorAll(".sub-note")].map((n) => n.textContent).join(" ");
  const checked = (note.match(/Links checked ([A-Z][a-z]+ \d{1,2}, \d{4})/) || [])[1] || null;
  const topics = [...d.querySelectorAll(".glance > div")].map((div) => {
    const a = div.querySelector("a.st--rec"), dt = div.querySelector("dt");
    const n = a ? +((a.textContent.match(/(\d+) lines? on record/) || [])[1] || 0) : 0;
    return { label: dt ? dt.textContent.trim() : "", href: a ? a.getAttribute("href") : null, n };
  });
  return { slug: s.slug, r: !!s.r, boards, checked, topics, lines: topics.reduce((a, t) => a + t.n, 0), onTopics: topics.filter((t) => t.n).length };
};
const SUBJ_LABEL = { who_may_inject: "Who may inject", exam: "Exam before treatment", supervision: "Supervision and delegation", ownership: "Who may own the clinic" };

let STATES = {};
const NAMES = () => Object.keys(STATES);
const sel = { role: null, state: null, last: null };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(sel)); } catch (e) {} };

// ---------- the world ----------
const tell = (detail) => document.dispatchEvent(new CustomEvent("world:go", { detail }));
const drive = (kind) => {
  if (root.dataset.world !== "live") return;
  if (kind === "state" && sel.state) tell({ view: "your-state", state: sel.state });
  else if (sel.role) tell(roleGo(sel.role));
  else if (sel.state) tell({ view: "your-state", state: sel.state });
  else tell({ view: "clinic" });
};

// ---------- the answer ----------
const ln = (key, k, v, m = "", go = "", cls = "") => `<li class="nx-ln${cls ? " " + cls : ""}" data-key="${esc(key)}"><span class="nx-k">${k}</span>${v}${m ? `<span class="nx-m">${m}</span>` : ""}${go}</li>`;
const vlink = (href, text, arrow = false) => `<a class="nx-v" href="${esc(href)}">${esc(text)}${arrow ? ARROW : ""}</a>`;
const golink = (href, text) => `<a class="nx-go" href="${esc(href)}">${esc(text)}</a>`;
const num = (n) => `<b class="nx-n">${n}</b>`;
const DEFAULT = list ? list.innerHTML : "";
let token = 0;
async function render({ animate = true } = {}) {
  const my = ++token;
  NX.renders++;
  const role = sel.role && ROLE[sel.role], name = sel.state;
  if (reset) reset.hidden = !role && !name;
  if (!role && !name) { paint(DEFAULT, animate); return; }
  list.classList.add("is-busy");
  const [c, s] = await Promise.all([role && role.course ? course(role.course).catch(() => null) : null, name ? stateFacts(name).catch(() => null) : null]);
  if (my !== token) return;
  list.classList.remove("is-busy");
  const out = [];
  if (role) {
    if (role.lead) out.push(ln(`lead:${role.k}`, esc(role.lead.name), vlink(role.lead.href, role.lead.v), role.lead.m ? esc(role.lead.m) : "", golink(role.lead.href, role.lead.go)));
    if (c && c.title) {
      const m = c.modules && c.minutes ? `${num(c.modules)} modules, about ${num(c.minutes)} minutes` : "";
      out.push(ln(`course:${role.course}`, "Course", vlink(c.href, c.title), m, c.start ? golink(c.start, role.lead ? "Start" : "Start module 1") : ""));
    }
    const links = role.links.slice(0, role.lead && c ? 1 : 2);
    links.forEach(([href, text], i) => out.push(ln(`link:${href}`, i ? "" : "Read next", vlink(href, text, true), "", "", "nx-ln--link")));
  }
  if (name && s) {
    const st = `${s.r ? '<i class="nx-sq" aria-hidden="true"></i>Rules on record' : '<i class="nx-sq nx-sq--off" aria-hidden="true"></i>Not on record yet'}`;
    const m = s.r ? `${num(s.lines)} lines on record across ${num(s.onTopics)} topics` : "Boards only so far";
    out.push(ln(`state:${name}`, esc(name), `<span class="nx-v">${st}</span>`, m, golink(`/rules/${s.slug}/`, `Open ${name}`), "nx-ln--state"));
    if (s.boards) out.push(ln(`boards:${name}`, "Boards", `<a class="nx-v" href="/rules/${esc(s.slug)}/#regulators">${num(s.boards)} official board ${s.boards === 1 ? "link" : "links"}${ARROW}</a>`, s.checked ? `Checked ${esc(s.checked)}` : "", "", "nx-ln--link"));
    if (role && role.subj) {
      const lab = SUBJ_LABEL[role.subj], t = s.topics.find((x) => x.label === lab);
      if (t) out.push(ln(`subj:${role.subj}:${name}`, `In ${esc(name)}`, t.href ? vlink(`/rules/${s.slug}/${t.href}`, t.label, true) : `<span class="nx-v">${esc(t.label)}</span>`, t.n ? `${num(t.n)} ${t.n === 1 ? "line" : "lines"} on record` : "Not on record yet", "", ""));
    }
  }
  paint(out.join(""), animate);
}
// Lines already shown stay; new lines are drawn in, one after another, and their figures roll up from zero.
let shown = new Map();
function paint(html, animate) {
  const tpl = document.createElement("template");
  tpl.innerHTML = html;
  const next = [...tpl.content.children].map((li) => [li.dataset.key, li.outerHTML, li]);
  const keep = new Map([...list.children].map((li) => [li.dataset.key, li]));
  const same = (key, sig) => shown.get(key) === sig && keep.has(key);
  list.replaceChildren(...next.map(([key, sig, li]) => (same(key, sig) ? keep.get(key) : li)));
  const fresh = next.filter(([key, sig]) => !(shown.get(key) === sig && keep.has(key))).map(([, , li]) => li);
  shown = new Map(next.map(([key, sig]) => [key, sig]));
  let i = 0;
  for (const li of fresh) {
    if (!animate || calm()) continue;
    li.style.setProperty("--i", i++);
    li.classList.add("is-in");
    li.addEventListener("animationend", () => li.classList.remove("is-in"), { once: true });
    for (const b of li.querySelectorAll(".nx-n")) roll(b, b.textContent.replace(/\d/g, "0"));
  }
  NX.painted = Date.now();
}

// ---------- the sentence ----------
const slots = {};
const setWord = (kind, animate) => {
  const a = slots[kind];
  if (!a) return;
  const w = a.querySelector(".nx-w");
  const text = kind === "role" ? (sel.role ? ROLE[sel.role].say : "your role") : sel.state || "your state";
  if (w.textContent !== text) {
    // The new words step in one after another, each drawn left to right; the line breaks stay the plain text's.
    if (animate && !calm()) {
      w.innerHTML = text.split(" ").map((x, j) => `<span class="nx-wd" style="--j:${j}">${esc(x)}</span>`).join(" ");
      const last = w.lastElementChild;
      last && last.addEventListener("animationend", () => { if (w.textContent === text) w.textContent = text; }, { once: true });
    } else w.textContent = text;
  }
  // The word is the button's name, so the heading still reads as one sentence.
  a.classList.toggle("is-set", kind === "role" ? !!sel.role : !!sel.state);
};
function choose(kind, v, { animate = true, world = true } = {}) {
  sel[kind] = v;
  if (v) sel.last = kind;
  NX.role = sel.role; NX.state = sel.state;
  save();
  setWord(kind, animate);
  render({ animate });
  if (world) drive(kind);
}

// ---------- the picker ----------
// One listbox per word, opened under it. Role: the list takes focus (arrows, Home, End, a letter jumps, Enter picks,
// Escape closes). State: a text box filters the 51 (a combobox; the list follows the arrows from the box).
let open = null;
function makePicker(kind) {
  const a = slots[kind];
  const pop = document.createElement("div");
  pop.className = "nx-pop";
  pop.id = `nx-pop-${kind}`;
  pop.hidden = true;
  const lb = document.createElement("ul");
  lb.className = "nx-lb";
  lb.id = `nx-lb-${kind}`;
  lb.setAttribute("role", "listbox");
  lb.tabIndex = -1;
  lb.setAttribute("aria-label", kind === "role" ? "Your role" : "Your state");
  const items = kind === "role" ? ROLES.map((r) => ({ v: r.k, html: `<b>${esc(r.label)}</b><span>${esc(r.line)}</span>`, text: r.label })) : NAMES().map((n) => ({ v: n, html: `<b>${esc(n)}</b>`, text: n, rec: !!STATES[n].r }));
  for (const [i, it] of items.entries()) {
    const li = document.createElement("li");
    li.className = "nx-opt";
    li.id = `nx-o-${kind}-${i}`;
    li.setAttribute("role", "option");
    li.dataset.v = it.v;
    li.innerHTML = it.html + (it.rec ? '<span class="vh">, rules on record</span>' : "");
    if (it.rec) { const tag = document.createElement("i"); tag.textContent = "On record"; tag.setAttribute("aria-hidden", "true"); li.querySelector("b").after(tag); }
    lb.append(li);
  }
  const opts = [...lb.children];
  let find = null, none = null;
  if (kind === "state") {
    find = document.createElement("input");
    find.className = "nx-find";
    find.type = "text";
    find.placeholder = "Type a state";
    find.autocomplete = "off";
    find.spellcheck = false;
    find.setAttribute("role", "combobox");
    find.setAttribute("aria-autocomplete", "list");
    find.setAttribute("aria-expanded", "true");
    find.setAttribute("aria-controls", lb.id);
    find.setAttribute("aria-label", "Your state");
    none = document.createElement("p");
    none.className = "nx-pop-none";
    none.textContent = "No state by that name.";
    none.hidden = true;
    pop.append(find);
  }
  pop.append(lb);
  if (none) pop.append(none);
  (copy || hero).append(pop);
  a.setAttribute("role", "button");
  a.setAttribute("aria-haspopup", "listbox");
  a.setAttribute("aria-expanded", "false");
  a.setAttribute("aria-controls", pop.id);

  let act = -1;
  const shown = () => opts.filter((o) => !o.hidden);
  const owner = find || lb;
  const activate = (o, scroll = true) => {
    for (const x of opts) x.classList.toggle("is-act", x === o);
    act = o ? opts.indexOf(o) : -1;
    if (o) { owner.setAttribute("aria-activedescendant", o.id); if (scroll) o.scrollIntoView({ block: "nearest" }); } else owner.removeAttribute("aria-activedescendant");
    if (o && open === api) preview(o.dataset.v);
  };
  // Browsing the list is answered at once by the clinic: the room of the role under the cursor or the arrow keys, the
  // state on the map lifted. Closing without a choice puts the scene back.
  let pv = 0;
  const preview = (v) => {
    clearTimeout(pv);
    if (root.dataset.world !== "live") return;
    pv = setTimeout(() => { if (open === api) tell(kind === "role" ? roleGo(v) : { view: "your-state", state: v }); }, 180);
  };
  const mark = () => { for (const o of opts) o.setAttribute("aria-selected", String(o.dataset.v === sel[kind])); };
  const filter = () => {
    const q = find.value.trim().toLowerCase();
    const rank = (o) => { const n = o.dataset.v.toLowerCase(); return n.startsWith(q) ? 0 : n.split(/\s+/).some((w) => w.startsWith(q)) ? 1 : 2; };
    for (const o of opts) o.hidden = !!q && !o.dataset.v.toLowerCase().includes(q);
    const vis = shown().sort((x, y) => (q ? rank(x) - rank(y) : 0) || opts.indexOf(x) - opts.indexOf(y));
    none.hidden = vis.length > 0;
    activate(vis[0] || null);
  };
  const place = () => {
    if (matchMedia("(max-width: 899px), (max-aspect-ratio: 4/5)").matches) { pop.style.left = pop.style.top = ""; return; }
    const cr = (copy || hero).getBoundingClientRect(), r = [...a.getClientRects()].pop() || a.getBoundingClientRect();
    const w = pop.offsetWidth || 360;
    pop.style.left = Math.max(0, Math.min(r.left - cr.left, cr.width - w - 8)) + "px";
    pop.style.top = r.bottom - cr.top + 10 + "px";
  };
  const close = (focus = true, picked = false) => {
    if (open !== api) return;
    open = null;
    clearTimeout(pv);
    if (!picked) drive(sel.last || kind);
    hero.classList.remove("is-picking");
    pop.hidden = true;
    pop.classList.remove("is-in");
    a.setAttribute("aria-expanded", "false");
    if (find) find.value = "";
    document.removeEventListener("pointerdown", outside, true);
    if (focus) a.focus({ preventScroll: true });
  };
  const outside = (e) => { if (!pop.contains(e.target) && !a.contains(e.target)) close(false); };
  const show = () => {
    if (open && open !== api) open.close(false);
    open = api;
    hero.classList.add("is-picking");
    mark();
    if (find) { find.value = ""; for (const o of opts) o.hidden = false; none.hidden = true; }
    pop.hidden = false;
    place();
    if (!calm()) { pop.classList.remove("is-in"); void pop.offsetWidth; pop.classList.add("is-in"); }
    a.setAttribute("aria-expanded", "true");
    const cur = opts.find((o) => o.dataset.v === sel[kind]) || (find ? null : opts[0]);
    activate(cur);
    (find || lb).focus({ preventScroll: true });
    if (find && root.dataset.world === "live") tell({ view: "your-state", state: sel.state });
    document.addEventListener("pointerdown", outside, true);
  };
  const pick = (o) => { if (!o) return; close(true, true); choose(kind, o.dataset.v); };
  const move = (d) => {
    const vis = find ? shown().sort((x, y) => opts.indexOf(x) - opts.indexOf(y)) : opts;
    if (!vis.length) return;
    const i = vis.indexOf(opts[act]);
    const j = d === "home" ? 0 : d === "end" ? vis.length - 1 : i < 0 ? (d > 0 ? 0 : vis.length - 1) : Math.max(0, Math.min(vis.length - 1, i + d));
    activate(vis[j]);
  };
  let typed = "", typedT = 0;
  const keys = (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (e.key === "Home" && !find) { e.preventDefault(); move("home"); }
    else if (e.key === "End" && !find) { e.preventDefault(); move("end"); }
    else if (e.key === "PageDown") { e.preventDefault(); move(6); }
    else if (e.key === "PageUp") { e.preventDefault(); move(-6); }
    else if (e.key === "Enter" || (e.key === " " && !find)) { e.preventDefault(); pick(opts[act] && !opts[act].hidden ? opts[act] : shown()[0]); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(true); }
    else if (e.key === "Tab") close(false);
    else if (!find && e.key.length === 1 && /\S/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) {
      // A letter jumps to the next role that starts with what has been typed.
      e.preventDefault(); e.stopPropagation();
      clearTimeout(typedT); typed += e.key.toLowerCase(); typedT = setTimeout(() => { typed = ""; }, 700);
      const from = act + (typed.length === 1 ? 1 : 0);
      const o = [...opts.slice(from), ...opts.slice(0, from)].find((x) => x.textContent.toLowerCase().startsWith(typed));
      if (o) activate(o);
    }
  };
  owner.addEventListener("keydown", keys);
  if (find) find.addEventListener("input", filter);
  lb.addEventListener("click", (e) => { const o = e.target.closest(".nx-opt"); if (o) pick(o); });
  lb.addEventListener("pointermove", (e) => { const o = e.target.closest(".nx-opt"); if (o && opts[act] !== o) activate(o, false); });
  a.addEventListener("click", (e) => { e.preventDefault(); if (open === api) close(true); else show(); });
  a.addEventListener("keydown", (e) => {
    if (e.key === " " || e.key === "ArrowDown") { e.preventDefault(); if (open !== api) show(); }
    else if (e.key === "Escape" && open === api) { e.preventDefault(); close(true); }
  });
  addEventListener("resize", () => open === api && place(), { passive: true });
  const api = { close, show, pop };
  return api;
}

// ---------- start ----------
async function start() {
  if (!hero || !list) return;
  for (const a of hero.querySelectorAll(".nx-slot")) slots[a.dataset.slot] = a;
  try { STATES = await fetch("/states.json").then((r) => (r.ok ? r.json() : {})); } catch (e) { STATES = {}; }
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) {}
  if (saved && typeof saved === "object") {
    sel.role = ROLE[saved.role] ? saved.role : null;
    sel.state = STATES[saved.state] ? saved.state : null;
    sel.last = saved.last === "state" || saved.last === "role" ? saved.last : sel.role ? "role" : sel.state ? "state" : null;
  }
  NX.role = sel.role; NX.state = sel.state;
  const pickers = { role: makePicker("role"), state: makePicker("state") };
  setWord("role", false); setWord("state", false);
  if (reset) reset.addEventListener("click", () => {
    sel.role = sel.state = sel.last = null;
    try { localStorage.removeItem(KEY); } catch (e) {}
    NX.role = NX.state = null;
    setWord("role", true); setWord("state", true);
    render(); drive("role");
    slots.role.focus({ preventScroll: true });
  });
  // The clinic answers back: a person or a room tapped in the model chooses that role; a state tapped on the map
  // chooses that state (instead of opening its page).
  document.addEventListener("world:pick", (e) => {
    const d = e.detail || {};
    if (d.state && STATES[d.state]) { e.preventDefault(); choose("state", d.state); return; }
    const k = (d.fig && FIG[d.fig]) || ROOM[d.view];
    if (k && k !== sel.role) choose("role", k, { world: false });
  });
  if (sel.role || sel.state) { render({ animate: true }); drive(sel.last); }
  NX.ready = true;
  NX.pickers = pickers;
}
start();
