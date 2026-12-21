// Arriving from a course module: ?from=<course>/<module> on the address, or kept in this history entry after a reload or Back.
const fromQs = new URLSearchParams(location.search).get("from");
const fromModule = fromQs && /^[a-z0-9-]+\/[a-z0-9-]+$/.test(fromQs) ? fromQs : (history.state && history.state.chFrom) || null;

// Pages opened, kept in this browser only. "ch:opened" holds, per module ("<course>/<module>"), the pages opened from that
// module's reading list, so a page read for module 1 is not marked Opened in module 3. "_legacy" keeps the pages opened
// before per-module tracking began (once, from "ch:visited"), so nobody loses the marks they had.
try {
  const p = location.pathname.replace(/index\.html$/, "");
  const v = JSON.parse(localStorage.getItem("ch:visited") || "[]");
  let o = JSON.parse(localStorage.getItem("ch:opened") || "null");
  if (!o || typeof o !== "object") o = { _legacy: v.slice() };
  if (fromModule) { const l = (o[fromModule] ||= []); if (!l.includes(p)) l.push(p); }
  localStorage.setItem("ch:opened", JSON.stringify(o));
  if (!v.includes(p)) { v.push(p); localStorage.setItem("ch:visited", JSON.stringify(v.slice(-400))); }
} catch (e) {}

// The nav: white glass once scrolled. On the home hero it stays white-on-blue (deep glass) while the blue is under it,
// and turns white where the field has faded, so its colours never pass through a pale, low-contrast middle.
const nav = document.getElementById("nav");
const hero = document.querySelector(".home .hero");
let heroEdge = 0;
const measure = () => { heroEdge = hero ? hero.offsetHeight * 0.7 - nav.offsetHeight : 0; };
const onScroll = () => {
  const y = scrollY;
  if (!hero) { nav.classList.toggle("scrolled", y > 24); return; }
  nav.classList.toggle("over-hero", y > 24 && y < heroEdge);
  nav.classList.toggle("scrolled", y >= heroEdge);
};
measure();
addEventListener("scroll", onScroll, { passive: true });
addEventListener("resize", () => { measure(); onScroll(); }, { passive: true });
onScroll();

// Reveals (sprint critic-2): a block already on the screen at load rests at once; one below it fades in (120 ms) as it
// nears the screen. The block is never hidden before this runs.
const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { const t = e.target; t.classList.add("in"); io.unobserve(t); setTimeout(() => t.classList.add("done"), 400); } }, { rootMargin: "0px 0px 15% 0px", threshold: 0 });
document.querySelectorAll(".reveal").forEach((n) => { if (n.getBoundingClientRect().top < innerHeight) n.classList.add("in", "done"); else io.observe(n); });

// List filters. A name that starts with what was typed comes first, then a name with a word that starts with it, then
// anything else that contains it ("ne": Nebraska, Nevada and New York before Connecticut). An empty filter puts the
// list back in its own order. When nothing matches, the note under the box offers to clear it.
for (const input of document.querySelectorAll("[data-filter]")) {
  const items = [...document.querySelectorAll(input.dataset.filter)];
  const home = new Map(items.map((it, i) => [it, i]));
  const nameOf = (it) => (it.querySelector("strong") || it).textContent.trim().toLowerCase();
  const rank = (it, q) => { const n = nameOf(it); return n.startsWith(q) ? 0 : n.split(/[^a-z0-9]+/).some((w) => w.startsWith(q)) ? 1 : 2; };
  const none = document.querySelector("[data-none]");
  if (none && !none.querySelector(".sr-try")) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "sr-try";
    b.textContent = "Clear filter";
    b.addEventListener("click", () => { input.value = ""; input.dispatchEvent(new Event("input")); input.focus(); });
    none.classList.add("filter-none");
    none.append(" ", b);
  }
  input.addEventListener("input", () => {
    const q = input.value.trim().toLowerCase();
    for (const it of items) it.hidden = q !== "" && !it.textContent.toLowerCase().includes(q);
    const byParent = new Map();
    for (const it of items) { const p = it.parentElement; if (!byParent.has(p)) byParent.set(p, []); byParent.get(p).push(it); }
    for (const [p, its] of byParent) {
      const order = its.slice().sort((a, b) => (q ? (a.hidden - b.hidden) || (rank(a, q) - rank(b, q)) : 0) || home.get(a) - home.get(b));
      if (order.some((it, i) => p.children[i] !== it)) p.append(...order);
    }
    for (const g of document.querySelectorAll("[data-group]")) g.hidden = ![...g.querySelectorAll(input.dataset.filter)].some((i) => !i.hidden);
    if (none) none.hidden = items.some((i) => !i.hidden);
  });
}

