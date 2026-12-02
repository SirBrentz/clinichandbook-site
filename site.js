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

if (document.querySelector("canvas.field")) import("/field.js");
if (document.getElementById("map")) import("/map.js");
if (document.querySelector("#course-data, [data-course-tile]")) import("/academy.js");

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
document.addEventListener("click", (e) => {
  const a = e.target.closest(".cite a[href^='#s']");
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const li = document.getElementById(a.getAttribute("href").slice(1));
  if (!li || !li.closest(".sources")) return;
  e.preventDefault();
  const host = a.closest("li, p, dd, td") || a.parentElement;
  const open = host.querySelector(":scope > .cite-pop") || (host.nextElementSibling?.classList.contains("cite-pop") ? host.nextElementSibling : null);
  const same = open && open.dataset.for === li.id;
  if (open) { document.querySelector(`.cite a[aria-expanded="true"][data-pop="${open.id}"]`)?.setAttribute("aria-expanded", "false"); open.remove(); }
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
  a.setAttribute("aria-expanded", "true");
  a.dataset.pop = pop.id;
});

// On this page: mark the section in view.
const tocLinks = [...document.querySelectorAll(".toc a[href^='#']")];
if (tocLinks.length && "IntersectionObserver" in window) {
  const map = new Map(tocLinks.map((l) => [document.getElementById(l.getAttribute("href").slice(1)), l]).filter(([t]) => t));
  const vis = new Set();
  const pick = () => {
    let best = null;
    for (const t of map.keys()) if (vis.has(t) && (!best || t.getBoundingClientRect().top < best.getBoundingClientRect().top)) best = t;
    if (!best) return;
    for (const l of tocLinks) l.classList.toggle("is-active", l === map.get(best));
  };
  const tio = new IntersectionObserver((es) => { for (const e of es) e.isIntersecting ? vis.add(e.target) : vis.delete(e.target); pick(); }, { rootMargin: "-80px 0px -55% 0px" });
  map.forEach((l, t) => tio.observe(t));
}
