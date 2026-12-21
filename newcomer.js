// Newcomer pages (/start/ and the careers hub, sprint 2026-12-19).
// 1. /start/ "Who works in one": a tap on a role in the clinic plan shows that role's card. Without this script every card
//    is listed under the plan, and each mark is a link to its card, so nothing is lost.
// 2. Arrival: the first time a figure comes into view, its parts step in (pixel steps, CSS). Never under reduced motion;
//    before the class is added, and without the script, the figure rests in its final state.
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

const who = document.querySelector(".st-who");
if (who) {
  const marks = [...who.querySelectorAll(".st-mark")];
  const cards = [...who.querySelectorAll(".st-role")];
  const pick = (slug) => {
    const card = cards.find((c) => c.dataset.who === slug);
    if (!card) return null;
    for (const c of cards) c.classList.toggle("is-on", c === card);
    for (const m of marks) {
      const on = m.dataset.who === slug;
      m.classList.toggle("is-on", on);
      if (on) m.setAttribute("aria-current", "true"); else m.removeAttribute("aria-current");
    }
    return card;
  };
  who.classList.add("is-live");
  const fromHash = () => (location.hash.startsWith("#who-") ? pick(decodeURIComponent(location.hash.slice(5))) : null);
  if (!fromHash() && marks.length) pick(marks[0].dataset.who);
  who.addEventListener("click", (e) => {
    const m = e.target.closest(".st-mark");
    if (!m || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    const card = pick(m.dataset.who);
    if (!card) return;
    history.replaceState(history.state, "", "#who-" + m.dataset.who);
    card.classList.add("swap"); setTimeout(() => card.classList.remove("swap"), 400);
    // On a phone the card sits under the plan: bring it up only if it is out of sight.
    const r = card.getBoundingClientRect();
    if (r.top > innerHeight * 0.55 || r.bottom < 80) card.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: r.height < innerHeight - 100 ? "nearest" : "start" });
  });
  addEventListener("hashchange", fromHash);
}

// Sprint critic-2 (2026-12-20): one quick fade (120 ms, 6px), at most 40 ms between the first part and the last, started a
// little before the figure scrolls into sight. A figure already on the screen at load is left at rest. Nothing is hidden
// before the class is added, so a figure the observer never reaches still shows.
if (!reduce && "IntersectionObserver" in window) {
  const parts = { ".st-plan": ".st-mark", ".st-layers": ".st-l", ".st-eq": ".st-eq-row > *, .st-eq-four li", ".lad-plot": ".lad-r" };
  const io = new IntersectionObserver((es) => {
    for (const e of es) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      e.target.classList.add("arrive");
      // Once played, the class goes, so a resize, a print or a full-page capture can never replay it from the start.
      setTimeout(() => e.target.classList.remove("arrive"), 400);
    }
  }, { rootMargin: "0px 0px 15% 0px", threshold: 0 });
  for (const [sel, kids] of Object.entries(parts)) {
    for (const n of document.querySelectorAll(sel)) {
      const ks = [...n.querySelectorAll(kids)];
      ks.forEach((k, i) => { k.style.setProperty("--i", i); k.style.setProperty("--ad", Math.round((i * 40) / Math.max(1, ks.length - 1)) + "ms"); });
      if (n.getBoundingClientRect().top < innerHeight) continue;
      io.observe(n);
    }
  }
}