// The WebGL field (raw WebGL, no library) and the map (three.js, the heaviest file) load once the page has loaded and the browser is idle,
// so the text and buttons paint first. The map waits until it is near the screen.
const later = (fn) => { const go = () => ("requestIdleCallback" in window ? requestIdleCallback(fn, { timeout: 1200 }) : setTimeout(fn, 200)); if (document.readyState === "complete") go(); else addEventListener("load", go, { once: true }); };
if (document.querySelector("canvas.field")) later(() => import("/field.js?v=0bea932a"));
const mapBox = document.getElementById("map");
// The still picture of the map is often the largest thing on the page: three.js is only asked for once it has painted.
// Where the browser reports its largest paint, wait for the one that is the map (or any paint after the picture is
// decoded); elsewhere, two frames after decoding. Never more than 2.5 s.
const stillPainted = (box) => new Promise((res) => {
  let over = false;
  const go = () => { if (!over) { over = true; res(); } };
  const m = getComputedStyle(box, "::before").backgroundImage.match(/url\("?([^")]+)"?\)/);
  const img = new Image();
  let decoded = Infinity;
  const ready = m && img.decode ? ((img.src = m[1]), img.decode().catch(() => {})) : Promise.resolve();
  ready.then(() => { decoded = performance.now(); });
  if (!(PerformanceObserver.supportedEntryTypes || []).includes("largest-contentful-paint")) { ready.then(() => requestAnimationFrame(() => requestAnimationFrame(go))); return; }
  const po = new PerformanceObserver((l) => { if (l.getEntries().some((e) => e.element === box || e.startTime >= decoded)) { po.disconnect(); go(); } });
  po.observe({ type: "largest-contentful-paint", buffered: true });
  setTimeout(() => { po.disconnect(); go(); }, 2500);
});
if (mapBox) later(() => stillPainted(mapBox).then(() => {
  if (!("IntersectionObserver" in window)) { import("/map.js?v=f227e212"); return; }
  const mo = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { mo.disconnect(); import("/map.js?v=f227e212"); } }, { rootMargin: "600px 0px" });
  mo.observe(mapBox);
}));
if (document.querySelector("#course-data, [data-course-tile]")) import("/academy.js?v=49a47ae6");

// Print buttons: one delegated handler, so a click prints once. A print class stays on until the dialog closes.
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-print]");
  if (!b) return;
  const cls = b.dataset.print ? "print-" + b.dataset.print : "";
  if (cls) { document.body.classList.add(cls); addEventListener("afterprint", () => document.body.classList.remove(cls), { once: true }); }
  print();
});

// Layers (the phone menu, the search panel): one history entry while open, so the phone's back button closes the layer
// instead of leaving the page. close(silent) shuts the layer without touching history.
const layer = { close: null, pushed: false };
const openLayer = (close) => {
  if (layer.close && layer.close !== close) { const prev = layer.close; layer.close = null; prev(true); }
  layer.close = close;
  if (!layer.pushed) { try { history.pushState({ ...(history.state || {}), chLayer: 1 }, ""); layer.pushed = true; } catch (e) {} }
};
const closeLayer = (leaving) => {
  layer.close = null;
  if (layer.pushed && !leaving) { layer.pushed = false; history.back(); }
};
addEventListener("popstate", () => { layer.pushed = false; const f = layer.close; layer.close = null; if (f) f(true); });
const lockScroll = (on) => document.documentElement.classList.toggle("is-locked", on);
const trapTab = (e, box, extra = []) => {
  if (e.key !== "Tab") return;
  const f = [...extra, ...box.querySelectorAll("a[href], button:not([disabled]), input, select, textarea")].filter((el) => el.offsetParent !== null || el === document.activeElement);
  if (!f.length) return;
  const i = f.indexOf(document.activeElement);
  if (e.shiftKey && i <= 0) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
};

const toggle = document.querySelector(".nav-toggle");
const menu = document.getElementById("nav-links");
let setMenu = () => {};
if (toggle && menu) {
  const label = toggle.querySelector("span");
  let open = false;
  const shut = (silent, leaving) => {
    if (!open) return;
    open = false;
    nav.classList.remove("menu-open"); toggle.setAttribute("aria-expanded", "false"); label.textContent = "Menu"; lockScroll(false);
    if (!silent) closeLayer(leaving);
  };
  setMenu = (want, { restore = true, leaving = false } = {}) => {
    if (want === open) return;
    if (want) {
      open = true;
      nav.classList.add("menu-open"); toggle.setAttribute("aria-expanded", "true"); label.textContent = "Close"; lockScroll(true);
      openLayer((silent) => shut(silent));
    } else { shut(false, leaving); if (restore) toggle.focus({ preventScroll: true }); }
  };
  toggle.addEventListener("click", () => setMenu(!open));
  addEventListener("keydown", (e) => {
    if (!open) return;
    if (e.key === "Escape") setMenu(false);
    else trapTab(e, menu, [toggle]);
  });
  document.addEventListener("click", (e) => {
    if (!open || toggle.contains(e.target)) return;
    if (e.target.closest(".nav-links a")) setMenu(false, { restore: false, leaving: true });
    else if (!e.target.closest(".nav-links")) setMenu(false, { restore: false });
  });
  matchMedia("(min-width: 761px)").addEventListener?.("change", (m) => { if (m.matches) setMenu(false, { restore: false }); });
  // Large text: when the "Menu" word does not fit beside the logo, the button shows its icon only (the word stays for
  // screen readers). Measured, so it holds at any text size or zoom.
  const word = nav.querySelector(".word");
  const fit = () => {
    toggle.classList.remove("icon-only");
    if (getComputedStyle(toggle).display === "none") return;
    const t = toggle.getBoundingClientRect(), w = word ? word.getBoundingClientRect() : { right: 0 };
    if (toggle.scrollWidth > toggle.clientWidth + 1 || t.right > innerWidth || t.left < w.right + 8) toggle.classList.add("icon-only");
  };
  fit();
  addEventListener("resize", fit, { passive: true });
  document.fonts?.ready.then(fit);
}

