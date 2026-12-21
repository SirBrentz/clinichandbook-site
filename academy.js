// Courses, module tests and the certificate. Everything is kept in this browser (localStorage).
// One key per course, "ch:course:<slug>", holding { v: course version, m: { <module>: { s, d } }, done }.
// A stored version that differs from the page's version is ignored, so a changed course starts fresh.

import { roll, swapButton, stepVars } from "/motion.js?v=2175c5ba";

const PASS = 0.8;
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} },
};
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const longDate = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
// Pages opened for one module: those opened from its reading list ("ch:opened", written by site.js), plus the pages opened
// before per-module tracking began ("_legacy"). A page read for module 1 is not marked Opened in module 3.
const opened = (courseSlug, moduleSlug) => { try { const o = JSON.parse(store.get("ch:opened") || "{}") || {}; return new Set([...(o._legacy || []), ...(o[courseSlug + "/" + moduleSlug] || [])]); } catch (e) { return new Set(); } };
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const smooth = () => (reduced() ? "auto" : "smooth");

// The course segments: one per module, filled when passed. Segments already seen filled appear at once;
// a newly passed one eases in, so the fill is seen once, on the course page.
function paintSegs(state, slug, animate) {
  const ol = document.querySelector(".segs");
  if (!ol) return;
  const key = "ch:shown:" + slug;
  let shown = [];
  try { shown = JSON.parse(store.get(key) || "[]"); } catch (e) {}
  const lis = [...ol.querySelectorAll("[data-seg]")];
  for (const li of lis) li.querySelector("i").style.transition = "none";
  for (const li of lis) li.classList.toggle("is-done", !!state.m[li.dataset.seg] && (!animate || shown.includes(li.dataset.seg)));
  void ol.offsetWidth;
  let n = 0;
  const fresh = {};
  for (const li of lis) {
    const i = li.querySelector("i");
    i.style.transition = "";
    if (animate && state.m[li.dataset.seg] && !li.classList.contains("is-done")) { fresh[li.dataset.seg] = 0.15 + n * 0.12; i.style.transitionDelay = `${0.15 + n++ * 0.12}s`; li.classList.add("is-done"); }
  }
  if (animate) store.set(key, JSON.stringify(Object.keys(state.m)));
  return fresh;
}

// A passed module's square on a course track fills: once at rest, or, just passed, landing with its segment.
function paintTrack(state, fresh = {}) {
  for (const li of document.querySelectorAll("[data-track], .modules [data-module]")) {
    const slug = li.dataset.track || li.dataset.module;
    const was = li.classList.contains("is-passed");
    li.classList.toggle("is-passed", !!state.m[slug]);
    if (state.m[slug] && slug in fresh && !reduced()) {
      li.style.setProperty("--d", fresh[slug] + 0.1 + "s");
      li.classList.remove("is-fresh"); void li.offsetWidth; li.classList.add("is-fresh");
    } else if (!state.m[slug] || was) li.classList.remove("is-fresh");
  }
}

// The test result: the figure rolls to the score while a row of twenty square dots fills to the same point, a dot at a
// time, past or short of the pass mark (between dot 16 and 17). At 100% the last dot becomes a check square.
const DOTS = 20;
// Sprint "modules" (2026-12-20): the course moment on a pass. One square per module of the course; those passed before are
// filled, and a first pass of this module lays its square in pixel steps after the score dots, then a check stamps in.
// Under 1s, CSS only (.mpass in style.css), off under reduced motion; the final state is in the HTML from the start.
const passStrip = (state, slug, fresh) => {
  const mods = course.modules, n = mods.filter((m) => state.m[m.slug]).length, k = mods.findIndex((m) => m.slug === slug);
  const cells = mods.map((m, j) => `<i class="${state.m[m.slug] ? "on" : ""}${j === k ? " is-this" : ""}"></i>`).join("");
  return `<span class="mpass${fresh ? " is-fresh" : ""}"><span class="mp-segs" aria-hidden="true">${cells}</span><span class="mp-t">Module ${k + 1} done. ${n === mods.length ? `All ${mods.length} modules passed.` : `${n} of ${mods.length} modules passed in this course.`}</span></span>`;
};
const resultTop = (pct) => {
  const on = Math.round((pct / 100) * DOTS);
  const cells = Array.from({ length: DOTS }, (_, k) => `<span class="qd-c${k < on ? " on" : ""}${pct === 100 && k === DOTS - 1 ? " is-check" : ""}" style="--k:${k}"></span>`).join("");
  return `<span class="qs-top" aria-hidden="true"><span class="qs-big">${pct}%</span><span class="qs-meter qs-dots" style="--p:${pct / 100}">${cells}<b></b><small>Pass 80%</small></span></span>`;
};
function countUp(el) {
  const meter = el.parentElement.querySelector(".qs-meter");
  if (meter) requestAnimationFrame(() => requestAnimationFrame(() => meter.classList.add("is-on")));
  roll(el, el.textContent.replace(/\d/g, "0"));
}

