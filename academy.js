// Courses, module tests and the certificate. Everything is kept in this browser (localStorage).
// One key per course, "ch:course:<slug>", holding { v: course version, m: { <module>: { s, d } }, done }.
// A stored version that differs from the page's version is ignored, so a changed course starts fresh.

const PASS = 0.8;
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} },
};
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const longDate = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
const visited = () => { try { return new Set(JSON.parse(store.get("ch:visited") || "[]")); } catch (e) { return new Set(); } };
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

// The test result: the figure counts up while the meter fills to the same point, past or short of the pass mark.
const resultTop = (pct) => `<span class="qs-top" aria-hidden="true"><span class="qs-big">0%</span><span class="qs-meter" style="--p:${pct / 100}"><i></i><b></b><small>Pass 80%</small></span></span>`;
function countUp(el, to) {
  const meter = el.parentElement.querySelector(".qs-meter");
  if (meter) requestAnimationFrame(() => requestAnimationFrame(() => meter.classList.add("is-on")));
  if (reduced()) { el.textContent = to + "%"; return; }
  const t0 = performance.now(), ms = 650;
  const step = (now) => { const p = Math.min(1, (now - t0) / ms); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))) + "%"; if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

function load(slug, version) {
  let raw = null;
  try { raw = JSON.parse(store.get("ch:course:" + slug) || "null"); } catch (e) {}
  if (raw && raw.v === version) return { state: { v: version, m: raw.m || {}, done: raw.done || null }, stale: false };
  return { state: { v: version, m: {}, done: null }, stale: !!raw };
}
const save = (slug, state) => store.set("ch:course:" + slug, JSON.stringify(state));

// HOOK, Academy phase B (public verification). A later backend sets window.CH_API to its base URL, and this
// sends the certificate so it can be checked at /verify/. The endpoint path must match that backend.
// Until window.CH_API is set it does nothing.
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

  const paint = (fresh) => {
    const seen = visited();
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
    const { state } = load(course.slug, course.version);
    const r = state.m[slug];
    paintSegs(state, course.slug, false);
    paintTrack(state, fresh && typeof fresh === "object" && !fresh.type ? fresh : {});
    passedEl.hidden = !r;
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
    for (const q of qs) { q.classList.remove("is-right", "is-wrong"); q.querySelector(".q-why").hidden = true; for (const l of q.querySelectorAll("label")) l.classList.remove("is-answer"); }
  };

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const open = qs.filter((q) => !q.querySelector("input:checked"));
    nextEl.classList.remove("is-go");
    if (open.length) {
      clear();
      scoreEl.className = "quiz-score qs-plain";
      scoreEl.textContent = `Answer all ${qs.length} questions first. ${open.length} left.`;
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
      q.querySelector(".q-why").hidden = false;
      for (const l of q.querySelectorAll("label")) l.classList.toggle("is-answer", l.querySelector("input").value === q.dataset.a);
    }
    const pct = Math.round((right / qs.length) * 100);
    const pass = right / qs.length >= PASS;
    if (pass) {
      const { state } = load(course.slug, course.version);
      const prev = state.m[slug];
      if (!prev || +prev.s.split("/")[0] < right) state.m[slug] = { s: `${right}/${qs.length}`, d: prev ? prev.d : todayIso() };
      const all = course.modules.every((m) => state.m[m.slug]);
      if (all && !state.done) state.done = todayIso();
      save(course.slug, state);
      scoreEl.className = "quiz-score is-pass";
      scoreEl.innerHTML = `${resultTop(pct)}<span class="qs-text"><strong>Passed. ${right} of ${qs.length} correct.</strong>${all ? "Every module is passed. Your certificate is ready on the course page." : "Saved in this browser."}</span>`;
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
  form.addEventListener("reset", () => { clear(); window.chShuffle?.(); scoreEl.textContent = ""; scoreEl.className = "quiz-score"; nextEl.classList.remove("is-go"); });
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

  const paint = () => {
    const { state, stale } = load(course.slug, course.version);
    const seen = visited();
    let passed = 0;
    const firstOpen = course.modules.find((m) => !state.m[m.slug]);
    for (const m of course.modules) {
      const li = courseEl.querySelector(`.modules [data-module="${m.slug}"]`);
      const tag = li.querySelector(".m-state");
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
    if (leftEl) { leftEl.hidden = !left; leftEl.textContent = passed ? `About ${left} minutes left.` : `About ${left} minutes in all.`; }
    paintTrack(state, paintSegs(state, course.slug, true));
    const nextBtn = document.getElementById("course-next");
    const open = course.modules.findIndex((m) => !state.m[m.slug]);
    const started = open > 0 || course.modules.some((m) => m.steps.some((h) => seen.has(h)));
    nextBtn.href = open < 0 ? "#certificate" : course.modules[open].href;
    nextBtn.querySelector("span").textContent = open < 0 ? "Get your certificate" : started ? `Continue with module ${open + 1}` : "Start module 1";
    const note = document.getElementById("progress-note");
    note.hidden = !stale;
    if (stale) note.textContent = "This course was updated. Earlier passes were cleared.";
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
    frame.animate([{ transformOrigin: "0 0", transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width})` }, { transformOrigin: "0 0", transform: "none" }], { duration: 420, easing: "cubic-bezier(0.22, 0.8, 0.24, 1)" });
  });

  // Check a certificate: recompute the record ID from the details typed in. It proves only that they belong together.
  const cc = document.getElementById("cert-check");
  if (cc) cc.addEventListener("submit", async (e) => {
    e.preventDefault();
    const out = document.getElementById("cc-out");
    const v = (id) => document.getElementById(id).value.trim();
    const name = v("cc-name"), date = v("cc-date"), version = v("cc-version"), id = v("cc-id").toUpperCase().replace(/\s+/g, "");
    if (!name || !date || !version || !id) { out.className = "cc-out"; out.textContent = "Fill in all four fields first."; return; }
    const want = await certificateId(name, course.slug, version, date);
    if (!want) { out.className = "cc-out"; out.textContent = "This browser cannot run the check."; return; }
    const ok = want === id;
    out.className = "cc-out " + (ok ? "is-match" : "is-miss");
    out.textContent = ok ? "Match. These details and this record ID belong together." : "No match. Check the spelling of the name, the date and the version, exactly as printed.";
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
  tile.classList.add("has-progress");
}