// The header's two menus on desktop (Learn; Checklists and tools): disclosure buttons, one open at a time. Click, Enter,
// Space or ArrowDown opens; arrows move between rows; Esc closes and returns focus; Tab past the last row, a click
// outside or focus anywhere else closes. With a real mouse a short rest on the label opens it too, and leaving closes a
// menu that hover opened; a click on a hover-opened menu keeps it open. On a phone the buttons are hidden and the rows
// are always listed in the menu sheet.
const grps = [...document.querySelectorAll(".nav-grp")];
if (grps.length) {
  const wide = matchMedia("(min-width: 761px)");
  const mouse = matchMedia("(hover: hover) and (pointer: fine)");
  const btnOf = (g) => g.querySelector(".nav-btn");
  const rowsOf = (g) => [...g.querySelectorAll(".nav-row")];
  let cur = null, byHover = false, tIn = 0, tOut = 0;
  // A closed panel is inert at once, so Tab never lands on a row while it fades out (on a phone none is: the sheet lists them).
  const settle = () => { for (const g of grps) g.querySelector(".nav-m").inert = wide.matches && g !== cur; };
  const shutGrp = (focus) => {
    clearTimeout(tIn); clearTimeout(tOut);
    if (!cur) return;
    const g = cur; cur = null;
    g.classList.remove("is-open"); btnOf(g).setAttribute("aria-expanded", "false"); nav.classList.remove("grp-open"); settle();
    if (focus) btnOf(g).focus({ preventScroll: true });
  };
  const openGrp = (g, hover) => {
    clearTimeout(tIn); clearTimeout(tOut);
    if (cur === g) { if (!hover) byHover = false; return; }
    // Moving from one open menu to the other swaps at once, with no close and reopen between them.
    if (cur) { cur.classList.remove("is-open", "is-swap"); btnOf(cur).setAttribute("aria-expanded", "false"); g.classList.add("is-swap"); }
    else grps.forEach((x) => x.classList.remove("is-swap"));
    cur = g; byHover = hover;
    g.classList.add("is-open"); btnOf(g).setAttribute("aria-expanded", "true"); nav.classList.add("grp-open"); settle();
  };
  settle();
  for (const g of grps) {
    const b = btnOf(g);
    b.addEventListener("click", () => {
      if (!wide.matches) return;
      if (cur !== g) openGrp(g, false);
      else if (byHover) byHover = false;
      else shutGrp(false);
    });
    b.addEventListener("keydown", (e) => {
      if (!wide.matches || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
      e.preventDefault();
      openGrp(g, false);
      const r = rowsOf(g);
      // The panel is still fading in; focus waits a frame so the row is focusable (visibility has turned on).
      requestAnimationFrame(() => (e.key === "ArrowDown" ? r[0] : r.at(-1))?.focus({ preventScroll: true }));
    });
    g.addEventListener("keydown", (e) => {
      const r = rowsOf(g), i = r.indexOf(document.activeElement);
      if (i < 0) return;
      const to = e.key === "ArrowDown" ? r[(i + 1) % r.length] : e.key === "ArrowUp" ? r[(i - 1 + r.length) % r.length] : e.key === "Home" ? r[0] : e.key === "End" ? r.at(-1) : null;
      if (to) { e.preventDefault(); to.focus({ preventScroll: true }); }
    });
    g.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse" || !mouse.matches || !wide.matches) return;
      clearTimeout(tOut);
      if (cur !== g) tIn = setTimeout(() => openGrp(g, true), cur ? 0 : 140);
    });
    g.addEventListener("pointerleave", (e) => {
      if (e.pointerType !== "mouse") return;
      clearTimeout(tIn);
      if (cur === g && byHover) tOut = setTimeout(() => shutGrp(false), 260);
    });
  }
  addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !cur) return;
    const inside = cur.contains(document.activeElement);
    shutGrp(inside);
    if (inside) e.stopPropagation();
  }, true);
  document.addEventListener("focusin", (e) => { if (cur && !cur.contains(e.target)) shutGrp(false); });
  document.addEventListener("click", (e) => { if (cur && !cur.contains(e.target)) shutGrp(false); else if (cur && e.target.closest(".nav-row")) shutGrp(false); });
  wide.addEventListener?.("change", () => { shutGrp(false); settle(); });
  addEventListener("pagehide", () => shutGrp(false));
}

// Site search: a field in the header that widens in place (no dialog). Its code and index load on first use; "/" focuses
// it on a keyboard. On a phone the search button opens the same field across the header row. The 404 page searches the
// missing address.
let searchMod = null;
const loadSearch = () => (searchMod ||= import("/search.js?v=d0255a60"));
const hsRoot = document.querySelector(".hs");
const hsInput = hsRoot?.querySelector(".hs-input");
const hsPhone = () => matchMedia("(max-width: 760px)").matches;
const openSearch = (from) => {
  if (!hsRoot) return;
  const phone = hsPhone();
  // From the phone menu: the menu closes but keeps its history entry, which the search sheet then uses (Back closes it).
  setMenu(false, { restore: false, leaving: true });
  if (!phone && document.activeElement !== hsInput) hsInput.focus({ preventScroll: true });
  return loadSearch().then((m) => m.header(hsRoot, { nav, from: phone ? document.querySelector(".nav-search--icon") : from, phone, openLayer, closeLayer }));
};
if (hsInput) {
  hsInput.addEventListener("focus", () => { if (!searchMod || !nav.classList.contains("hs-on")) openSearch(hsInput); }, { once: true });
  hsRoot.addEventListener("pointerenter", loadSearch, { once: true });
  hsRoot.addEventListener("click", (e) => { if (!e.target.closest(".hs-panel") && document.activeElement !== hsInput && !hsPhone()) hsInput.focus(); });
}
for (const b of document.querySelectorAll("[data-search-open]")) {
  b.addEventListener("click", () => openSearch(b));
  b.addEventListener("pointerenter", loadSearch, { once: true });
}
addEventListener("keydown", (e) => {
  if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target;
  if (t.closest && t.closest("input, textarea, select, [contenteditable]")) return;
  e.preventDefault();
  openSearch(t instanceof HTMLElement && t !== document.body ? t : hsInput);
});
const inlineSearch = document.querySelector("[data-search-inline]");
if (inlineSearch) {
  const miss = decodeURIComponent(location.pathname).replace(/\.html?$/, "").split("/").filter(Boolean).pop() || "";
  loadSearch().then((m) => m.inline(inlineSearch, miss.replace(/[-_+]+/g, " ")));
}