// A saved record from another course version is replaced at once by an empty one marked "cleared", so old passes never
// show; the mark stays until the learner passes a module of the new version, and the course page says so in one line.
function load(slug, version) {
  let raw = null;
  try { raw = JSON.parse(store.get("ch:course:" + slug) || "null"); } catch (e) {}
  if (raw && raw.v === version) return { state: { v: version, m: raw.m || {}, done: raw.done || null, ...(raw.cleared ? { cleared: true } : {}) }, stale: !!raw.cleared && !Object.keys(raw.m || {}).length };
  if (!raw) return { state: { v: version, m: {}, done: null }, stale: false };
  const state = { v: version, m: {}, done: null, cleared: true };
  save(slug, state);
  return { state, stale: true };
}
const save = (slug, state) => store.set("ch:course:" + slug, JSON.stringify(state));
const clearedLine = (c) => `This course was updated${c && c.updated ? ` on ${longDate(c.updated)}` : ""}. Your earlier passes were cleared.`;

// Inert hook: nothing sets window.CH_API, so this sends nothing. A lookup, if ever built, must be labelled as showing only that a code was produced, never who took the course.
export async function registerCertificate(payload) {
  if (!window.CH_API) return;
  try {
    await fetch(String(window.CH_API).replace(/\/$/, "") + "/certificate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload), keepalive: true });
  } catch (e) {}
}

async function certificateId(name, course, version, date) {
  if (!(window.crypto && crypto.subtle)) return "";
  const bytes = new TextEncoder().encode([name.trim(), course, version, date].join("|"));
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return "CH-" + [...hash].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 10).toUpperCase();
}

const dataEl = document.getElementById("course-data");
const course = dataEl ? JSON.parse(dataEl.textContent) : null;

