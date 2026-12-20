// Checklists and the resources page. Ticks are kept in this browser only (localStorage), per checklist; nothing is sent.
const KEY = (slug) => `ch-cl:${slug}`;
const read = (slug) => { try { return JSON.parse(localStorage.getItem(KEY(slug)) || "{}"); } catch { return {}; } };
const write = (slug, v) => { try { localStorage.setItem(KEY(slug), JSON.stringify(v)); } catch { /* private mode: ticks last for the visit */ } };

const root = document.querySelector("[data-checklist]");
if (root) {
  const slug = root.dataset.checklist;
  const boxes = [...root.querySelectorAll("input.cl-box")];
  const prog = document.getElementById("cl-progress"), bar = document.getElementById("cl-bar"), reset = document.getElementById("cl-reset");
  const saved = read(slug);
  for (const b of boxes) b.checked = !!saved.done?.[b.dataset.k];
  const show = () => {
    const n = boxes.filter((b) => b.checked).length;
    prog.textContent = `${n} of ${boxes.length} done`;
    if (bar) bar.style.setProperty("--p", String(n / boxes.length));
    reset.hidden = !n;
    for (const b of boxes) b.closest("li").classList.toggle("is-done", b.checked);
    // Sprint "leaf": one square per line in the bar (in list order), and each group's own count beside its heading.
    for (const b of boxes) bar?.querySelector(`i[data-k="${b.dataset.k}"]`)?.classList.toggle("is-on", b.checked);
    for (const gc of root.querySelectorAll(".cl-gc[data-g]")) {
      const gb = boxes.filter((b) => b.dataset.k.split("-")[0] === gc.dataset.g), d = gb.filter((b) => b.checked).length;
      gc.textContent = `${d} of ${gb.length}`;
      gc.classList.toggle("is-full", d === gb.length);
    }
  };
  root.addEventListener("change", (e) => {
    if (!e.target.matches("input.cl-box")) return;
    const done = Object.fromEntries(boxes.filter((b) => b.checked).map((b) => [b.dataset.k, 1]));
    write(slug, { done, at: new Date().toISOString().slice(0, 10) });
    show();
  });
  reset.addEventListener("click", () => { for (const b of boxes) b.checked = false; write(slug, { done: {} }); show(); });
  document.getElementById("cl-status").hidden = false;
  show();
}

// Resources page: a state's board sites, from the data the state pages use. The list is in the page; this only filters it.
const pick = document.getElementById("lic-state");
if (pick) {
  const rows = [...document.querySelectorAll("[data-lic]")];
  const empty = document.getElementById("lic-empty");
  const show = () => { let any = false; for (const r of rows) { const on = r.dataset.lic === pick.value; r.hidden = !on; any ||= on; } empty.hidden = any; };
  pick.closest(".lic-pick").hidden = false;
  pick.addEventListener("change", show);
  show();
}