// Arriving from a course module (?from=<course>/<module>): a slim bar back to that module's test. The address bar is put
// back to the clean page address, and the module is kept in this history entry, so a reload or Back keeps the bar.
{
  const qs = new URLSearchParams(location.search);
  const from = fromModule;
  if (fromQs) {
    qs.delete("from");
    try { history.replaceState({ ...(history.state || {}), ...(from ? { chFrom: from } : {}) }, "", location.pathname + (qs.toString() ? "?" + qs : "") + location.hash); } catch (e) {}
  }
  if (from) fetch("/modules.json").then((r) => (r.ok ? r.json() : null)).then((mods) => {
    const m = mods && mods[from];
    if (!m) return;
    const [course, n, total, title] = m;
    const bar = document.createElement("div");
    bar.className = "from-bar";
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "Your course module");
    bar.innerHTML = `<div class="wrap from-in"><span class="fb-k"></span><span class="fb-t"></span><a class="fb-go" href="/training/tracks/${from}/#test">Back to the test <svg viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M1 7h11M8 3l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></a></div>`;
    bar.querySelector(".fb-k").textContent = `${course}, module ${n} of ${total}`;
    bar.querySelector(".fb-t").textContent = title;
    document.body.append(bar);
    document.documentElement.classList.add("has-from-bar");
    requestAnimationFrame(() => requestAnimationFrame(() => bar.classList.add("is-in")));
  }).catch(() => {});
}

// "Your state's page": once the launch planner knows the state, links that say so go straight to it.
try {
  const st = JSON.parse(localStorage.getItem("ch:/tools/launch-planner/") || "{}").form?.state;
  if (st && /^[a-z-]+$/.test(st)) for (const a of document.querySelectorAll('main a[href="/rules/"]')) if (/your state/i.test(a.textContent)) a.href = `/rules/${st}/`;
} catch (e) {}

// Training: the group chips filter the sheet list (press again, or "All", to show every group).
const chipNav = document.querySelector(".list-tools .jump");
if (chipNav && chipNav.querySelector('a[href^="#g-"]')) {
  const chips = [...chipNav.querySelectorAll('a[href^="#g-"]')];
  const groups = chips.map((a) => document.getElementById(a.getAttribute("href").slice(1)));
  // With the script on, each chip is a toggle button (the link stays the fallback without it); Space presses it too.
  for (const a of chips) { a.setAttribute("role", "button"); a.setAttribute("aria-pressed", "false"); }
  chipNav.addEventListener("keydown", (e) => { if (e.key === " " && e.target.closest('a[href^="#g-"]')) { e.preventDefault(); e.target.closest("a").click(); } });
  document.querySelector('[data-filter=".sheet-item"]')?.addEventListener("input", () => chips.forEach((c) => c.setAttribute("aria-pressed", "false")));
  chipNav.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#g-"]');
    if (!a) return;
    e.preventDefault();
    const on = a.getAttribute("aria-pressed") !== "true";
    const f = document.querySelector('[data-filter=".sheet-item"]');
    if (f && f.value) { f.value = ""; f.dispatchEvent(new Event("input")); }
    chips.forEach((c, i) => { const me = c === a && on; c.setAttribute("aria-pressed", String(me)); if (groups[i]) groups[i].hidden = on && c !== a; });
    if (chipNav.scrollWidth > chipNav.clientWidth) chipNav.scrollTo({ left: a.offsetLeft - chipNav.offsetLeft - 16, behavior: calm() ? "auto" : "smooth" });
  });
}

// A citation marker opens its quote under the sentence, instead of jumping to the list at the bottom.
// The card grows from its top edge, then a brand line passes once over the quote (motion.js grow). Closing: the text
// goes first, then the box folds up, then the card is taken away.
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let motionMod = null;
const motion = () => (motionMod ||= import("/motion.js?v=2175c5ba"));
const unfold = (el) => {
  if (calm()) return;
  el.classList.add("is-pre");
  motion().then((m) => { el.classList.remove("is-pre"); m.grow(el, { scan: true }); }, () => el.classList.remove("is-pre"));
};
const fold = (el) => {
  if (calm() || !el.animate) { el.remove(); return; }
  el.classList.add("is-closing");
  motion().then((m) => m.shrink(el)).then(() => el.remove());
};
document.addEventListener("click", (e) => {
  const a = e.target.closest(".cite a[href^='#s']");
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const li = document.getElementById(a.getAttribute("href").slice(1));
  if (!li || !li.closest(".sources")) return;
  e.preventDefault();
  const host = a.closest("li, p, dd, td") || a.parentElement;
  const open = host.querySelector(":scope > .cite-pop:not(.is-closing)") || (host.nextElementSibling?.classList.contains("cite-pop") && !host.nextElementSibling.classList.contains("is-closing") ? host.nextElementSibling : null);
  const same = open && open.dataset.for === li.id;
  if (open) { document.querySelector(`.cite a[aria-expanded="true"][data-pop="${open.id}"]`)?.setAttribute("aria-expanded", "false"); fold(open); }
  if (same) return;
  const link = (li.closest(".src-doc") || li).querySelector(".src-name a");
  const nameEl = link.cloneNode(true);
  nameEl.querySelectorAll(".vh").forEach((v) => v.remove());
  const name = nameEl.innerHTML;
  const date = li.querySelector(".src-date")?.textContent || "Checked " + (li.dataset.checked || "");
  const pop = document.createElement(host.matches("li, dd, td") ? "span" : "div");
  pop.className = "cite-pop";
  pop.id = "pop-" + li.id + "-" + Math.random().toString(36).slice(2, 7);
  pop.dataset.for = li.id;
  pop.innerHTML = `<span class="cp-name"><a href="${link.getAttribute("href")}" target="_blank" rel="noopener nofollow">${name}<span class="vh"> (opens in a new tab)</span></a></span><q></q><span class="cp-foot"><span>${date}</span><a href="#${li.id}">Source ${li.id.slice(1)} in the list</a></span>`;
  pop.querySelector("q").textContent = li.querySelector("blockquote").textContent;
  if (host.matches("li, dd, td")) host.append(pop); else host.after(pop);
  // On a phone, a card inside an indented list item or a narrow definition cell takes the full width of the text column.
  if (host.matches("li, dd") && matchMedia("(max-width: 699px)").matches) {
    const col = host.closest(".prose") || host.closest(".wrap");
    if (col) {
      const cs = getComputedStyle(col), r = col.getBoundingClientRect(), p = pop.getBoundingClientRect();
      const left = r.left + parseFloat(cs.paddingLeft), w = r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      if (p.width < w - 4) { pop.classList.add("cite-pop--wide"); pop.style.marginLeft = `${Math.round(left - p.left)}px`; pop.style.width = `${Math.round(w)}px`; }
    }
  }
  unfold(pop);
  a.setAttribute("aria-expanded", "true");
  a.dataset.pop = pop.id;
});