/* ---------- module page ---------- */
const form = document.querySelector("[data-module-test]");
if (course && form) {
  const slug = form.dataset.moduleTest;
  const mod = course.modules.find((m) => m.slug === slug);
  const qs = [...form.querySelectorAll(".q")];
  const scoreEl = document.getElementById("quiz-score");
  const nextEl = document.getElementById("m-next");
  const passedEl = document.getElementById("m-passed");
  // "Check my answers" becomes the result for a moment ("4 of 5 correct", a check square for a pass), sized for the
  // longest result from the start. While it shows the result it is drawn as a plain result line, not a button (sprint
  // critic-2, is-result). The score card under it shows at once and is what the page announces.
  const checkBtn = form.querySelector("button[type=submit]");
  const swap = checkBtn ? swapButton(checkBtn, { reserve: [`${qs.length} of ${qs.length} correct`], doneClass: "is-result" }) : null;

  const paint = (fresh) => {
    const seen = opened(course.slug, slug);
    const rows = [...document.querySelectorAll(".reading [data-href]")];
    for (const li of rows) {
      const on = seen.has(li.dataset.href);
      li.classList.toggle("is-read", on);
      li.querySelector(".seen").hidden = !on;
    }
    // The reading squares: one per page, filled once opened, so three pages read as three short steps.
    const nRead = rows.filter((li) => li.classList.contains("is-read")).length;
    document.querySelectorAll(".rd-sq i").forEach((i, k) => i.classList.toggle("is-on", k < nRead));
    const readN = document.getElementById("read-n");
    if (readN) readN.textContent = nRead === rows.length ? `All ${rows.length} opened. Next, the test.` : `${nRead} of ${rows.length} opened`;
    const { state, stale } = load(course.slug, course.version);
    const r = state.m[slug];
    paintSegs(state, course.slug, false);
    paintTrack(state, fresh && typeof fresh === "object" && !fresh.type ? fresh : {});
    passedEl.hidden = !r && !stale;
    passedEl.classList.toggle("is-cleared", !r && stale);
    if (!r && stale) passedEl.textContent = clearedLine(course);
    if (r && !nextEl.classList.contains("is-go")) { nextEl.classList.add("is-go", "is-still"); requestAnimationFrame(() => requestAnimationFrame(() => nextEl.classList.remove("is-still"))); }
    const certLink = nextEl.querySelector("[data-cert-link]");
    if (certLink && state.done) certLink.textContent = "Get your certificate";
    if (r) passedEl.textContent = `Passed on ${longDate(r.d)} with ${r.s.replace("/", " of ")}. You can take it again.`;
  };
  paint();
  addEventListener("pageshow", paint);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) paint(); });

  // Pages opened from here carry the module, so they can show a bar back to this test. The page's own address stays clean.
  for (const a of document.querySelectorAll(".reading a[href^='/'], .q-why a[href^='/']")) {
    const u = new URL(a.getAttribute("href"), location.origin);
    u.searchParams.set("from", `${course.slug}/${slug}`);
    a.setAttribute("href", u.pathname + u.search + u.hash);
  }

  // After a check: the score comes into view first and counts up; the reasons stay where they are, one link away.
  const showScore = () => scoreEl.scrollIntoView({ behavior: smooth(), block: "center" });

  const clear = () => {
    for (const q of qs) { q.classList.remove("is-right", "is-wrong"); q.querySelectorAll(".q-miss").forEach((x) => x.remove()); q.querySelector(".q-why").hidden = true; for (const l of q.querySelectorAll("label")) l.classList.remove("is-answer"); }
  };

  form.addEventListener("change", (e) => { e.target.closest(".q")?.querySelector(".q-open")?.remove(); });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const open = qs.filter((q) => !q.querySelector("input:checked"));
    nextEl.classList.remove("is-go");
    if (open.length) {
      clear();
      scoreEl.className = "quiz-score qs-plain";
      scoreEl.textContent = `Answer all ${qs.length} questions first. ${open.length} left.`;
      // Each unanswered question says so by its number, so the reader sees what is left without finding the score line.
      for (const q of open) q.querySelector("legend").insertAdjacentHTML("beforeend", '<span class="q-miss q-open">Not answered</span>');
      open[0].scrollIntoView({ behavior: smooth(), block: "center" });
      open[0].querySelector("input").focus({ preventScroll: true });
      return;
    }
    let right = 0;
    for (const q of qs) {
      const ok = q.querySelector("input:checked").value === q.dataset.a;
      if (ok) right++;
      q.classList.toggle("is-right", ok);
      q.classList.toggle("is-wrong", !ok);
      // A missed question: a small label by its number; the card itself stays calm, only the options are marked.
      const miss = q.querySelector(".q-miss");
      if (!ok && !miss) q.querySelector("legend").insertAdjacentHTML("beforeend", '<span class="q-miss">Missed</span>');
      else if (ok && miss) miss.remove();
      q.querySelector(".q-why").hidden = false;
      for (const l of q.querySelectorAll("label")) l.classList.toggle("is-answer", l.querySelector("input").value === q.dataset.a);
    }
    const pct = Math.round((right / qs.length) * 100);
    const pass = right / qs.length >= PASS;
    // Each option ticks off in the order the cells fill on the button: a right answer's box fills from its corner, a wrong
    // choice takes a red outline that steps in. Once per check; nothing under reduced motion.
    const cells = qs.map((q) => q.classList.contains("is-right"));
    form.style.setProperty("--tick-gap", Math.min(60, Math.floor(180 / qs.length)) + "ms");
    qs.forEach((q, k) => q.style.setProperty("--qk", k));
    form.classList.remove("is-graded"); void form.offsetWidth; form.classList.add("is-graded");
    swap?.show(`${right} of ${qs.length} correct`, { mark: pass, working: true, hold: 2400, cells });
    if (pass) {
      const { state } = load(course.slug, course.version);
      const prev = state.m[slug];
      if (!prev || +prev.s.split("/")[0] < right) state.m[slug] = { s: `${right}/${qs.length}`, d: prev ? prev.d : todayIso() };
      delete state.cleared;
      const all = course.modules.every((m) => state.m[m.slug]);
      if (all && !state.done) state.done = todayIso();
      save(course.slug, state);
      scoreEl.className = "quiz-score is-pass";
      scoreEl.innerHTML = `${resultTop(pct)}<span class="qs-text"><strong>Passed. ${right} of ${qs.length} correct.</strong>${all ? "Every module is passed. Your certificate is ready on the course page." : "Saved in this browser."}</span>${passStrip(state, slug, !prev)}`;
      countUp(scoreEl.querySelector(".qs-big"), pct);
      const certLink = nextEl.querySelector("[data-cert-link]");
      if (certLink) certLink.textContent = all ? "Get your certificate" : "Back to the course";
      nextEl.classList.remove("is-still");
      nextEl.classList.add("is-go");
      paint(prev ? {} : { [slug]: 0.35 });
      showScore();
    } else {
      const missed = qs.filter((q) => q.classList.contains("is-wrong"));
      scoreEl.className = "quiz-score";
      scoreEl.innerHTML = `${resultTop(pct)}<span class="qs-text"><strong>${right} of ${qs.length} correct. Not passed yet.</strong>You need 80%. Read the note under each question you missed, then try again. <a href="#" class="qs-go">Go to the first missed question</a> <span class="qs-missed">(${missed.map((q) => "Q" + (qs.indexOf(q) + 1)).join(", ")})</span></span>`;
      countUp(scoreEl.querySelector(".qs-big"), pct);
      scoreEl.querySelector(".qs-go").addEventListener("click", (e) => {
        e.preventDefault();
        missed[0].scrollIntoView({ behavior: smooth(), block: "start" });
        missed[0].querySelector("input:checked, input")?.focus({ preventScroll: true });
      });
      showScore();
    }
  });
  form.addEventListener("reset", () => { swap?.back(); clear(); form.classList.remove("is-graded"); window.chShuffle?.(); scoreEl.textContent = ""; scoreEl.className = "quiz-score"; nextEl.classList.remove("is-go"); });
}

