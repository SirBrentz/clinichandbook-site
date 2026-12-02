export const usd = (n, d = 0) => (isFinite(n) ? (n < 0 ? "-" : "") + "$" + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) : "n/a");
export const num = (n, d = 0) => (isFinite(n) ? n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) : "n/a");
export const pct = (n, d = 0) => (isFinite(n) ? num(n * 100, d) + "%" : "n/a");

export function calc(compute) {
  const form = document.querySelector("[data-calc]");
  const key = "ch:" + location.pathname;
  try { const saved = JSON.parse(localStorage.getItem(key) || "{}"); for (const [k, v] of Object.entries(saved)) if (form.elements[k]) form.elements[k].value = v; } catch (e) {}
  const run = () => {
    const v = {};
    for (const el of form.elements) if (el.name) v[el.name] = el.type === "number" ? Math.max(0, parseFloat(el.value) || 0) : el.value;
    const out = compute(v);
    for (const [id, val] of Object.entries(out)) {
      const node = document.getElementById(id);
      if (!node) continue;
      if (typeof val === "object") { if ("text" in val) node.textContent = val.text; if ("neg" in val) node.classList.toggle("neg", val.neg); if ("basis" in val) node.style.flexBasis = Math.max(0, Math.min(100, val.basis)) + "%"; }
      else node.textContent = val;
    }
    try { const s = {}; for (const el of form.elements) if (el.name) s[el.name] = el.value; localStorage.setItem(key, JSON.stringify(s)); } catch (e) {}
  };
  form.addEventListener("input", run);
  form.addEventListener("reset", () => { try { localStorage.removeItem(key); } catch (e) {} setTimeout(run); });
  run();
}