// Find your state: a select that goes straight to the state page.
for (const sel of document.querySelectorAll("select[data-go]")) sel.addEventListener("change", () => { if (!sel.value) return; if (sel.value === location.hash) showHash(); else location.href = sel.value; });

// On this page, on a phone: a quiet bar under the nav. The build writes it beside the desktop table of contents (shown
// only with the script on), so it is in place at first paint; here it only opens and closes.
const otp = document.querySelector(".with-toc > .otp");
let otpCur = null;
if (otp) {
  const list = otp.querySelector("ol");
  const btn = otp.querySelector("button");
  otpCur = otp.querySelector(".otp-cur");
  const set = (open) => { otp.classList.toggle("is-open", open); btn.setAttribute("aria-expanded", String(open)); };
  btn.addEventListener("click", () => set(!otp.classList.contains("is-open")));
  list.addEventListener("click", (e) => { if (e.target.closest("a")) set(false); });
  document.addEventListener("click", (e) => { if (!otp.contains(e.target)) set(false); });
  addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
  document.documentElement.classList.add("has-otp");
}

// On this page: mark the section in view (the last heading above the upper third of the screen).
const tocLinks = [...document.querySelectorAll(".toc a[href^='#']:not(.toc-card a)")];
if (tocLinks.length) {
  const otpLinks = [...document.querySelectorAll(".otp-list a")];
  const pairs = tocLinks.map((l, i) => [document.getElementById(l.getAttribute("href").slice(1)), l, otpLinks[i]]).filter(([t]) => t);
  let last = null, queued = false, tocBar = null;
  // The 2px bar beside the section in view slides to the next one (200 ms) instead of jumping (desktop rail).
  const toc = tocLinks[0].closest(".toc");
  if (toc && !calm()) {
    const ol = tocLinks[0].parentElement.parentElement;
    const bar = document.createElement("span");
    bar.className = "toc-bar";
    bar.setAttribute("aria-hidden", "true");
    ol.classList.add("has-bar");
    ol.prepend(bar);
    let first = true;
    tocBar = (a) => {
      if (!a.getClientRects().length) return;
      const y = a.offsetTop, h = a.offsetHeight;
      bar.classList.toggle("is-snap", first);
      bar.style.transform = `translateY(${y}px) scaleY(${h})`;
      first = false;
    };
    addEventListener("resize", () => { const a = toc.querySelector("a.is-active"); if (a) { first = true; tocBar(a); } }, { passive: true });
  }
  const pick = () => {
    queued = false;
    const line = innerHeight * 0.3;
    let best = pairs[0];
    // At the top of the page the first item is current, on every page of a kind (a short state page is not "Sources").
    if (scrollY > 8) for (const pr of pairs) if (pr[0].getBoundingClientRect().top < line) best = pr;
    // At the foot of the page a short last section can never reach that line: the last heading in view is current.
    if (scrollY > 8 && scrollY + innerHeight >= document.documentElement.scrollHeight - 4) for (const pr of pairs) { const t = pr[0].getBoundingClientRect().top; if (t >= 0 && t < innerHeight * 0.8) best = pr; }
    if (best === last) return;
    last = best;
    for (const pr of pairs) { pr[1].classList.toggle("is-active", pr === best); pr[2]?.classList.toggle("is-active", pr === best); }
    if (tocBar) tocBar(best[1]);
    if (otpCur) otpCur.textContent = best[1].textContent;
  };
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(pick); } }, { passive: true });
  addEventListener("resize", pick);
  pick();
}

// Figures roll into place once, the first time they come into view (motion.js). The built page holds the final number,
// and it stays the element's text throughout, so a screen reader or a copy never meets a passing value; the digits that
// roll are an aria-hidden layer over it. Without JavaScript and under reduced motion the number simply shows.
const counts = [...document.querySelectorAll("[data-count]")];
if (counts.length && !calm() && "IntersectionObserver" in window) motion().then((m) => m.rollIn(counts));

