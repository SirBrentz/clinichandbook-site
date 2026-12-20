// The role map (front-door, 2026-12-20): one row of license chips colours every state by what its who-may-inject lines say
// about that license. The build writes the default view (all lines on record) and every state's marks for each license in
// data attributes (data-r: one letter per license, data-h: the link for each), and checks them against each state page's own
// role strip. This script only swaps data-k, the link and the label, and counts. Colour is never the only sign: each mark has
// its own shape (the stylesheet). The sweep is stepped, 120 ms a state, and off under reduced motion.
const WORD = { r: "Rules on record", b: "Boards only so far", x: "A line says may not", n: "Named in a line, with conditions", a: "Named only in a line about something else", s: "No line on record yet", o: "Not researched yet" };
const ORDER = ["x", "n", "a", "s", "o"];
for (const root of document.querySelectorAll("[data-rmap]")) {
  const names = JSON.parse(root.dataset.roles || "[]");
  const chips = [...root.querySelectorAll(".rm-chips button")];
  const marks = [...root.querySelectorAll("[data-r]")];
  const tiles = marks.filter((m) => m.classList.contains("rm-t"));
  const keys = [...root.querySelectorAll(".rm-keys li")];
  const now = root.querySelector(".rm-now"), read = root.querySelector(".rm-read");
  const base = read ? read.textContent : "";
  let cur = -1;
  const word = (m) => WORD[m.dataset.k] || "";
  const set = (i, act) => {
    cur = i;
    if (act) root.classList.add("rm-go");
    root.dataset.view = i < 0 ? "all" : "role";
    for (const c of chips) c.setAttribute("aria-pressed", String(+c.dataset.i === i));
    for (const m of marks) {
      const k = i < 0 ? m.dataset.d : m.dataset.r[i];
      m.dataset.k = k;
      m.setAttribute("href", m.dataset.h.split("|")[i + 1]);
      m.setAttribute("aria-label", `${m.dataset.n}${i < 0 ? "" : `, ${names[i].toLowerCase()}`}: ${WORD[k]}`);
    }
    const n = {};
    for (const t of tiles) n[t.dataset.k] = (n[t.dataset.k] || 0) + 1;
    for (const li of keys) { const k = li.dataset.k; li.hidden = i < 0 ? !"rb".includes(k) : !ORDER.includes(k); li.querySelector("b").textContent = n[k] || 0; }
    if (now) now.textContent = i < 0 ? `All lines on record: ${n.r || 0} states with rules on record.` : `${names[i]}: ${ORDER.filter((k) => n[k]).map((k) => `${WORD[k].toLowerCase()}, ${n[k]}`).join("; ")}.`;
    if (read) read.textContent = i < 0 ? base : names[i];
  };
  for (const c of chips) c.addEventListener("click", () => set(+c.dataset.i, true));
  // Arrow keys move along the chips (they stay separate Tab stops too).
  root.querySelector(".rm-chips")?.addEventListener("keydown", (e) => {
    const at = chips.indexOf(document.activeElement);
    if (at < 0 || !["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const to = e.key === "Home" ? 0 : e.key === "End" ? chips.length - 1 : (at + (e.key === "ArrowRight" ? 1 : -1) + chips.length) % chips.length;
    chips[to].focus();
    chips[to].click();
  });
  // The readout under the map: the state under the pointer or keyboard focus, and its mark in words.
  const show = (m) => { if (read) read.textContent = m ? `${m.dataset.n}: ${word(m)}` : cur < 0 ? base : names[cur]; };
  root.addEventListener("pointerover", (e) => show(e.target.closest?.("[data-r]")));
  root.addEventListener("pointerleave", () => show(null));
  root.addEventListener("focusin", (e) => show(e.target.closest?.("[data-r]")));
  // A link may name a license: ?role=RN (or the full key) picks it on load, without the sweep.
  const q = new URLSearchParams(location.search).get("role");
  const at = q ? chips.findIndex((c) => (c.dataset.role || "").toLowerCase() === q.toLowerCase()) : -1;
  if (at > 0) set(+chips[at].dataset.i, false);
  // The home page's map opens on registered nurses: set while the script first runs, before the map is in view, so the
  // key's extra rows never move what is on screen. Without a script it shows the default view.
  else if (root.dataset.auto) set(+root.dataset.auto, false);
  root.classList.add("rm-live");
}
