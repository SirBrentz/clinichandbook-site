export const usd = (n, d = 0) => (isFinite(n) ? (+n.toFixed(d) < 0 ? "-" : "") + "$" + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) : "n/a");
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
  const motion = typeof window !== "undefined" && big ? import("/motion.js?v=2175c5ba") : null;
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
      if (typeof val === "object") { if ("text" in val) node.textContent = val.text; if ("neg" in val) node.classList.toggle("neg", val.neg); if ("basis" in val) node.style.flexBasis = Math.max(0, Math.min(100, val.basis)) + "%"; if (val.attrs) for (const [a, x] of Object.entries(val.attrs)) node.setAttribute(a, x); if (val.vars) for (const [a, x] of Object.entries(val.vars)) node.style.setProperty(a, x); }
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

// Charts for the calculators (sprint: tools, 2026-12-20). A compute function may return, for an element id,
// { attrs: { d: "..." } } to set attributes (an SVG path), { vars: { "--x": "12px" } } to set CSS custom properties (a marker
// moves by transform, so it slides on change), or { text } as before. The build applies the same output to the page, so
// the chart is drawn without JavaScript and nothing moves on load.
// An axis top that splits into four round steps (4 x 1, 1.5, 2, 2.5, 3, 4, 5, 6 or 8 times a power of ten).
export const niceMax = (v) => { if (!(v > 0) || !isFinite(v)) return 4; const q = v / 4, e = Math.pow(10, Math.floor(Math.log10(q))), f = q / e; return 4 * [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => f <= s + 1e-9) * e; };
// Short figures for axis labels: $1.2k, $30M, $4B, $2T (and the same without the dollar sign, for counts).
const kfmt = (n, cur) => { const a = Math.abs(n), s = (n < 0 ? "-" : "") + cur; if (a >= 1e15) return s + a.toExponential(1); for (const [v, u] of [[1e12, "T"], [1e9, "B"], [1e6, "M"], [1e3, "k"]]) if (a >= v) return s + +(a / v).toFixed(a >= v * 10 ? 0 : 1) + u; return s + (a >= 10 || a === Math.round(a) ? Math.round(a) : +a.toFixed(2)); };
export const kusd = (n) => kfmt(n, "$");
export const knum = (n) => kfmt(n, "");
// The plot box every calculator chart uses: viewBox 0 0 600 284, plot from (64, 30) to (594, 246). The y labels sit in the
// gutter left of the plot, right-aligned on their guide (tools-polish, 2026-12-20), so no line of the chart can cross them.
export const BOX = { W: 600, H: 284, L: 64, R: 594, T: 30, B: 246 };
export const px = (x, X) => BOX.L + (X > 0 ? Math.max(0, Math.min(1, x / X)) : 0) * (BOX.R - BOX.L);
export const py = (y, Y) => BOX.B - (Y > 0 ? Math.max(0, Math.min(1, y / Y)) : 0) * (BOX.B - BOX.T);
export const path = (pts, X, Y) => pts.map(([x, y], i) => `${i ? "L" : "M"}${px(x, X).toFixed(1)} ${py(y, Y).toFixed(1)}`).join("");
// Four horizontal guides and their labels, as outputs: ids <p>-y1 .. <p>-y4 and <p>-g1 .. <p>-g4.
export const yTicks = (p, Y, fmt = kusd) => Object.fromEntries([1, 2, 3, 4].flatMap((k) => [[`${p}-y${k}`, { text: fmt((Y * k) / 4), attrs: { x: BOX.L - 8, y: (py((Y * k) / 4, Y) + 4).toFixed(1), "text-anchor": "end" } }], [`${p}-g${k}`, { attrs: { y1: py((Y * k) / 4, Y).toFixed(1), y2: py((Y * k) / 4, Y).toFixed(1) } }]]));
// Where a point's label goes: on the side named first in `order` that keeps the label inside the plot ("ul" up-left,
// "ur" up-right, "dl" down-left, "dr" down-right). Returns the label's x, y and anchor, relative to the point.
// w is the label's width in plot units (about 7.5 per character at 13px; phones draw text larger, so allow for it).
export const place = (x, y, w, order) => {
  const fits = { ul: x - 12 - w >= BOX.L && y - 30 >= BOX.T - 24, ur: x + 12 + w <= BOX.R && y - 30 >= BOX.T - 24, dl: x - 12 - w >= BOX.L && y + 30 <= BOX.B, dr: x + 12 + w <= BOX.R && y + 30 <= BOX.B };
  const at = { ul: { x: -12, y: -14, "text-anchor": "end" }, ur: { x: 12, y: -14, "text-anchor": "start" }, dl: { x: -12, y: 26, "text-anchor": "end" }, dr: { x: 12, y: 26, "text-anchor": "start" } };
  return at[order.find((k) => fits[k]) || order[0]];
};