// Section markers: the three pixels beside a section heading step in the first time the heading is in view (CSS does the
// stepping; this only says when). The method page's four-step row draws the same way, once.
const once = (els, cls, opts) => {
  if (!els.length) return;
  if (calm() || !("IntersectionObserver" in window)) { els.forEach((el) => el.classList.add(cls)); return; }
  const o = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add(cls); o.unobserve(e.target); } }, opts);
  els.forEach((el) => o.observe(el));
};
once([...document.querySelectorAll(".prose > h2, .prose > section > h2")], "mk-in", { rootMargin: "0px 0px -6% 0px" });
// The method row: its connectors are measured first (motion.js stepVars), so each lays one square at a time.
const mSteps = [...document.querySelectorAll(".m-steps")];
if (mSteps.length && !calm() && matchMedia("(min-width: 700px)").matches) motion().then((m) => { mSteps.forEach((o) => m.stepVars([...o.children].slice(0, -1), "x", 0, { dur: 160, span: 40 })); once(mSteps, "is-drawn", { threshold: 0.6 }); });
else once(mSteps, "is-drawn", { threshold: 0.6 });

// Sheets on a phone: secondary sections fold to their heading; a tap opens one. Find in page, a link to the section or to
// anything in it, and printing open it too. Wider screens never fold.
const secFolds = [];
const setSec = (s, open) => { s.closing = false; for (const b of s.parts || [s.body]) b.hidden = open ? false : "until-found"; s.btn.setAttribute("aria-expanded", String(open)); s.el.classList.toggle("is-shut", !open); };
// A tap on a section fold: opening grows the body and passes the scan line over it; closing takes the text away first,
// then folds the box, then hides it. The button says the new state at once.
const toggleSec = (s) => {
  const open = s.btn.getAttribute("aria-expanded") !== "true" || s.closing;
  if (calm() || s.parts) { setSec(s, open); return; }
  if (open) { setSec(s, true); s.body.classList.add("is-pre"); motion().then((m) => { s.body.classList.remove("is-pre"); m.grow(s.body, { scan: true }); }, () => s.body.classList.remove("is-pre")); return; }
  s.btn.setAttribute("aria-expanded", "false");
  s.closing = true;
  motion().then((m) => m.shrink(s.body)).then(() => { if (s.closing) setSec(s, false); });
};
if (document.querySelector("section[data-fold]")) {
  const phone = matchMedia("(max-width: 560px)");
  for (const el of document.querySelectorAll("section[data-fold]")) {
    const h = el.querySelector(":scope > h2");
    if (!h) continue;
    // Long pages (sprint long-pages, data-fold-parts): the summary line stays in view, and so does the section's first figure
    // (.fold-peek); every other child folds where it stands, so the page keeps its structure and reading order. Sheets keep
    // the one .sec-body wrapper.
    const key = h.id || el.id || "sec-" + secFolds.length;
    let parts, peek = null;
    if (el.hasAttribute("data-fold-parts")) {
      const kids = [...el.children].slice([...el.children].indexOf(h) + 1).filter((n) => !n.classList.contains("sec-sum") && !n.classList.contains("gh-ic") && n.tagName !== "SCRIPT");
      peek = kids.find((n) => n.classList.contains("fold-peek")) || null;
      parts = kids.filter((n) => n !== peek);
      parts.forEach((n, i) => { n.id ||= `${key}-p${i + 1}`; n.classList.add("sec-part"); });
    } else {
      const body = document.createElement("div");
      body.className = "sec-body";
      body.id = key + "-body";
      while (h.nextSibling) body.append(h.nextSibling);
      body.querySelectorAll(":scope > .sec-sum").forEach((x) => h.after(x));
      el.append(body);
      parts = [body];
    }
    const body = parts[0];
    el.classList.add("is-fold-ready");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sec-tog";
    btn.setAttribute("aria-controls", parts.map((p) => p.id).join(" "));
    btn.append(...h.childNodes);
    btn.insertAdjacentHTML("beforeend", '<span class="sec-chev" aria-hidden="true"></span>');
    h.append(btn);
    const s = { el, h, body, btn, parts: el.hasAttribute("data-fold-parts") ? parts : null, page: true };
    secFolds.push(s);
    btn.addEventListener("click", () => toggleSec(s));
    parts.forEach((p) => p.addEventListener("beforematch", () => setSec(s, true)));
    // Reached from a course module: every section starts open, so no test answer sits in a closed fold.
    setSec(s, !phone.matches || !!fromModule);
    btn.tabIndex = phone.matches ? 0 : -1;
  }
  phone.addEventListener("change", () => secFolds.forEach((s) => { s.btn.tabIndex = phone.matches ? 0 : -1; if (!phone.matches) setSec(s, true); }));
  // "Open all sections" (long pages): one button above the folds opens or closes every section fold of the page.
  const all = document.querySelector(".sec-all"), mine = secFolds.filter((s) => s.page);
  if (all && mine.length) {
    all.setAttribute("aria-controls", mine.flatMap((s) => (s.parts || [s.body]).map((p) => p.id)).join(" "));
    const word = all.firstElementChild;
    const sync = () => { const open = mine.every((s) => s.btn.getAttribute("aria-expanded") === "true"); all.setAttribute("aria-expanded", String(open)); word.textContent = open ? "Close all sections" : "Open all sections"; };
    all.addEventListener("click", () => { const open = all.getAttribute("aria-expanded") !== "true"; mine.forEach((s) => setSec(s, open)); sync(); });
    mine.forEach((s) => s.btn.addEventListener("click", () => setTimeout(sync, 0)));
    sync();
  }
}
// A state's lines on a phone (who may inject by state): the box stays in view, the lines fold under a button the build
// wrote. A link from the box, Find in page or printing opens them. Wider screens never fold.
for (const body of document.querySelectorAll("[data-lines]")) {
  const btn = document.querySelector(`[aria-controls="${body.id}"]`);
  if (!btn) continue;
  const phone = matchMedia("(max-width: 560px)");
  const s = { el: body, body, btn };
  secFolds.push(s);
  body.classList.add("is-ready");
  btn.addEventListener("click", () => toggleSec(s));
  body.addEventListener("beforematch", () => setSec(s, true));
  setSec(s, !phone.matches);
  phone.addEventListener("change", () => { if (!phone.matches) setSec(s, true); });
}
// Who may inject by state (2026-12-17): each state folds to its name and the roles its lines name, at every width. The picker in
// the page head, the map, the table, a link to a line, Find in page and printing open it. From a course module all start open.
for (const el of document.querySelectorAll("[data-state-fold]")) {
  const h = el.querySelector(":scope > h2"), body = el.querySelector(":scope > .ts-body"), sum = el.querySelector(":scope > .ts-sum");
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "sec-tog";
  btn.setAttribute("aria-controls", body.id);
  btn.append(...h.childNodes);
  btn.insertAdjacentHTML("beforeend", '<span class="sec-chev" aria-hidden="true"></span>');
  h.append(btn);
  const s = { el, h, body, btn };
  secFolds.push(s);
  btn.addEventListener("click", () => toggleSec(s));
  sum.addEventListener("click", () => toggleSec(s));
  body.addEventListener("beforematch", () => setSec(s, true));
  setSec(s, !!fromModule);
  el.classList.add("is-fold-ready");
}
// State pages from 561px (state-answers, 2026-12-20): a subject shows its first two lines; the rest (li[data-dm], written by the
// build) wait under "Show all N lines". A link to one of them, Find in page, a tapped role and printing open them (openSec).
for (const btn of document.querySelectorAll(".lines-all")) {
  const sec = btn.closest(".subj"), lis = sec ? [...sec.querySelectorAll("li[data-dm]")] : [];
  if (!lis.length) continue;
  const wide = matchMedia("(min-width: 561px)"), word = btn.firstElementChild, label = word.textContent;
  const s = {
    el: { contains: (t) => lis.some((li) => li === t || li.contains(t)), classList: { toggle: (c, on) => sec.classList.toggle("is-dshut", on) } },
    body: { set hidden(v) { lis.forEach((li) => { li.hidden = v; }); word.textContent = v ? label : "Show fewer lines"; } },
    btn,
  };
  secFolds.push(s);
  lis.forEach((li) => li.addEventListener("beforematch", () => setSec(s, true)));
  btn.addEventListener("click", () => {
    const open = btn.getAttribute("aria-expanded") !== "true";
    setSec(s, open);
    if (open && !calm()) lis.forEach((li) => { li.classList.remove("dm-in"); void li.offsetWidth; li.classList.add("dm-in"); });
    if (!open && btn.getBoundingClientRect().top < 0) btn.scrollIntoView({ block: "center", behavior: "instant" });
  });
  const fit = () => { btn.hidden = !wide.matches; setSec(s, !wide.matches); };
  fit();
  wide.addEventListener("change", fit);
}
// Opens every closed fold around an element (a state, and the lines inside it on a phone).
const openSec = (t) => { const shut = t ? secFolds.filter((x) => x.el.contains(t) && x.btn.getAttribute("aria-expanded") !== "true") : []; shut.forEach((s) => setSec(s, true)); return shut.length > 0; };

