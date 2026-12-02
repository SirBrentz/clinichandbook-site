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
    for (const g of document.querySelectorAll(".gloss-group")) g.hidden = ![...g.querySelectorAll(".gloss-item")].some((i) => !i.hidden);
  });
}

if (document.querySelector("canvas.field")) import("/field.js");
if (document.getElementById("map")) import("/map.js");
