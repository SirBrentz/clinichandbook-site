export const usd = (n, d = 0) => (isFinite(n) ? (n < 0 ? "-" : "") + "$" + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) : "n/a");
export const num = (n, d = 0) => (isFinite(n) ? n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) : "n/a");
export const pct = (n, d = 0) => (isFinite(n) ? num(n * 100, d) + "%" : "n/a");
// A typed number held inside the field's own min and max (a fill rate of 150% counts as 100%). Never below 0.
export const clampNum = (n, min, max) => Math.min(max ?? Infinity, Math.max(min ?? 0, 0, n));
// "1 month", "2.5 months".
export const months = (s) => `${s} ${s === "1" ? "month" : "months"}`;

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function calc(compute) {
  const form = document.querySelector("[data-calc]");
  const key = "ch:" + location.pathname;
  let mine = false;
  try { const saved = JSON.parse(localStorage.getItem(key) || "null"); if (saved) { mine = true; for (const [k, v] of Object.entries(saved)) if (form.elements[k]) form.elements[k].value = v; } } catch (e) {}
  // Until a number is changed, the result is labeled as example numbers, so the starting figures never read as a claim.
  const card = document.querySelector(".tool-out");
  const tag = document.createElement("p");
  tag.className = "ex-tag";
  tag.innerHTML = "<b>Example numbers</b><span>Change any input to see yours.</span>";
  card?.querySelector("h2")?.after(tag);
  const big = card?.querySelector(".big"), bigLabel = card?.querySelector(".big-label");

  // Phone: the result card sits under the form, so a slim bar at the foot of the screen carries the headline figure
  // while the inputs are on screen. A tap goes to the full result. It slides away once the card itself is in view.
  let peek = null;
  if (card && big && "IntersectionObserver" in window) {
    peek = document.createElement("button");
    peek.type = "button";
    peek.className = "calc-peek";
    peek.innerHTML = '<span class="cp-k">Result</span> <span class="cp-v"></span> <span class="cp-l"></span><svg viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M6 10V2M2.5 5.5L6 2l3.5 3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    document.body.append(peek);
    let formIn = false, cardIn = false;
    const show = () => peek.classList.toggle("is-in", formIn && !cardIn && matchMedia("(max-width: 899px)").matches);
    new IntersectionObserver((es) => { formIn = es[es.length - 1].isIntersecting; show(); }, { rootMargin: "0px 0px -80px 0px" }).observe(form);
    new IntersectionObserver((es) => { cardIn = es[es.length - 1].isIntersecting; show(); }, { rootMargin: "0px 0px -120px 0px" }).observe(card);
    addEventListener("resize", show);
    peek.addEventListener("click", () => card.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" }));
  }
  // The button's name starts with the words it shows (Result or Example, the figure, its label), so voice control matches.
  const name = () => { if (peek) peek.setAttribute("aria-label", `${peek.querySelector(".cp-k").textContent} ${peek.querySelector(".cp-v").textContent} ${peek.querySelector(".cp-l").textContent}`.replace(/\s+/g, " ").trim() + ". Go to the full result."); };
  const mark = () => { card?.classList.toggle("is-example", !mine); tag.hidden = mine; if (peek) { peek.classList.toggle("is-example", !mine); peek.querySelector(".cp-k").textContent = mine ? "Result" : "Example"; name(); } };
  mark();

  // The headline figure rolls digit by digit to its new value (motion.js): the real text changes at once, an aria-hidden
  // layer of the same characters rolls over it, so nothing shifts and nothing wrong is ever read out.
  let first = true;
  const motion = typeof window !== "undefined" && big ? import("/motion.js?v=196f01ba") : null;
  const own = (el) => [...el.childNodes].filter((n) => !(n.classList && n.classList.contains("rd"))).map((n) => n.textContent).join("");
  const roll = (before) => {
    if (first || !big || calm() || own(big) === before) return;
    motion?.then((m) => m.roll(big, before));
  };
  const run = () => {
    const v = {};
    for (const el of form.elements) if (el.name) v[el.name] = el.type === "number" ? clampNum(parseFloat(el.value) || 0, el.min === "" ? null : +el.min, el.max === "" ? null : +el.max) : el.value;
    const before = big ? own(big) : "";
    const out = compute(v);
    for (const [id, val] of Object.entries(out)) {
      const node = document.getElementById(id);
      if (!node) continue;
      if (typeof val === "object") { if ("text" in val) node.textContent = val.text; if ("neg" in val) node.classList.toggle("neg", val.neg); if ("basis" in val) node.style.flexBasis = Math.max(0, Math.min(100, val.basis)) + "%"; }
      else node.textContent = val;
    }
    roll(before);
    first = false;
    if (peek) {
      peek.querySelector(".cp-v").textContent = own(big);
      peek.querySelector(".cp-l").textContent = bigLabel?.textContent || "";
      peek.classList.toggle("neg", big.classList.contains("neg"));
      name();
    }
    if (mine) try { const s = {}; for (const el of form.elements) if (el.name) s[el.name] = el.value; localStorage.setItem(key, JSON.stringify(s)); } catch (e) {}
  };
  form.addEventListener("input", () => { if (!mine) { mine = true; mark(); } run(); });
  // Leaving a field with a number outside its range puts the number that was used back in the field.
  form.addEventListener("change", (e) => {
    const el = e.target;
    if (el.type !== "number" || el.value === "") return;
    const used = clampNum(parseFloat(el.value) || 0, el.min === "" ? null : +el.min, el.max === "" ? null : +el.max);
    if (used !== parseFloat(el.value)) { el.value = String(used); run(); }
  });
  form.addEventListener("reset", () => { try { localStorage.removeItem(key); } catch (e) {} mine = false; mark(); setTimeout(run); });
  run();
}