// A link to something inside a closed fold opens the fold first (sources list, more lines, older months, sheet sections).
const unfoldTo = (id) => { openSec(id && document.getElementById(id)); let d = id && document.getElementById(id)?.closest("details"); while (d) { d.open = true; d = d.parentElement.closest("details"); } };
document.addEventListener("click", (e) => { const a = e.target.closest("a[href^='#']"); if (a && !a.closest(".cite")) unfoldTo(decodeURIComponent(a.getAttribute("href").slice(1))); }, true);
const showHash = () => { const id = decodeURIComponent(location.hash.slice(1)); if (!id) return; const t = document.getElementById(id); const shut = openSec(t); if (!shut && !t?.closest("details:not([open])")) return; unfoldTo(id); requestAnimationFrame(() => t.scrollIntoView({ block: "start", behavior: "instant" })); };
addEventListener("hashchange", showHash);
// The role strip (state pages): a tapped role opens every line the box cites for it and lights them for a moment.
document.addEventListener("click", (e) => {
  const a = e.target.closest(".rstrip a[data-hit], .toc-card a[data-hit]");
  if (!a) return;
  const ids = a.dataset.hit.split(" ");
  ids.forEach((id) => unfoldTo(id));
  document.querySelectorAll("li.is-hit").forEach((li) => li.classList.remove("is-hit"));
  ids.forEach((id) => { const li = document.getElementById(id); if (li) { void li.offsetWidth; li.classList.add("is-hit"); } });
  setTimeout(() => ids.forEach((id) => document.getElementById(id)?.classList.remove("is-hit")), 2600);
});
// Pay in a state, on wide screens: the bars are open; on a phone they stay folded under their row.
if (document.querySelector(".paybars") && matchMedia("(min-width: 900px)").matches) document.querySelectorAll(".pay-fold").forEach((d) => { if (d.querySelector(".paybars")) d.open = true; });
showHash();
addEventListener("beforeprint", () => { document.querySelectorAll(".more-lines, .src-fold, .fr-older, .pay-fold, .recalls details, .fl-saved details, .rl-qd, .rl-fold, .gb-state").forEach((d) => { d.open = true; }); secFolds.forEach((s) => setSec(s, true)); });

// Folds (details): opening grows the box from under its summary, then the content arrives; closing takes the content away
// first, then folds the box to its summary, then closes it. A fold opened by a link, Find in page or printing just opens.
document.addEventListener("click", (e) => {
  const sum = e.target.closest("details > summary");
  if (!sum || calm() || e.defaultPrevented) return;
  const d = sum.parentElement;
  if (sum !== d.querySelector(":scope > summary") || d.closest(".nav, .srch")) return;
  if (!d.open) { d.dataset.grow = "1"; return; }
  e.preventDefault();
  if (d.dataset.closing) return;
  d.dataset.closing = "1";
  motion().then((m) => m.shrink(d, { to: sum.getBoundingClientRect().height, skip: sum })).then(() => { d.open = false; delete d.dataset.closing; });
});
document.addEventListener("toggle", (e) => {
  const d = e.target;
  if (!(d instanceof HTMLDetailsElement) || !d.open || !d.dataset.grow) return;
  delete d.dataset.grow;
  const sum = d.querySelector(":scope > summary");
  motion().then((m) => m.grow(d, { from: sum ? sum.getBoundingClientRect().height : 0, skip: sum }));
}, true);

