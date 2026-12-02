// Pages opened, kept in this browser only, so a course can show which of its pages you have read.
try {
  const k = "ch:visited";
  const p = location.pathname.replace(/index\.html$/, "");
  const v = JSON.parse(localStorage.getItem(k) || "[]");
  if (!v.includes(p)) { v.push(p); localStorage.setItem(k, JSON.stringify(v.slice(-400))); }
} catch (e) {}

const nav = document.getElementById("nav");
const onScroll = () => nav.classList.toggle("scrolled", scrollY > 24);
addEventListener("scroll", onScroll, { passive: true });
onScroll();

const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }, { threshold: 0.12 });
document.querySelectorAll(".reveal").forEach((n) => io.observe(n));

for (const input of document.querySelectorAll("[data-filter]")) {
  const items = [...document.querySelectorAll(input.dataset.filter)];
  input.addEventListener("input", () => {
    const q = input.value.trim().toLowerCase();
    for (const it of items) it.hidden = q !== "" && !it.textContent.toLowerCase().includes(q);
    for (const g of document.querySelectorAll("[data-group]")) g.hidden = ![...g.querySelectorAll(input.dataset.filter)].some((i) => !i.hidden);
    const none = document.querySelector("[data-none]");
    if (none) none.hidden = items.some((i) => !i.hidden);
  });
}

// The WebGL field and the map (three.js, the heaviest file) load once the page has loaded and the browser is idle,
// so the text and buttons paint first. The map waits until it is near the screen.
const later = (fn) => { const go = () => ("requestIdleCallback" in window ? requestIdleCallback(fn, { timeout: 1200 }) : setTimeout(fn, 200)); if (document.readyState === "complete") go(); else addEventListener("load", go, { once: true }); };
if (document.querySelector("canvas.field")) later(() => import("/field.js?v=5d9a2f4e"));
const mapBox = document.getElementById("map");
if (mapBox) later(() => {
  if (!("IntersectionObserver" in window)) { import("/map.js?v=7cf9b595"); return; }
  const mo = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { mo.disconnect(); import("/map.js?v=7cf9b595"); } }, { rootMargin: "600px 0px" });
  mo.observe(mapBox);
});
if (document.querySelector("#course-data, [data-course-tile]")) import("/academy.js?v=20176c17");

for (const b of document.querySelectorAll("[data-print]")) b.addEventListener("click", () => {
  const cls = b.dataset.print ? "print-" + b.dataset.print : "";
  if (cls) document.body.classList.add(cls);
  print();
  if (cls) setTimeout(() => document.body.classList.remove(cls), 500);
});

const toggle = document.querySelector(".nav-toggle");
if (toggle) {
  const label = toggle.querySelector("span");
  const set = (open) => { nav.classList.toggle("menu-open", open); toggle.setAttribute("aria-expanded", String(open)); label.textContent = open ? "Close" : "Menu"; };
  toggle.addEventListener("click", () => set(!nav.classList.contains("menu-open")));
  addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
  document.addEventListener("click", (e) => { if (!toggle.contains(e.target) && (!e.target.closest(".nav-links") || e.target.closest("a"))) set(false); });
}

// A citation marker opens its quote under the sentence, instead of jumping to the list at the bottom.
// The quote grows open from nothing, so the text below slides down instead of jumping.
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const POP_EASE = "cubic-bezier(0.4, 0, 0.2, 1)";
const shut = { height: "0px", paddingTop: "0px", paddingBottom: "0px", marginTop: "0px", marginBottom: "0px", opacity: 0 };
const unfold = (el) => {
  if (calm() || !el.animate) return;
  const cs = getComputedStyle(el);
  const full = { height: el.offsetHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) + "px", paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, marginTop: cs.marginTop, marginBottom: cs.marginBottom, opacity: 1 };
  el.style.overflow = "hidden"; el.style.boxSizing = "content-box";
  el.animate([shut, { ...full, opacity: 0.6, offset: 0.55 }, full], { duration: 420, easing: POP_EASE }).onfinish = () => { el.style.overflow = ""; el.style.boxSizing = ""; };
};
const fold = (el) => {
  if (calm() || !el.animate) { el.remove(); return; }
  const cs = getComputedStyle(el);
  el.style.overflow = "hidden"; el.style.boxSizing = "content-box";
  el.animate([{ height: el.offsetHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) + "px", paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, marginTop: cs.marginTop, marginBottom: cs.marginBottom, opacity: 1 }, shut], { duration: 300, easing: POP_EASE }).onfinish = () => el.remove();
};
document.addEventListener("click", (e) => {
  const a = e.target.closest(".cite a[href^='#s']");
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const li = document.getElementById(a.getAttribute("href").slice(1));
  if (!li || !li.closest(".sources")) return;
  e.preventDefault();
  const host = a.closest("li, p, dd, td") || a.parentElement;
  const open = host.querySelector(":scope > .cite-pop") || (host.nextElementSibling?.classList.contains("cite-pop") ? host.nextElementSibling : null);
  const same = open && open.dataset.for === li.id;
  if (open) { document.querySelector(`.cite a[aria-expanded="true"][data-pop="${open.id}"]`)?.setAttribute("aria-expanded", "false"); fold(open); }
  if (same) return;
  const link = li.querySelector(".src-name a");
  const name = (link.querySelector(".vh") || link).innerHTML;
  const date = li.querySelector(".src-date")?.textContent || "Checked " + (li.dataset.checked || "");
  const pop = document.createElement(host.matches("li, dd, td") ? "span" : "div");
  pop.className = "cite-pop";
  pop.id = "pop-" + li.id + "-" + Math.random().toString(36).slice(2, 7);
  pop.dataset.for = li.id;
  pop.innerHTML = `<span class="cp-name"><a href="${link.getAttribute("href")}" rel="noopener nofollow">${name}</a></span><q></q><span class="cp-foot"><span>${date}</span><a href="#${li.id}">Source ${li.id.slice(1)} in the list</a></span>`;
  pop.querySelector("q").textContent = li.querySelector("blockquote").textContent;
  if (host.matches("li, dd, td")) host.append(pop); else host.after(pop);
  unfold(pop);
  a.setAttribute("aria-expanded", "true");
  a.dataset.pop = pop.id;
});

