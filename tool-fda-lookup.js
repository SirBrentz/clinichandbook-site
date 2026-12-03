// FDA record lookup: the live search. The reader's browser asks openFDA directly (it allows any origin and needs no key).
// Rendering is shared with the saved list (tool-fda-core.js), so both read the same way.
import { fetchAll, normalize, render, clean, fmtDate } from "/tool-fda-core.js?v=6ddf9ad1";

const form = document.getElementById("fl-form");
const input = document.getElementById("fl-q");
const outEl = document.getElementById("fl-out");
const btn = form.querySelector("button");
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const today = new Date().toLocaleDateString("en-CA");
let busy = false, last = 0;

const fetcher = (url, opts) => fetch(url, { ...opts, signal: AbortSignal.timeout(20000) });

async function search(raw) {
  const q = clean(raw);
  outEl.hidden = false;
  if (q.length < 2) { outEl.innerHTML = `<p class="fl-warn" role="alert">Type at least two letters of a product, brand or generic name.</p>`; return; }
  const wait = 1200 - (Date.now() - last);
  if (busy) return;
  busy = true; btn.disabled = true;
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last = Date.now();
  outEl.setAttribute("aria-busy", "true");
  outEl.innerHTML = `<p class="fl-status">Searching FDA records for “${esc(q)}”…</p>`;
  try {
    const n = normalize(await fetchAll(q, fetcher));
    const parts = Object.keys(n.urls).length;
    if (n.failed.length === parts) {
      const limit = n.failed.some((f) => f.why === "limit");
      outEl.innerHTML = `<h2 id="fl-res" tabindex="-1">Results for “${esc(q)}”</h2><p class="fl-warn" role="alert">${limit ? "openFDA's limit on searches from one connection was reached. Wait a minute, then search again." : "openFDA did not answer. Check your connection or try again in a moment."} The saved records below still work.</p>`;
    } else {
      outEl.innerHTML = `<h2 id="fl-res" tabindex="-1">Results for “${esc(q)}”</h2><p class="fl-asof">Live from openFDA, ${fmtDate(today)}.${n.updated ? ` openFDA lists its data as updated ${fmtDate(n.updated)}.` : ""} Each record links to FDA.</p>${render(n, 3)}<details class="fl-how"><summary>The exact searches</summary><ul>${Object.entries(n.urls).map(([k, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener nofollow">${esc(k)}<span class="vh"> (opens in a new tab)</span></a></li>`).join("")}</ul></details>`;
    }
    const u = new URL(location.href); u.searchParams.set("q", q); history.replaceState(null, "", u);
    document.getElementById("fl-res")?.focus({ preventScroll: true });
    outEl.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  } catch (e) {
    outEl.innerHTML = `<p class="fl-warn" role="alert">The search could not run. Try again in a moment. The saved records below still work.</p>`;
  } finally {
    busy = false; btn.disabled = false; outEl.removeAttribute("aria-busy");
  }
}

form.addEventListener("submit", (e) => { e.preventDefault(); search(input.value); });
const start = new URLSearchParams(location.search).get("q");
if (start) { input.value = clean(start); search(start); }