// A long lede on a phone: about four lines, then More shows the rest. Hidden from a wide screen by the stylesheet.
for (const b of document.querySelectorAll(".lede-more")) {
  const l = document.getElementById(b.getAttribute("aria-controls"));
  if (!l) continue;
  b.addEventListener("click", () => { const open = b.getAttribute("aria-expanded") !== "true"; b.setAttribute("aria-expanded", String(open)); l.classList.toggle("is-open", open); b.textContent = open ? "Less" : "More"; });
}

// Pressed chips (the training groups, the recall classes): one fill slides to the chip pressed (motion.js traveller), so the
// choice travels instead of popping. The chips keep their own pressed look; the fill only replaces it while the script runs.
const chipRows = [...new Set([...document.querySelectorAll("main [aria-pressed]")].map((b) => b.parentElement))].filter((r) => r.querySelectorAll("[aria-pressed]").length > 1);
if (chipRows.length && !calm()) motion().then((m) => {
  for (const row of chipRows) {
    const tv = m.traveller(row);
    const now = () => row.querySelector('[aria-pressed="true"]');
    tv.snap(now());
    new MutationObserver(() => tv.set(now())).observe(row, { subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
  }
});

// The square flood on a brand button starts from a square behind its arrow: where the arrow sits is measured the first time
// the button is pointed at or focused (a button may be wider than its label), so the square starts on the mark you see.
const floodAt = (e) => {
  const b = e.target.closest?.(".btn:not(.btn--line):not(.btn--glass):not(.btn--white), .fb-go, .hub-go a");
  const svg = b && b.querySelector(":scope > svg:last-child");
  if (!svg) return;
  const r = b.getBoundingClientRect(), q = svg.getBoundingClientRect();
  if (r.width) b.style.setProperty("--fl-r", Math.round(r.right - (q.left + q.width / 2)) + "px");
};
document.addEventListener("pointerover", floodAt, { passive: true });
document.addEventListener("focusin", floodAt);

// Keyboard focus: four square corner marks travel to whatever has keyboard focus (focus.js). Loaded on the first key
// press, so a pointer-only visit never fetches it; the plain outline is the focus ring until then, and without JavaScript.
addEventListener("keydown", () => import("/focus.js?v=175c5cf3"), { once: true, passive: true });

// Home hero (Brent, 2026-12-05): the clinic word turns over through a mask, a few kinds the site serves, twice, then
// rests on "clinic." again. The sentence a reader, a screen reader or a crawler gets is fixed ("Run a better clinic. By
// the book."); the turning words are aria-hidden copies. Off with reduced motion; pauses while the tab is hidden; the
// Pause button (WCAG 2.2.2: it moves for more than five seconds) stops it. window.CH_ROT_RATE speeds it up for tests.
{
  const rot = document.querySelector(".rot[data-words]");
  if (rot && !calm()) {
    const words = rot.dataset.words.split("|"), first = rot.querySelector(".rot-w");
    const rate = window.CH_ROT_RATE || 1, DWELL = 2400 / rate, CYCLES = 2;
    const nodes = [first, ...words.slice(1).map((w) => { const s = document.createElement("span"); s.className = "rot-w"; s.setAttribute("aria-hidden", "true"); s.textContent = w; s.insertAdjacentHTML("beforeend", '<span class="rot-dot">.</span>'); rot.append(s); return s; })];
    const btn = document.querySelector(".rot-pause");
    let i = 0, n = 0, timer = 0, paused = false, done = false;
    rot.classList.add("is-on");
    const show = (k) => { nodes.forEach((el, j) => { el.classList.toggle("is-now", j === k); el.classList.toggle("is-out", j === i && j !== k); }); i = k; rot.dataset.now = words[k]; };
    const stop = () => { done = true; clearTimeout(timer); if (btn) { btn.classList.remove("is-on"); btn.disabled = true; } };
    const tick = () => {
      if (paused || document.hidden || done) return;
      const k = (i + 1) % nodes.length; if (k === 0) n++;
      show(k);
      if (n >= CYCLES && k === 0) return stop();
      timer = setTimeout(tick, DWELL + 600 / rate);
    };
    show(0); rot.style.setProperty("--rot-rate", rate);
    const go = () => { clearTimeout(timer); if (!done && !paused && !document.hidden) timer = setTimeout(tick, DWELL); };
    document.addEventListener("visibilitychange", go);
    if (btn) { btn.classList.add("is-on"); btn.addEventListener("click", () => { paused = !paused; btn.setAttribute("aria-pressed", String(paused)); btn.querySelector("span").textContent = paused ? "Play words" : "Pause words"; go(); }); }
    go();
  }
}

// Sprint "modules" (2026-12-20): module and lesson figures (.mfig) build once, the first time they come into view (CSS
// does the stepping, under no-preference only). The built HTML is the final state; nothing is hidden before this runs.
// Sprint critic-2: a figure already on the screen at load is left at rest; the rest fade in (120 ms) just before they show.
once([...document.querySelectorAll(".mfig")].filter((f) => calm() || f.getBoundingClientRect().top >= innerHeight), "is-in", { rootMargin: "0px 0px 15% 0px", threshold: 0 });