// Find your state: a select that goes straight to the state page.
for (const sel of document.querySelectorAll("select[data-go]")) sel.addEventListener("change", () => { if (sel.value) location.href = sel.value; });

// On this page, on a phone: a quiet bar under the nav, built from the desktop table of contents.
const toc = document.querySelector(".with-toc > .toc");
let otpCur = null;
if (toc) {
  const otp = document.createElement("div");
  otp.className = "otp";
  otp.innerHTML = `<button type="button" class="otp-btn" aria-expanded="false" aria-controls="otp-list"><span class="otp-k">On this page</span><span class="otp-cur"></span><svg viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2.5 4.5L6 8l3.5-3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button><ol class="otp-list" id="otp-list"></ol>`;
  const list = otp.querySelector("ol");
  for (const a of toc.querySelectorAll("a[href^='#']")) { const li = document.createElement("li"); li.append(a.cloneNode(true)); list.append(li); }
  const btn = otp.querySelector("button");
  otpCur = otp.querySelector(".otp-cur");
  otpCur.textContent = list.querySelector("a")?.textContent || "";
  const set = (open) => { otp.classList.toggle("is-open", open); btn.setAttribute("aria-expanded", String(open)); };
  btn.addEventListener("click", () => set(!otp.classList.contains("is-open")));
  list.addEventListener("click", (e) => { if (e.target.closest("a")) set(false); });
  document.addEventListener("click", (e) => { if (!otp.contains(e.target)) set(false); });
  addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
  toc.parentElement.prepend(otp);
  document.documentElement.classList.add("has-otp");
}

// On this page: mark the section in view (the last heading above the upper third of the screen).
const tocLinks = [...document.querySelectorAll(".toc a[href^='#']")];
if (tocLinks.length) {
  const otpLinks = [...document.querySelectorAll(".otp-list a")];
  const pairs = tocLinks.map((l, i) => [document.getElementById(l.getAttribute("href").slice(1)), l, otpLinks[i]]).filter(([t]) => t);
  let last = null, queued = false;
  const pick = () => {
    queued = false;
    const line = innerHeight * 0.3;
    let best = pairs[0];
    for (const pr of pairs) if (pr[0].getBoundingClientRect().top < line) best = pr;
    if (best === last) return;
    last = best;
    for (const pr of pairs) { pr[1].classList.toggle("is-active", pr === best); pr[2]?.classList.toggle("is-active", pr === best); }
    if (otpCur) otpCur.textContent = best[1].textContent;
  };
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(pick); } }, { passive: true });
  addEventListener("resize", pick);
  pick();
}

// Figures count up once, the first time they come into view. The built page already holds the final number.
const counts = [...document.querySelectorAll("[data-count]")];
if (counts.length && !calm() && "IntersectionObserver" in window) {
  const fmt = (n) => n.toLocaleString("en-US");
  const run = (el) => {
    const to = +el.dataset.count, t0 = performance.now(), ms = 900 + Math.min(500, to);
    el.style.minWidth = el.offsetWidth + "px";
    el.style.display = "inline-block";
    const step = (now) => { const p = Math.min(1, (now - t0) / ms); el.textContent = fmt(Math.round(to * (1 - Math.pow(1 - p, 4)))); if (p < 1) requestAnimationFrame(step); };
    el.textContent = "0";
    requestAnimationFrame(step);
  };
  const co = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { co.unobserve(e.target); run(e.target); } }, { threshold: 0.9 });
  counts.forEach((el) => co.observe(el));
}

// A link to something inside a closed fold opens the fold first (sources list, more lines, older months).
const unfoldTo = (id) => { let d = id && document.getElementById(id)?.closest("details"); while (d) { d.open = true; d = d.parentElement.closest("details"); } };
document.addEventListener("click", (e) => { const a = e.target.closest("a[href^='#']"); if (a && !a.closest(".cite")) unfoldTo(decodeURIComponent(a.getAttribute("href").slice(1))); }, true);
const showHash = () => { const id = decodeURIComponent(location.hash.slice(1)); if (!id) return; const t = document.getElementById(id); if (!t?.closest("details:not([open])")) return; unfoldTo(id); requestAnimationFrame(() => t.scrollIntoView({ block: "start", behavior: "instant" })); };
addEventListener("hashchange", showHash);
showHash();
addEventListener("beforeprint", () => document.querySelectorAll(".more-lines, .src-fold, .fr-older").forEach((d) => { d.open = true; }));
