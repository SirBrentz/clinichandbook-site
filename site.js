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