/* ---------- course page ---------- */
const courseEl = document.querySelector("[data-course]");
if (course && courseEl) {
  const total = course.modules.length;
  const nameInput = document.getElementById("cert-name");
  const printBtn = document.getElementById("cert-print");
  const hint = document.getElementById("cert-hint");
  let current = { id: "", done: null };
  nameInput.value = store.get("ch:name") || "";

  const renderCert = async (done) => {
    const name = nameInput.value.trim();
    const out = document.getElementById("cert-name-out");
    out.textContent = name || "Your name";
    out.classList.toggle("is-empty", !name);
    document.getElementById("cert-date").textContent = longDate(done);
    const id = name ? await certificateId(name, course.slug, course.version, done) : "";
    if (nameInput.value.trim() !== name) return;
    const idEl = document.getElementById("cert-id");
    idEl.textContent = id || "Appears when you type your name";
    idEl.classList.toggle("is-empty", !id);
    current = { id, done };
    printBtn.disabled = !name;
    hint.hidden = !!name;
  };

  // The rail between modules: the connector of each passed module lays itself as 4px squares down to the next module, a
  // square at a time, once it is in view. A pass just made builds its own gap after its number fills; otherwise the whole
  // run builds when the course is the first page opened in a session. Stops at the learner's current module.
  const railList = courseEl.querySelector(".modules");
  let railIO = null;
  const buildRail = (state, fresh) => {
    if (!railList || reduced() || !("IntersectionObserver" in window)) return;
    const lis = [...railList.querySelectorAll(":scope > li")].filter((li, i, all) => i < all.length - 1 && state.m[li.dataset.module]);
    // First view: the first inner page of the session (the head script's px-first, no extra storage), and only once.
    const first = document.documentElement.classList.contains("px-first") && !railList.dataset.built;
    railList.dataset.built = "1";
    const build = Object.keys(fresh).length ? lis.filter((li) => li.dataset.module in fresh) : first ? lis : [];
    if (!build.length) return;
    railIO?.disconnect();
    railList.classList.remove("is-build");
    railList.querySelectorAll(".is-b").forEach((li) => li.classList.remove("is-b"));
    build.forEach((li) => li.classList.add("is-b"));
    const lead = Object.keys(fresh).length ? Math.round((Math.max(...build.map((li) => fresh[li.dataset.module])) + 0.1 + 0.22) * 1000) : 0;
    stepVars(build, "y", lead);
    railIO = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { railIO.disconnect(); railList.classList.add("is-build"); } }, { threshold: 0.3 });
    railIO.observe(railList);
  };

  const paint = () => {
    const { state, stale } = load(course.slug, course.version);
    let passed = 0;
    const firstOpen = course.modules.find((m) => !state.m[m.slug]);
    for (const m of course.modules) {
      const li = courseEl.querySelector(`.modules [data-module="${m.slug}"]`);
      const tag = li.querySelector(".m-state");
      const seen = opened(course.slug, m.slug);
      const read = m.steps.filter((h) => seen.has(h)).length;
      let st = "new", text = "Not started";
      if (state.m[m.slug]) { st = "passed"; text = "Passed"; passed++; }
      else if (read === m.steps.length) { st = "read"; text = "Read"; }
      else if (read > 0) { st = "reading"; text = `${read} of ${m.steps.length} read`; }
      else if (m === firstOpen) { st = "next"; text = "Up next"; }
      li.classList.toggle("is-next", m === firstOpen);
      tag.dataset.state = st;
      tag.textContent = text;
    }
    document.getElementById("progress-text").textContent = passed === total ? `All ${total} modules passed.` : `${passed} of ${total} modules passed.`;
    // Time left: the reading time of the modules not yet passed.
    const left = course.modules.filter((m) => !state.m[m.slug]).reduce((a, m) => a + (+m.min || 0), 0);
    const leftEl = document.getElementById("progress-left");
    // Shown only part way through: the head already says the whole time. The head script marks the same case (has-left) before first paint.
    if (leftEl) { const on = passed > 0 && left > 0; leftEl.hidden = !on; document.documentElement.classList.toggle("has-left", on); if (on) leftEl.textContent = `About ${left} minutes left.`; }
    const fresh = paintSegs(state, course.slug, true) || {};
    paintTrack(state, fresh);
    buildRail(state, fresh);
    const nextBtn = document.getElementById("course-next");
    const open = course.modules.findIndex((m) => !state.m[m.slug]);
    const started = open > 0 || course.modules.some((m) => { const seen = opened(course.slug, m.slug); return m.steps.some((h) => seen.has(h)); });
    document.documentElement.classList.toggle("has-pass", passed > 0);
    const pn = document.getElementById("prog-n");
    if (pn) pn.textContent = String(passed);
    const up = document.getElementById("prog-up");
    if (up) { up.hidden = open < 0; if (open >= 0) document.getElementById("prog-up-t").textContent = `Module ${open + 1}: ${course.modules[open].title}`; }
    nextBtn.href = open < 0 ? "#certificate" : course.modules[open].href;
    nextBtn.querySelector("span").textContent = open < 0 ? "Get your certificate" : started ? `Continue with module ${open + 1}` : "Start module 1";
    const note = document.getElementById("progress-note");
    note.hidden = !stale;
    if (stale) note.textContent = clearedLine(course);
    const ready = passed === total && state.done;
    document.getElementById("cert-locked").hidden = !!ready;
    const box = document.getElementById("cert-ready");
    if (ready && box.hidden) {
      box.hidden = false;
      box.classList.add("is-new");
      // The first time the certificate appears, it assembles: band, lines, then a tick per module. Once only.
      const k = "ch:cert-shown:" + course.slug;
      const cert = document.getElementById("cert");
      if (!reduced() && store.get(k) !== state.done && "IntersectionObserver" in window) {
        cert.classList.add("is-waiting");
        const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { io.disconnect(); cert.classList.replace("is-waiting", "is-assembling"); store.set(k, state.done); } }, { threshold: 0.4 });
        io.observe(cert);
      } else store.set(k, state.done);
    }
    if (!ready) box.hidden = true;
    if (ready) renderCert(state.done);
    // Once earned, printing this page (from the button or the browser) prints the certificate only.
    document.body.classList.toggle("print-certificate", !!ready);
    document.getElementById("cert-idnote").hidden = !ready;
  };
  paint();
  addEventListener("pageshow", paint);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) paint(); });

  // "Get your certificate": the certificate comes into view with the name field ready to type in.
  document.getElementById("course-next").addEventListener("click", (e) => {
    if (e.currentTarget.getAttribute("href") !== "#certificate" || nameInput.value.trim()) return;
    e.preventDefault();
    document.getElementById("certificate").scrollIntoView({ behavior: smooth(), block: "start" });
    nameInput.focus({ preventScroll: true });
  });

  nameInput.addEventListener("input", () => {
    store.set("ch:name", nameInput.value);
    const { state } = load(course.slug, course.version);
    if (state.done) renderCert(state.done);
  });

  printBtn.addEventListener("click", () => {
    const name = nameInput.value.trim();
    if (!name || !current.id) return;
    registerCertificate({ id: current.id, name, course: course.slug, title: course.title, version: course.version, completed: current.done });
    const had = document.body.classList.contains("print-certificate");
    document.body.classList.add("print-certificate");
    if (!had) addEventListener("afterprint", () => document.body.classList.remove("print-certificate"), { once: true });
    print();
  });

  // The sample certificate is a small preview; a tap shows it at full width. It grows from where it sits (transform only).
  const peek = courseEl.querySelector(".cert-peek");
  const zoom = peek && peek.querySelector(".cert-zoom");
  if (zoom) zoom.addEventListener("click", () => {
    const frame = peek.querySelector(".cert-frame");
    const a = frame.getBoundingClientRect();
    const open = !peek.classList.contains("is-open");
    peek.classList.toggle("is-open", open);
    zoom.setAttribute("aria-expanded", String(open));
    zoom.setAttribute("aria-label", open ? "Show the sample certificate smaller" : "Show the sample certificate larger");
    const b = frame.getBoundingClientRect();
    if (reduced() || !frame.animate || !b.width) return;
    frame.animate([{ transformOrigin: "0 0", transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width})` }, { transformOrigin: "0 0", transform: "none" }], { duration: 400, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  });

  document.getElementById("reset").addEventListener("click", () => {
    if (!confirm("Reset your progress in this course? Passed modules and the certificate will be cleared.")) return;
    store.del("ch:course:" + course.slug);
    store.del("ch:shown:" + course.slug);
    store.del("ch:cert-shown:" + course.slug);
    document.getElementById("cert").classList.remove("is-assembling", "is-waiting");
    paint();
  });
}

/* ---------- training index: progress on each course row ---------- */
for (const tile of document.querySelectorAll("[data-course-tile]")) {
  const { state } = load(tile.dataset.courseTile, tile.dataset.version);
  const segs = [...tile.querySelectorAll("[data-seg]")];
  for (const li of segs) li.classList.toggle("is-done", !!state.m[li.dataset.seg]);
  const passed = segs.filter((li) => state.m[li.dataset.seg]).length;
  if (!passed) continue;
  const total = +tile.dataset.total;
  const tag = tile.querySelector("[data-progress]");
  if (tag) tag.textContent = passed >= total ? "Complete, certificate ready" : `${passed} of ${total} passed`;
  const go = tile.querySelector("[data-go]");
  const next = segs.findIndex((li) => !state.m[li.dataset.seg]);
  if (go) go.textContent = passed >= total ? "Certificate" : `Continue module ${next + 1}`;
  tile.classList.add("has-progress");
}

/* ---------- training index: on a phone the sheet library shows its first groups, the rest a tap away ---------- */
const shelf = document.getElementById("th-shelf");
const more = document.getElementById("th-more");
if (shelf && more) {
  const open = () => { shelf.classList.remove("is-short"); more.hidden = true; more.querySelector("button").setAttribute("aria-expanded", "true"); };
  more.querySelector("button").addEventListener("click", () => { open(); shelf.querySelector(".sheet-group:nth-child(3) a")?.focus({ preventScroll: true }); });
  // Filtering or picking a group always searches every sheet.
  document.querySelector('[data-filter=".sheet-item"]')?.addEventListener("input", open);
  document.querySelector(".list-tools .jump")?.addEventListener("click", open, true);
  more.dataset.ready = "1";
}
