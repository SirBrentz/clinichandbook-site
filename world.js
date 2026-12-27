// /lab/clinic/: the clinic, built from pixels. A one-screen explorer: the clinic assembles itself once, then it is an
// object to look at, turn and point into, with the card beside it always showing real links. One instanced draw call
// for the model, one plane for the ground. The page is complete without it: the canvas is aria-hidden, the tabs are
// plain in-page links, and every room's links are real HTML. The inline script in the page picks the mode first:
//   live   the explorer with motion      still  reduced motion or save-data: the same explorer, nothing animates
//   off    no WebGL or no modules: the panels as a normal page
const root = document.documentElement;
const box = document.querySelector(".w-x");
const stage = box && box.querySelector(".w-stage");
const canvas = stage && stage.querySelector("canvas");
const W = (window.__world = { mode: root.dataset.world || "off", view: "clinic", frames: 0, renders: 0, instances: 0, drawCalls: 0, idle: true, ready: false, longTasks: [], setup: {} });
const drive = { want: null, run: null };

try {
  new PerformanceObserver((l) => { for (const e of l.getEntries()) (W.ready ? (W.longTasksLater = W.longTasksLater || []) : W.longTasks).push(Math.round(e.duration)); }).observe({ type: "longtask", buffered: true });
} catch (e) {}

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const ease = (x) => 1 - Math.pow(1 - clamp(x), 3);
// The site's --ease-out, cubic-bezier(0.22, 1, 0.36, 1): no bounce, no overshoot.
const easeOut = (x) => {
  x = clamp(x);
  if (x === 0 || x === 1) return x;
  let lo = 0, hi = 1, t = x;
  for (let i = 0; i < 18; i++) { t = (lo + hi) / 2; const bx = 3 * 0.22 * t * (1 - t) ** 2 + 3 * 0.36 * t * t * (1 - t) + t ** 3; if (bx < x) lo = t; else hi = t; }
  return 3 * t * (1 - t) ** 2 + 3 * t * t * (1 - t) + t ** 3;
};
const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
const yieldNow = () => new Promise((r) => setTimeout(r, 0));
// Anything goes wrong: back to the plain page, with the tabs plain in-page links again.
const fail = (why) => {
  W.error = String(why && why.message ? why.message : why);
  root.dataset.world = W.mode = "off";
  // A page that keeps its poster (data-keep-poster) keeps the stage: the still stays where the model was.
  stage && !box.hasAttribute("data-keep-poster") && (stage.hidden = true);
  if (box) for (const d of box.querySelectorAll(".w-more")) d.open = true;
  if (box) for (const el of box.querySelectorAll("[role=tab], [role=tablist], [role=tabpanel], [role=presentation]")) { el.removeAttribute("role"); el.removeAttribute("aria-selected"); el.removeAttribute("tabindex"); }
};

// Poster first: a still of the built clinic is in the page and shows at once. The scene (three.js, the model and the
// map data) is fetched and built only on the first sign of a person (a pointer, a key, a touch, a wheel) or once the
// page has been idle for a while after load, so it never competes with the page's own loading. When it is ready the
// live canvas fades in over the identical still, already built. ?build skips the poster and plays the assembly.
if (box && stage && (W.mode === "live" || W.mode === "still")) {
  // The cards and tabs work before the scene is ready, so links are usable at once.
  const ui = setupUI();
  const poster = stage.querySelector(".w-poster");
  W.poster = !!poster && !/[?&]build\b/.test(location.search);
  if (poster && !W.poster) poster.remove();
  let started = false;
  const EV = ["pointerdown", "pointermove", "keydown", "touchstart", "wheel"];
  const go = () => { if (started) return; started = true; for (const e of EV) removeEventListener(e, go, true); W.startedAt = Math.round(performance.now()); main(ui).catch(fail); };
  // Another page can drive the scene: document.dispatchEvent(new CustomEvent("world:go", { detail: { view, state } })).
  // view is one of the explorer's views; state, a state's name, lifts that state on the map. Before the scene is ready
  // the last request waits, and asking starts the scene.
  document.addEventListener("world:go", (e) => { drive.want = e.detail || {}; if (drive.run) drive.run(drive.want); else go(); });
  const afterLoad = (f) => (document.readyState === "complete" ? f() : addEventListener("load", f, { once: true }));
  if (!W.poster) afterLoad(() => requestAnimationFrame(() => setTimeout(go, 0)));
  else {
    for (const e of EV) addEventListener(e, go, { capture: true, passive: true });
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1));
    afterLoad(() => setTimeout(() => idle(go, { timeout: 2000 }), /[?&]now\b/.test(location.search) ? 0 : 3500));
  }
}

async function main(ui) {
  const T0 = performance.now();
  const mark = (k) => { W.setup[k] = Math.round(performance.now() - T0); };
  const still = W.mode === "still";
  const [THREE, M, dots, pages] = await Promise.all([
    import("/three.module.min.js?v=2992ecd7"),
    import("/world-clinic.js?v=09421279"),
    fetch("/us-dots.json?v=02543ed1").then((r) => r.json()),
    fetch("/states.json").then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
  ]);
  mark("loaded");
  await frame();

  const phone = matchMedia("(max-width: 699px)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  let bench = performance.now(), acc = 0;
  for (let i = 0; i < 200000; i++) acc += Math.sin(i * 0.001) * Math.sqrt(i);
  bench = performance.now() - bench;
  const low = (navigator.hardwareConcurrency || 8) <= 4 || bench > 14 || /[?&]low\b/.test(location.search);
  W.tier = low ? "low" : phone ? "phone" : "desktop";
  W.bench = Math.round(bench * 10) / 10;
  root.classList.toggle("w-low", low);

  const P = M.PAL;
  const col = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
  const model = M.clinic();
  mark("model");
  await yieldNow();
  const CENTER = [12.5, 0, 10.5];

  // ---------- build order ----------
  // The brand plus unfolds into the slab; the floors spread room by room; the walls are drawn as one ribbon around the
  // plan and then rise; trims settle; the furniture arrives room by room; the people step in last; one soft sweep of
  // light crosses the model. Times are fractions of the build.
  const plates = model.plates, vox = model.vox;
  const walls = plates.filter((p) => p.mode === 2), trims = plates.filter((p) => p.mode === 3);
  const TAU = Math.PI * 2;
  const ang = (x, z) => (Math.atan2(z - CENTER[2], x - CENTER[0]) + TAU + 2.44) % TAU;
  const outer = (p) => Math.abs(p.c[2]) < 0.3 || Math.abs(p.c[0]) < 0.3 || Math.abs(p.c[0] - 25) < 0.3 || Math.abs(p.c[2] - 21) < 0.3;
  // The pen starts at the back corner and goes round the outside, then draws the partitions; each wall grows from the
  // end the pen reaches first.
  const pen = walls.map((p) => ({ p, k: (outer(p) ? 0 : 10) + ang(p.c[0], p.c[2]) })).sort((a, b) => a.k - b.k).map((o) => o.p);
  // One pen at one speed: each wall's start and length are its share of the whole path (pieces over the windows
  // just rise with the rest).
  const lenOf = (p) => (p.c[1] - p.s[1] / 2 > 0.3 ? 0 : Math.max(p.s[0], p.s[2]));
  const total = pen.reduce((a, p) => a + lenOf(p), 0);
  let run = 0;
  pen.forEach((p) => {
    const alongX = p.s[0] >= p.s[2], a = Math.atan2(p.c[2] - CENTER[2], p.c[0] - CENTER[0]);
    const tan = alongX ? -Math.sin(a) : Math.cos(a);
    p.grow = lenOf(p) ? (alongX ? 1 : 2) * (tan >= 0 ? 1 : -1) : 0;
    p.delay = 0.15 + 0.22 * (run / total); p.dur = Math.max(0.004, (0.22 * lenOf(p)) / total);
    run += lenOf(p);
  });
  const ROOM_ORDER = [4, 3, 1, 2];
  for (const p of plates) {
    if (p.mode === 0) { p.delay = 0; p.dur = 0.3; }
    else if (p.mode === 1) { p.delay = 0.14 + 0.035 * Math.max(0, ROOM_ORDER.indexOf(p.room)); p.dur = 0.16; }
    else if (p.mode === 3) { const i = trims.indexOf(p) / trims.length; p.delay = 0.42 + 0.08 * i; p.dur = 0.1; }
  }
  const furn = model.objs.filter((o) => o.phase === 3), ppl = model.objs.filter((o) => o.phase === 4);
  const objDelay = new Map();
  for (const [ri, r] of ROOM_ORDER.entries()) {
    const os = furn.filter((o) => o.room === r);
    os.forEach((o, i) => objDelay.set(o.i, [0.46 + 0.08 * ri + 0.07 * (i / Math.max(1, os.length)), 0.12]));
  }
  ppl.forEach((o, i) => objDelay.set(o.i, [0.82 + 0.07 * (i / ppl.length), 0.1]));

  // ---------- the map: the site's own dots, resampled to a square grid of cubes ----------
  const S = dots.states.length;
  const pitch = low ? 24 : phone ? 22 : 15;
  const sc = 42 / 1950;
  const cs = pitch * sc;
  const bucket = new Map();
  for (let i = 0; i < dots.p.length / 3; i++) {
    const k = Math.floor(dots.p[i * 3] / 25) + "," + Math.floor(dots.p[i * 3 + 1] / 25);
    if (!bucket.has(k)) bucket.set(k, []);
    bucket.get(k).push(i);
  }
  const near = (x, y, rad) => {
    let best = -1, bd = rad * rad;
    const bx = Math.floor(x / 25), by = Math.floor(y / 25);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const d of bucket.get(bx + i + "," + (by + j)) || []) {
      const dx = dots.p[d * 3] - x, dy = dots.p[d * 3 + 1] - y, q = dx * dx + dy * dy;
      if (q < bd) { bd = q; best = d; }
    }
    return best;
  };
  // "Rules on record" comes straight from the site's states.json, the same flag the state pages use.
  const rec = dots.states.map((n) => (pages[n] && pages[n].r ? 1 : 0));
  const mapCells = [], mapGrid = new Map();
  const INSET = new Map([[dots.states.indexOf("Alaska"), phone || low ? 1.7 : 1.4], [dots.states.indexOf("Hawaii"), phone || low ? 2.2 : 1.7]].filter(([s]) => s >= 0));
  const rad = Math.max(13, pitch * 0.62);
  for (let gx = Math.floor(-1000 / pitch) - 1; gx <= Math.ceil(950 / pitch) + 1; gx++) for (let gy = Math.floor(-610 / pitch) - 1; gy <= Math.ceil(590 / pitch) + 1; gy++) {
    const d = near(gx * pitch, gy * pitch, rad);
    if (d < 0) continue;
    const s = dots.p[d * 3 + 2];
    if (INSET.has(s)) continue;
    mapGrid.set(gx + "," + gy, s);
    mapCells.push({ gx, gy, s });
  }
  // Alaska and Hawaii are drawn larger than the dots place them (the map's insets were never to scale), so their
  // shapes still read when a cube is a few pixels wide.
  for (const [s, k] of INSET) {
    let cx = 0, cy = 0, n = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < dots.p.length / 3; i++) if (dots.p[i * 3 + 2] === s) { const x = dots.p[i * 3], y = dots.p[i * 3 + 1]; cx += x; cy += y; n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (!n) continue;
    // Grow right and down from the top-left corner: into the empty space under the lower 48, so the map gets no wider.
    const ax = x0, ay = y1;
    for (let gx = Math.floor((ax + (x0 - ax) * k - pitch * 2) / pitch); gx <= Math.ceil((ax + (x1 - ax) * k + pitch * 2) / pitch); gx++)
      for (let gy = Math.floor((ay + (y0 - ay) * k - pitch * 2) / pitch); gy <= Math.ceil((ay + (y1 - ay) * k + pitch * 2) / pitch); gy++) {
        if (mapGrid.has(gx + "," + gy)) continue;
        const d = near(ax + (gx * pitch - ax) / k, ay + (gy * pitch - ay) / k, Math.max(rad / k, 15));
        if (d < 0 || dots.p[d * 3 + 2] !== s) continue;
        mapGrid.set(gx + "," + gy, s);
        mapCells.push({ gx, gy, s });
      }
  }
  // Neighbouring states of the same kind get different tones, so borders read without lines.
  const adj = Array.from({ length: S }, () => new Set());
  for (const c of mapCells) for (const [dx, dy] of [[1, 0], [0, 1]]) { const o = mapGrid.get(c.gx + dx + "," + (c.gy + dy)); if (o !== undefined && o !== c.s) { adj[c.s].add(o); adj[o].add(c.s); } }
  const tone = new Array(S).fill(-1);
  for (const s of [...Array(S).keys()].sort((a, b) => adj[b].size - adj[a].size)) {
    const used = new Set([...adj[s]].filter((o) => rec[o] === rec[s]).map((o) => tone[o]));
    let t = 0; while (used.has(t)) t++;
    tone[s] = t % 3;
  }
  mark("map");
  await yieldNow();
  // The map lies under the clinic: the cell nearest the middle of the country is the ground the clinic stands on, its
  // top at the foot of the slab. Pulling back to the map is then one continuous shot: the clinic stays where it is and
  // the country spreads out around it.
  const stepH = (s) => (rec[s] ? 2.5 : 1);
  const HOME0 = mapCells.reduce((b, c) => (c.gx * c.gx + c.gy * c.gy < b.gx * b.gx + b.gy * b.gy ? c : b), mapCells[0]);
  const C0 = [CENTER[0], -0.7, CENTER[2]];
  const mapX = (gx) => CENTER[0] + (gx - HOME0.gx) * cs;
  const mapZ = (gy) => CENTER[2] - (gy - HOME0.gy) * cs;
  const MAP_Y = C0[1] - cs * stepH(HOME0.s), MAP_AZ = 14, MAP_EL = 50;
  const stateCells = Array.from({ length: S }, () => []);
  for (const c of mapCells) stateCells[c.s].push(c);
  const stateHome = stateCells.map((cells) => {
    if (!cells.length) return null;
    const mx = cells.reduce((a, c) => a + c.gx, 0) / cells.length, my = cells.reduce((a, c) => a + c.gy, 0) / cells.length;
    let best = cells[0], bd = Infinity;
    for (const c of cells) { const q = (c.gx - mx) ** 2 + (c.gy - my) ** 2; if (q < bd) { bd = q; best = c; } }
    return best;
  });
  const homeAt = (cell, lift = 0) => [mapX(cell.gx), MAP_Y + cs * (stepH(cell.s) + lift) - cs * 0.05, mapZ(cell.gy)];

  // The little clinic that stands on the map: 5 by 5 cubes, two high, a blue roof with the white plus of the mark.
  // Every piece of the clinic is given one of its 50 places, near where it sits in the big model.
  const parts = [...plates.map((p) => ({ x: p.c[0], y: p.c[1], z: p.c[2] })), ...vox];
  const slotOf = new Float32Array(parts.length);
  {
    const k = (c) => { const i = clamp(Math.floor(((c.x + 1.5) / 29) * 5), 0, 4), kk = clamp(Math.floor(((c.z + 1.5) / 25) * 5), 0, 4); return (kk * 5 + i) * 2 + (c.y >= 1.2 ? 1 : 0) + c.y * 1e-3; };
    const order = [...parts.keys()].sort((a, b) => k(parts[a]) - k(parts[b]));
    order.forEach((n, r) => { slotOf[n] = Math.floor((r * 52) / order.length); });
  }

  // ---------- instance data ----------
  const N = plates.length + 1 + vox.length + mapCells.length;
  const A = { aP: new Float32Array(N * 3), aS: new Float32Array(N * 3), aTop: new Float32Array(N * 3), aSide: new Float32Array(N * 3), aAlt: new Float32Array(N * 3), aM: new Float32Array(N * 4), aN: new Float32Array(N * 4), aX: new Float32Array(N * 4), aO: new Float32Array(N * 4) };
  let n = 0;
  const set = (p, s, top, side, alt, m, nn, x, o = [0, 0, 0, 0]) => { A.aO.set(o, n * 4); A.aP.set(p, n * 3); A.aS.set(s, n * 3); A.aTop.set(top, n * 3); A.aSide.set(side, n * 3); A.aAlt.set(alt, n * 3); A.aM.set(m, n * 4); A.aN.set(nn, n * 4); A.aX.set(x, n * 4); n++; };
  plates.forEach((p, i) => {
    const m = [p.room, p.delay, 0, p.dur], x = [p.mode, p.tiles ? 1 : 0, slotOf[i], p.mark ? 1 : 0];
    if (p.mode === 0) {
      // The slab is two crossed bars: they start as the plus of the mark and unfold into the plan.
      set(p.c, p.s, col(p.top), col(p.side), col(p.top), m, [2, 0, 0, 3], x);
      set([p.c[0], p.c[1] - 0.006, p.c[2]], [p.s[0] - 0.03, p.s[1] - 0.012, p.s[2] - 0.03], col(p.top), col(p.side), col(p.top), m, [2, 0, 0, 4], x);
    } else set(p.c, p.s, col(p.top), col(p.side), col(p.top), m, [p.mode === 1 ? 1 : 2, 0, p.mask || 0, p.grow || 0], x);
  });
  const V = 1 / 3;
  const figOf = new Map(model.figs.map((f) => [f.obj, f]));
  vox.forEach((v, i) => {
    const [d, dur] = objDelay.get(v.obj) || [0.5, 0.15];
    const f = v.phase === 4 ? figOf.get(v.obj) : null;
    const vs = v.half ? V / 2 : V;
    set([v.x, v.y, v.z], [vs, vs, vs], col(v.top), col(v.side), col(v.lit || v.top), [v.room, d, 1, dur], [v.phase, v.fig, v.ao, v.act], [v.layer, v.ord, slotOf[plates.length + i], 0], [v.obj + 1, v.nb, f && f.step ? f.step : 0, 0]);
  });
  await yieldNow();
  // States: plateaus. A hairline gap opens wherever a state meets another, so every state reads on its own; states
  // with rules on record stand taller, in brand blue with a lighter top.
  const TOP = [[[0.9, 0.918, 0.962], [0.862, 0.885, 0.945], [0.93, 0.942, 0.975]], [[0.3, 0.48, 0.975], [0.36, 0.53, 0.98], [0.25, 0.43, 0.955]]];
  const SIDE = [[[0.8, 0.83, 0.91], [0.77, 0.8, 0.89], [0.83, 0.855, 0.93]], [[0.125, 0.3, 0.88], [0.15, 0.33, 0.9], [0.1, 0.25, 0.83]]];
  const mx = Math.max(...mapCells.map((c) => Math.hypot(mapX(c.gx) - CENTER[0], mapZ(c.gy) - CENTER[2])));
  const hash = (x, y) => { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
  const GAP = 0.07;
  for (const c of mapCells) {
    const x = mapX(c.gx), z = mapZ(c.gy), r = rec[c.s], tt = TOP[r][tone[c.s]], ts = SIDE[r][tone[c.s]];
    const d = Math.hypot(x - CENTER[0], z - CENTER[2]) / mx;
    const other = (gx, gy) => { const o = mapGrid.get(gx + "," + gy); return o !== undefined && o !== c.s; };
    const same = (gx, gy) => mapGrid.get(gx + "," + gy) === c.s;
    // world +x is gx + 1, world -z is gy + 1
    const ins = [other(c.gx - 1, c.gy) ? GAP : 0, other(c.gx + 1, c.gy) ? GAP : 0, other(c.gx, c.gy + 1) ? GAP : 0, other(c.gx, c.gy - 1) ? GAP : 0];
    const nb = (same(c.gx + 1, c.gy) ? 1 : 0) | (same(c.gx - 1, c.gy) ? 2 : 0) | 8 | (same(c.gx, c.gy - 1) ? 16 : 0) | (same(c.gx, c.gy + 1) ? 32 : 0);
    set([x, MAP_Y, z], [cs, cs, cs], tt, ts, tt, [0, 0.02 + 0.5 * d + 0.025 * hash(c.gx, c.gy), 2, 0], [c.s, 0, stepH(c.s), 0], ins, [0, nb, 0, 0]);
  }
  const geo = new THREE.InstancedBufferGeometry();
  {
    const b = new THREE.BoxGeometry(1, 1, 1);
    geo.index = b.index;
    geo.setAttribute("position", b.getAttribute("position"));
    geo.setAttribute("normal", b.getAttribute("normal"));
  }
  for (const [k, v] of Object.entries(A)) geo.setAttribute(k, new THREE.InstancedBufferAttribute(v, v.length / N));
  geo.instanceCount = N;
  W.instances = N;
  W.counts = { plates: plates.length + 1, voxels: vox.length, map: mapCells.length };
  // Contact shading, baked once from the model: where furniture, people and walls stand, the floor around them is a
  // little darker (soft, like light that cannot get under a chair). One small texture, read by the floors.
  const AOR = [-1.5, -1.5, 26.5, 22.5], AW = 84, AH = 72;
  const occ = new Float32Array(AW * AH);
  const tx = (x) => Math.floor(((x - AOR[0]) / (AOR[2] - AOR[0])) * AW), tz = (z) => Math.floor(((z - AOR[1]) / (AOR[3] - AOR[1])) * AH);
  for (const v of vox) { const i = tx(v.x), k = tz(v.z); if (i >= 0 && i < AW && k >= 0 && k < AH) occ[k * AW + i] = Math.max(occ[k * AW + i], v.y < 0.7 ? 1 : v.y < 2.4 ? 0.75 : 0.4); }
  for (const p of walls) for (let x = p.c[0] - p.s[0] / 2; x <= p.c[0] + p.s[0] / 2; x += 0.3) for (let z = p.c[2] - p.s[2] / 2; z <= p.c[2] + p.s[2] / 2; z += 0.3) { const i = tx(x), k = tz(z); if (i >= 0 && i < AW && k >= 0 && k < AH) occ[k * AW + i] = 1; }
  const blur = (a) => { const b = new Float32Array(a.length); for (let k = 0; k < AH; k++) for (let i = 0; i < AW; i++) { let s = 0, w = 0; for (let d = -2; d <= 2; d++) { const ii = i + d; if (ii >= 0 && ii < AW) { s += a[k * AW + ii] * (3 - Math.abs(d)); w += 3 - Math.abs(d); } } b[k * AW + i] = s / w; } const c = new Float32Array(a.length); for (let k = 0; k < AH; k++) for (let i = 0; i < AW; i++) { let s = 0, w = 0; for (let d = -2; d <= 2; d++) { const kk = k + d; if (kk >= 0 && kk < AH) { s += b[kk * AW + i] * (3 - Math.abs(d)); w += 3 - Math.abs(d); } } c[k * AW + i] = s / w; } return c; };
  const occB = blur(blur(occ));
  const aoPix = new Uint8Array(AW * AH * 4);
  for (let i = 0; i < AW * AH; i++) { const v = Math.round(clamp(occB[i] * 1.5) * 255); aoPix[i * 4] = v; aoPix[i * 4 + 3] = 255; }
  mark("built");
  await yieldNow();

  // ---------- material ----------
  const v4 = (a, b, c, d) => new THREE.Vector4(a, b, c, d);
  const aoTex = new THREE.DataTexture(aoPix, AW, AH, THREE.RGBAFormat, THREE.UnsignedByteType);
  aoTex.magFilter = THREE.LinearFilter; aoTex.minFilter = THREE.LinearFilter; aoTex.needsUpdate = true;
  // The key light: from the north-west, high. It sets the three face tones and the light through the windows.
  const SUN = new THREE.Vector3(-0.52, 0.72, -0.46).normalize();
  const U = {
    uBuild: { value: still ? 1 : 0 }, uLight: { value: still ? 1 : 0 }, uFocusA: { value: 0 }, uFocusB: { value: 0 }, uFocusK: { value: 0 }, uFade: { value: 0 },
    uLiftA: { value: v4(-1, 0, -1, 0) }, uLiftO: { value: v4(-1, 0, -1, 0) }, uLiftS: { value: v4(-1, 0, -1, 0) }, uLife: { value: v4(0, 0, 0, 0) }, uPress: { value: new THREE.Vector2(-1, 0) },
    uShrink: { value: 0 }, uMap: { value: 0 }, uCS: { value: cs }, uMapY: { value: MAP_Y }, uMU: { value: cs * 0.6 },
    uC0: { value: new THREE.Vector3(...C0) }, uH0: { value: stepH(HOME0.s) }, uHome: { value: new THREE.Vector3(...homeAt(HOME0)) },
    uPale: { value: new THREE.Vector3(0.94, 0.955, 0.985) }, uDeep: { value: new THREE.Vector3(...col(P.deep)) }, uBrand: { value: new THREE.Vector3(...col(P.brand)) },
    uTurn: { value: new THREE.Vector2(...M.ACTS.turn) }, uRecline: { value: new THREE.Vector2(...M.ACTS.recline) }, uDoor: { value: new THREE.Vector2(...M.ACTS.door) }, uDoor2: { value: new THREE.Vector2(...M.ACTS.ajar) },
    uWake: { value: -1 }, uCutA: { value: v4(0, 0, 0, 0) }, uCutB: { value: v4(0, 0, 0, 0) }, uCutW: { value: new THREE.Vector2(0, 0) }, uPlus: { value: 1.8 }, uPlusA: { value: 0.73 }, uFront: { value: v4(0, 0, 0, 0) }, uFrontK: { value: 0 }, uAOT: { value: aoTex }, uAOR: { value: v4(...AOR) }, uSun: { value: SUN }, uSweep: { value: new THREE.Vector2(-99, 0) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    extensions: { derivatives: true },
    vertexShader: /* glsl */ `
      attribute vec3 aP, aS, aTop, aSide, aAlt; attribute vec4 aM, aN, aX, aO;
      uniform float uBuild, uFocusA, uFocusB, uFocusK, uFade, uShrink, uMap, uCS, uMapY, uMU, uH0, uWake;
      uniform vec4 uLiftA, uLiftO, uLiftS, uLife, uFront; uniform vec2 uPress; uniform float uFrontK, uPlus, uPlusA; uniform vec3 uC0, uHome, uPale, uDeep, uBrand; uniform vec2 uTurn, uRecline, uDoor, uDoor2;
      varying vec3 vTop, vSide, vN, vL, vW; varying float vAO, vK, vFade, vTiles, vY, vNb, vHov, vAway, vMode;
      float ease(float x){ x = clamp(x, 0.0, 1.0); return 1.0 - (1.0 - x)*(1.0 - x)*(1.0 - x); }
      vec2 rot(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c*v.x - s*v.y, s*v.x + c*v.y); }
      // The room arriving is in focus at once; the room being left lets go as the move goes on (or stays, when the move
      // is back out to the whole clinic).
      float focusOf(float r){ if (r < 0.5) return 0.0; float f = 0.0; if (abs(r - uFocusA) < 0.5) f = uFocusB > 0.5 ? 1.0 - uFocusK : 1.0; if (abs(r - uFocusB) < 0.5) f = 1.0; return f; }
      float lift(vec4 l, float id){ return (abs(id - l.x) < 0.5 ? l.y : 0.0) + (abs(id - l.z) < 0.5 ? l.w : 0.0); }
      float has(float m, float b){ return mod(floor(m/exp2(b) + 0.01), 2.0); }
      float faceBit(vec3 n){ return n.x > 0.5 ? 0.0 : n.x < -0.5 ? 1.0 : n.y > 0.5 ? 2.0 : n.y < -0.5 ? 3.0 : n.z > 0.5 ? 4.0 : 5.0; }
      void main(){
        float kind = aM.z; vec3 p = aP; vec3 s = aS; vec3 top = aTop, side = aSide;
        vK = kind; vFade = 0.0; vAO = 0.0; vTiles = 0.0; vNb = aO.y; vHov = 0.0; vAway = 0.0; vMode = -1.0;
        float ry = 0.0, rz = 0.0, cull = 0.0;
        if (kind < 1.5) {
          float r = aM.x;
          float k = clamp((uBuild - aM.y)/aM.w, 0.0, 1.0);
          float rf = focusOf(r);
          float g = aN.w;
          float away;
          if (kind < 0.5) {
            float m = aX.x; vMode = m; vTiles = aX.y;
            if (m < 0.5) {
              // The slab: first the plus of the mark, its arms then reach out and fill into the plan.
              float ep = ease(k/0.28), ea = ease((k - 0.16)/0.42), ef = ease((k - 0.48)/0.52);
              // It starts square to the screen, as the plus of the logo reads, and turns into the plan as it grows.
              float w = 2.4, L = w*2.8;
              if (g < 3.5) s.xz = vec2(mix(L, aS.x, ea), mix(w*uPlus, aS.z, ef))*ep;
              else s.xz = vec2(mix(w, aS.x, ef), mix(L*uPlus, aS.z, ea))*ep;
              ry = -uPlusA*(1.0 - ease((k - 0.12)/0.4));
            } else if (m < 1.5) { s.xz *= ease(k); }
            else if (m < 2.5) {
              // Walls: one pen draws a low ribbon round the plan at a steady speed, then they all rise together.
              float el = k, eh = ease((uBuild - 0.37)/0.16);
              float ax = abs(g);
              if (ax < 0.5) { el = 1.0; k = eh; }
              if (ax > 0.5 && ax < 1.5) { s.x = aS.x*el; p.x -= sign(g)*(aS.x - s.x)*0.5; }
              else if (ax > 1.5) { s.z = aS.z*el; p.z -= sign(g)*(aS.z - s.z)*0.5; }
              s.y = ax < 0.5 ? aS.y*eh : mix(min(aS.y, 0.34), aS.y, eh);
              p.y = aP.y - aS.y*0.5 + s.y*0.5;
            } else { s *= ease(k); }
            if (k <= 0.0) s = vec3(0.0);
            for (int b = 0; b < 4; b++) if (mod(floor(aN.z/pow(2.0, float(b)) + 0.01), 2.0) > 0.5) rf = max(rf, focusOf(float(b + 1)));
            if (m > 2.5 && aX.w > 0.5) rf = 1.0;
            away = uFade*(1.0 - rf);
            // A room in focus: the walls that are not its own drop to low stubs, the rest of the clinic stays as a plan.
            if (m > 1.5 && aX.w < 0.5) {
              float b0 = p.y - s.y*0.5;
              if (b0 > 0.3) s *= 1.0 - smoothstep(0.0, 0.6, away);
              else { float h = mix(s.y, min(s.y, 0.4), smoothstep(0.0, 0.8, away)); s.y = h; p.y = b0 + h*0.5; }
              // Its own walls on the camera side come down to waist height, so the room is seen into, not over.
              vec2 lo = p.xz - s.xz*0.5, hi = p.xz + s.xz*0.5;
              bool front = (lo.y > uFront.w - 0.7 && lo.x < uFront.z && hi.x > uFront.x) || (lo.x > uFront.z - 0.7 && lo.y < uFront.w && hi.y > uFront.y);
              if (front && uFrontK > 0.0) {
                if (b0 > 0.3) s *= 1.0 - uFrontK;
                else { float h = mix(s.y, min(s.y, 1.1), uFrontK); s.y = h; p.y = b0 + h*0.5; }
              }
            }
            vFade = r < 0.5 ? away*0.5 : away;
          } else {
            if (aN.x > 3.5) {
              // People step in last: a short walk forward, no bounce.
              float e = ease(k);
              if (abs(aO.z) > 1.5) p.z -= sign(aO.z)*(1.0 - e)*0.8; else if (abs(aO.z) > 0.5) p.x -= sign(aO.z)*(1.0 - e)*0.8;
              s *= smoothstep(0.0, 0.3, k);
            } else {
              // Furniture arrives layer by layer and settles the last few centimetres.
              float a = ease((k - aX.x*0.5)/0.5);
              s *= a; p.y += (1.0 - a)*0.25;
            }
            // Waking up from the still: room by room, in the order the clinic was furnished, each thing rises one voxel
            // and settles back; the people last.
            if (uWake > 0.0 && uWake < 1.0) {
              float d = clamp((aM.y - 0.46)/0.43, 0.0, 1.0);
              float q = (uWake - 0.08 - d*0.5)/0.36;
              if (q > 0.0 && q < 1.0) p.y += (q < 0.32 ? ease(q/0.32) : 1.0 - smoothstep(0.32, 1.0, q))*(aN.x > 3.5 ? 0.55 : 0.45);
            }
            vAO = aN.z;
            float act = aN.w;
            if (act > 0.5 && act < 1.5) { float q = ease(uLife.x); ry = q*1.5708; p.xz = uTurn + rot(p.xz - uTurn, ry); }
            else if (act > 1.5 && act < 2.5) { float q = ease(uLife.y); rz = -0.24*q; p.xy = uRecline + rot(p.xy - uRecline, rz); }
            else if (act > 2.5 && act < 3.5) { float q = ease(uLife.z); ry = q*1.35; p.xz = uDoor + rot(p.xz - uDoor, ry); }
            else if (act > 3.5 && act < 4.5) { float q = clamp(uLife.w*19.0 - aX.y, 0.0, 1.0); top = mix(top, aAlt, q); side = mix(side, aAlt, q); }
            else if (act > 4.5) { ry = -0.62; p.xz = uDoor2 + rot(p.xz - uDoor2, ry); }
            // A room in focus: everything in the other rooms sinks through the floor, quickly, one object after another.
            away = uFade*(1.0 - rf);
            float sk = clamp((away - fract(aO.x*0.618)*0.3)/0.5, 0.0, 1.0); sk = sk*sk;
            p.y -= sk*9.0;
            if (sk > 0.999) s = vec3(0.0);
            // Faces shared with a neighbour of the same object are never seen: once settled, they are not drawn.
            if (k >= 1.0 && uShrink <= 0.0) cull = has(aO.y, faceBit(normal));
            // Pointing at an object: it steps up one voxel and is outlined in brand blue.
            float hv = lift(uLiftO, aO.x); p.y += hv/3.0; vHov = hv;
            vFade = away;
          }
          vAway = away;
          top = mix(top, mix(top, uPale, 0.9), vFade); side = mix(side, mix(side, uPale, 0.9), vFade);
          // Pointing at a room raises its floor and everything on it together, one step; pressing it dips it first.
          if (kind > 0.5 || aN.x < 1.5) p.y += lift(uLiftA, r)/3.0 - (abs(r - uPress.x) < 0.5 ? uPress.y*0.14 : 0.0);
          // Pulling back to the map: the clinic stays a building, standing where it is, and gets smaller exactly as fast as
          // the country around it grows into view (one zoom for both, about the foot of the slab). Only at the end, when
          // it is small, does it gather into the landmark: a pin with the plus of the mark.
          if (uShrink > 0.0) {
            float fEnd = uMU*5.2/28.0;
            float f = pow(fEnd, uShrink);
            p = uC0 + (p - uC0)*f; s *= f;
            float mg = smoothstep(0.8, 1.0, uShrink);
            // 50 places make a small building with the mark on its roof, held up off the map; two more make the stem it
            // stands on, like a pin, and its shadow falls clear of it onto the state.
            float sl = aX.z; float j = mod(sl, 2.0); float i = mod(floor(sl/2.0), 5.0); float kk = floor(sl/10.0);
            bool stem = sl > 49.5;
            vec3 home = stem ? uHome + vec3(0.0, ((sl - 50.0)*1.5 + 0.75)*uMU, 0.0) : uHome + vec3((i - 2.0)*uMU, (j + 3.5)*uMU, (kk - 2.0)*uMU);
            bool plus = j > 0.5 && ((i > 0.5 && i < 3.5 && abs(kk - 2.0) < 0.5) || (kk > 0.5 && kk < 3.5 && abs(i - 2.0) < 0.5));
            vec3 ht = stem ? uDeep : j > 0.5 ? (plus ? vec3(1.0) : uBrand) : uBrand;
            vec3 hs = stem ? uDeep : j > 0.5 ? uBrand : uDeep;
            p = mix(p, home, mg); s = mix(s, stem ? vec3(uMU*0.9, uMU*1.5, uMU*0.9) : vec3(uMU), mg); ry *= 1.0 - mg; rz *= 1.0 - mg;
            top = mix(top, ht, mg); side = mix(side, hs, mg); vAO *= 1.0 - mg; vFade *= 1.0 - mg; vTiles *= 1.0 - mg; vAway *= 1.0 - mg; vHov *= 1.0 - mg;
            if (mg > 0.0) { vK = 1.0; vNb = 63.0; vMode = -1.0; }
          }
        } else {
          // The ground resolves into the states: from the clinic outward, cells come up out of the white as plain ground at
          // the clinic's own level, then each settles to its state's height and colour and the borders open.
          float sM = pow(uMU*5.2/28.0, uShrink - 1.0);
          float a = clamp((uMap - aM.y*0.8)/0.08, 0.0, 1.0);
          float e = ease((uMap - 0.3 - aM.y*0.75)/0.3);
          float up = lift(uLiftS, aN.x)*1.5;
          float h = mix(uH0, aN.z + up, e);
          vec2 c0 = vec2(aP.x + uCS*(aX.x - aX.y)*0.5*e, aP.z + uCS*(aX.z - aX.w)*0.5*e);
          // While it is still plain ground a cell is a thin tile; it gains its depth as it settles.
          float bot = mix(max(0.0, h - 0.3), 0.0, e);
          p = vec3(c0.x, uMapY + uCS*(h + bot)*0.5, c0.y);
          s = vec3(uCS*(1.0 - (aX.x + aX.y)*e), uCS*(h - bot), uCS*(1.0 - (aX.z + aX.w)*e));
          p = uC0 + (p - uC0)*sM; s *= sM;
          if (a <= 0.0) s = vec3(0.0);
          float u = min(up, 1.0);
          top = mix(vec3(1.0), mix(uPale, top, e), a); side = mix(vec3(1.0), mix(uPale*0.94, side, e), a);
          top = mix(top, mix(uBrand, vec3(1.0), 0.25), 0.55*u); side = mix(side, uDeep, 0.5*u);
          if (e >= 1.0) cull = has(aO.y, faceBit(normal));
        }
        vTop = top; vSide = side; vN = normal; vL = position;
        vec3 lv = position*s;
        if (ry != 0.0) lv.xz = rot(lv.xz, ry);
        if (rz != 0.0) lv.xy = rot(lv.xy, rz);
        vec4 w = vec4(p + lv, 1.0);
        if (ry != 0.0) vN.xz = rot(vN.xz, ry);
        vW = w.xyz; vY = w.y;
        gl_Position = cull > 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uLight; uniform sampler2D uAOT; uniform vec4 uAOR, uCutA, uCutB; uniform vec3 uBrand, uSun, uPale; uniform vec2 uSweep, uCutW;
      varying vec3 vTop, vSide, vN, vL, vW; varying float vAO, vK, vFade, vTiles, vY, vNb, vHov, vAway, vMode;
      float has(float m, float b){ return mod(floor(m/exp2(b) + 0.01), 2.0); }
      float edgeLine(float u, float fw, float bp, float bn){
        float b = u > 0.0 ? has(vNb, bp) : has(vNb, bn);
        return (1.0 - b)*(1.0 - clamp((0.5 - abs(u))/max(fw, 1e-4) - 0.5, 0.0, 1.0));
      }
      float band(float a, float b, float x){ return smoothstep(a - 0.05, a + 0.05, x)*(1.0 - smoothstep(b - 0.05, b + 0.05, x)); }
      // Light through the two windows, as a pale parallelogram on the floor (the mullion leaves its line).
      float win(vec2 q){
        vec3 d = uSun; float a = 0.0;
        float t = (0.25 - q.y)/d.z; float y = t*d.y; float x = q.x + t*d.x;
        a += step(0.0, t)*band(2.12, 4.88, y)*band(2.62, 7.38, x)*(1.0 - band(4.94, 5.06, x));
        t = (0.25 - q.x)/d.x; y = t*d.y; float z = q.y + t*d.z;
        a += step(0.0, t)*band(2.12, 4.88, y)*band(13.62, 18.38, z)*(1.0 - band(15.94, 16.06, z));
        return a;
      }
      void main(){
        float L = vK > 1.5 ? 1.0 : uLight;
        bool up = vN.y > 0.5;
        vec3 c = up ? vTop : vSide;
        // Three face tones from the key light: warm white on top, a cool step on each side.
        vec3 tone = up ? vec3(1.0, 0.996, 0.986) : vN.y < -0.5 ? vec3(0.7, 0.74, 0.86) : vN.x > 0.5 ? vec3(0.92, 0.935, 0.965) : vN.z > 0.5 ? vec3(0.79, 0.835, 0.93) : vec3(0.73, 0.78, 0.895);
        tone = mix(mix(vec3(0.95, 0.955, 0.975), tone, 0.5), tone, L);
        c *= tone;
        if (up) c *= 1.0 - vAO;
        if (!up && vK < 1.5) c *= (vMode > 1.5 && vMode < 2.5) ? mix(0.9, 1.0, smoothstep(0.0, 4.5, vY)) : mix(0.84, 1.0, smoothstep(0.0, 0.8, vY));
        if (up && vMode > 0.5 && vMode < 1.5) {
          float o = texture2D(uAOT, (vW.xz - uAOR.xy)/(uAOR.zw - uAOR.xy)).r;
          c *= (1.0 - 0.32*o*L*(1.0 - smoothstep(0.0, 0.5, vAway)))*0.975;
        }
        if (up && vY < 0.1 && (vMode > 0.5 && vMode < 1.5 || vMode > 2.5)) c = mix(c, vec3(1.0, 0.988, 0.95), 0.8*win(vW.xz)*L*(1.0 - vAway));
        // Lines. Voxels and states: a hairline only where the object ends, darker than the face, brand blue when
        // pointed at. Plates: a hairline at their outline. Floors: a faint tile grid.
        float line, k;
        if (vK > 0.5) {
          vec3 fq = fwidth(vL);
          if (abs(vN.y) > 0.5) line = max(edgeLine(vL.x, fq.x, 0.0, 1.0), edgeLine(vL.z, fq.z, 4.0, 5.0));
          else if (abs(vN.x) > 0.5) line = max(edgeLine(vL.y, fq.y, 2.0, 3.0), edgeLine(vL.z, fq.z, 4.0, 5.0));
          else line = max(edgeLine(vL.x, fq.x, 0.0, 1.0), edgeLine(vL.y, fq.y, 2.0, 3.0));
          float px = abs(vN.y) > 0.5 ? max(fq.x, fq.z) : abs(vN.x) > 0.5 ? max(fq.y, fq.z) : max(fq.x, fq.y);
          k = vK > 1.5 ? 0.16 : 0.3*smoothstep(0.6, 0.22, px)*(1.0 - vFade*0.8);
        } else {
          vec2 uv = abs(vN.y) > 0.5 ? vL.xz : abs(vN.x) > 0.5 ? vL.zy : vL.xy;
          vec2 fw = max(fwidth(uv), vec2(1e-4));
          vec2 d = 0.5 - abs(uv);
          line = 1.0 - clamp(min(d.x/fw.x, d.y/fw.y) - 0.5, 0.0, 1.0);
          k = 0.09*(1.0 - vFade*0.7);
        }
        c *= 1.0 - line*k;
        c = mix(c, uBrand, line*vHov);
        if (vTiles > 0.5 && up) {
          vec2 g = vW.xz + 0.5; vec2 gd = abs(fract(g + 0.5) - 0.5)/max(fwidth(g), vec2(1e-4));
          c *= 1.0 - 0.045*(1.0 - clamp(min(gd.x, gd.y) - 0.3, 0.0, 1.0))*(1.0 - vFade);
        }
        // A room in focus is cut out of the plan: its own walls, the slab and the trims are drawn full only inside its
        // bounds and go pale past them, so nothing dark runs off the edge of the frame.
        if (vK < 0.5 && uCutW.x + uCutW.y > 0.0) {
          vec2 oa = max(uCutA.xy - vW.xz, vW.xz - uCutA.zw), ob = max(uCutB.xy - vW.xz, vW.xz - uCutB.zw);
          float cut = clamp(smoothstep(0.0, 0.08, max(oa.x, oa.y))*uCutW.x + smoothstep(0.0, 0.08, max(ob.x, ob.y))*uCutW.y, 0.0, 1.0);
          c = mix(c, mix(c, uPale, 0.88), cut);
        }
        // One soft sweep of light across the model as it completes.
        if (uSweep.y > 0.0 && (up || vN.x > 0.5)) c = mix(c, vec3(1.0, 0.996, 0.984), 0.42*uSweep.y*exp(-pow((vW.x - vW.z - uSweep.x)/4.0, 2.0)));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;

  // The ground: a faint drafting grid the clinic is built on, a soft contact shadow under it (no shadow maps), and
  // on the map, the little clinic's own shadow.
  const shU = { uRect: { value: v4(-1.5, -1.5, 26.5, 22.5) }, uOff: { value: new THREE.Vector2(0.9, 1.2) }, uK: { value: 0 }, uSoft: { value: 2.2 }, uGrid: { value: 1 }, uXf: { value: new THREE.Vector3(0, 0, 1) } };
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: shU, transparent: true, depthWrite: false, extensions: { derivatives: true },
    vertexShader: "varying vec2 vW0; void main(){ vec4 w = modelMatrix*vec4(position, 1.0); vW0 = w.xz; gl_Position = projectionMatrix*viewMatrix*w; }",
    fragmentShader: /* glsl */ `uniform vec4 uRect; uniform vec2 uOff; uniform float uK, uSoft, uGrid; uniform vec3 uXf; varying vec2 vW0;
      void main(){
        // The ground zooms with the clinic: shading and grid are drawn in the clinic's own units.
        vec2 vW = (vW0 - uXf.xy)/uXf.z;
        vec2 c = (uRect.xy + uRect.zw)*0.5 + uOff; vec2 h = (uRect.zw - uRect.xy)*0.5; vec2 q = abs(vW - c) - h;
        float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
        float a = 1.0 - smoothstep(-uSoft*0.4, uSoft, d); a = a*a*0.22*uK;
        vec2 gv = vW + 0.5; vec2 gd = abs(fract(gv + 0.5) - 0.5)/max(fwidth(gv), vec2(1e-4));
        float line = 1.0 - clamp(min(gd.x, gd.y) - 0.25, 0.0, 1.0);
        float g = line*0.08*uGrid*(1.0 - smoothstep(12.0, 26.0, length((vW - vec2(12.5, 10.5))*vec2(0.85, 1.0))));
        float A = a + g*(1.0 - a);
        vec3 col = A > 0.0 ? (vec3(0.06, 0.13, 0.45)*a + vec3(0.14, 0.34, 0.95)*g*(1.0 - a))/A : vec3(0.0);
        gl_FragColor = vec4(col, A);
      }`,
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(140, 140, 1);
  shadow.renderOrder = -1;
  const scene = new THREE.Scene();
  scene.add(shadow, mesh);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2000);

  let dpr = Math.min(devicePixelRatio || 1, low ? 1.5 : 2);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, alpha: false, powerPreference: "high-performance" });
  } catch (e) { fail(e); return; }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0xffffff, 1);
  mark("context");
  await yieldNow();

  const pins = [];
  const pinLayer = makePins();
  // ---------- views: each one fitted to the stage from the points that matter in it ----------
  let SW = 1, SH = 1;
  const D2R = Math.PI / 180;
  const V3 = THREE.Vector3;
  const corners = (c, s) => { const o = []; for (const dx of [-0.5, 0.5]) for (const dy of [-0.5, 0.5]) for (const dz of [-0.5, 0.5]) o.push([c[0] + dx * s[0], c[1] + dy * s[1], c[2] + dz * s[2]]); return o; };
  const PTS = { clinic: plates.flatMap((p) => corners(p.c, p.s)) };
  for (const r of M.ROOMS) {
    // A room: its floor, its own walls cut to the room's edges, and everything in it (the fridge door open).
    const lo = [r.x0 - 0.6, r.z0 - 0.6], hi = [r.x1 + 0.6, r.z1 + 0.6], pts = [];
    for (const p of plates) {
      if (p.mode === 1 && p.room === r.id) pts.push(...corners(p.c, p.s));
      if ((p.mode === 2 || p.mode === 3) && p.mask & (1 << (r.id - 1))) {
        const a0 = Math.max(lo[0], p.c[0] - p.s[0] / 2), a1 = Math.min(hi[0], p.c[0] + p.s[0] / 2), b0 = Math.max(lo[1], p.c[2] - p.s[2] / 2), b1 = Math.min(hi[1], p.c[2] + p.s[2] / 2);
        if (a0 <= a1 && b0 <= b1) pts.push(...corners([(a0 + a1) / 2, p.c[1], (b0 + b1) / 2], [a1 - a0, p.s[1], b1 - b0]));
      }
    }
    for (const o of model.objs) if (o.room === r.id && o.box) { const b = o.box; pts.push(...corners([(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], [b[3] - b[0] + 0.2, b[4] - b[1] + 0.4, b[5] - b[2] + (o.act === 3 ? 4 : 0.2)])); }
    PTS[r.key] = pts;
  }
  PTS["your-state"] = mapCells.flatMap((c) => { const x = mapX(c.gx), z = mapZ(c.gy), h = 0.5 * cs; return [[x - h, MAP_Y, z - h], [x + h, MAP_Y, z + h], [x - h, MAP_Y + cs * (stepH(c.s) + 1.5), z + h], [x + h, MAP_Y + cs * (stepH(c.s) + 1.5), z - h]]; });
  const basis = (az, el) => {
    const a = az * D2R, e = el * D2R;
    const back = new V3(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a));
    const right = new V3().crossVectors(new V3(0, 1, 0), back).normalize();
    const up = new V3().crossVectors(back, right).normalize();
    return { back, right, up };
  };
  const span = (pts, B) => {
    let r0 = Infinity, r1 = -Infinity, u0 = Infinity, u1 = -Infinity;
    for (const p of pts) { const r = p[0] * B.right.x + p[1] * B.right.y + p[2] * B.right.z, u = p[0] * B.up.x + p[1] * B.up.y + p[2] * B.up.z; if (r < r0) r0 = r; if (r > r1) r1 = r; if (u < u0) u0 = u; if (u > u1) u1 = u; }
    return { r0, r1, u0, u1 };
  };
  // A room's pins hang above its objects: the frame makes room for them, so none is pushed onto the model or clipped.
  for (const r of M.ROOMS) for (const d of model.pins) if (d.room === r.id) PTS[r.key].push([d.at[0], d.at[1] + 1.4, d.at[2]]);
  const PAD = { clinic: 0.05, "your-state": 0.04 };
  const fitPts = (name, az, el) => {
    const B = basis(az, el), S = span(PTS[name], B);
    // Rooms get more air, so each sits whole in its frame rather than cropped by the edges; on a narrow stage the
    // bottom keeps clear of the "Drag to turn" hint, so no pin ever lands under it.
    const room = !PAD[name], narrow = SW < 560;
    const pad = Math.max(12, Math.min(SW, SH) * (PAD[name] || (narrow ? 0.1 : 0.09)));
    const pt = pad, pb = room && narrow ? pad + 30 : pad;
    const H = Math.max(((S.u1 - S.u0) * SH) / (SH - pt - pb), ((S.r1 - S.r0) * SH) / (SW - 2 * pad));
    const k = SH / H;
    const t = B.right.clone().multiplyScalar((S.r0 + S.r1) / 2).add(B.up.clone().multiplyScalar((S.u0 + S.u1) / 2 + (pt - pb) / (2 * k)));
    return { t: [t.x, t.y, t.z], H, az, el };
  };
  const ROOM_ID = { "front-desk": 1, "treatment-room": 2, "medication-room": 3, office: 4 };
  const viewOf = (name) => {
    // A squarer stage looks a little more from above, so the model fills it rather than floating in a band. Every
    // stage wider than 5:4 keeps the same angles, so the poster (one still per layout) matches the live first frame.
    const lift = clamp((SH / SW - 0.8) / 0.18) * 16;
    if (name === "your-state") return fitPts(name, MAP_AZ, Math.min(72, MAP_EL + lift * 1.1));
    const r = M.ROOMS.find((x) => x.key === name);
    const v = r ? M.VIEWS[r.id] : M.VIEWS.clinic;
    return fitPts(name, v.az, Math.min(70, v.el + lift));
  };
  const NAMES = ["clinic", "front-desk", "treatment-room", "medication-room", "office", "your-state"];
  let views = {};
  const measure = () => {
    SW = Math.max(1, stage.clientWidth); SH = Math.max(1, stage.clientHeight);
    renderer.setPixelRatio(dpr); renderer.setSize(SW, SH, false);
    views = Object.fromEntries(NAMES.map((k) => [k, viewOf(k)]));
    // The little clinic on the map is sized on screen: about 30 to 46 px across, whatever the map scale.
    U.uMU.value = clamp(((clamp(SW * 0.09, 30, 46) / 5) * views["your-state"].H) / SH, cs * 0.5, cs * 3);
    U.uPlus.value = 1 / Math.sin(views.clinic.el * D2R); U.uPlusA.value = views.clinic.az * D2R;
    if (pinLayer) pinLayer.style.height = SH + "px";
  };
  // Test hook: where a view's own points land on the stage, in CSS pixels, once the camera has arrived.
  W.fit = (name) => {
    const v = views[name], B = basis(v.az, v.el), S = span(PTS[name], B);
    const tr = v.t[0] * B.right.x + v.t[1] * B.right.y + v.t[2] * B.right.z, tu = v.t[0] * B.up.x + v.t[1] * B.up.y + v.t[2] * B.up.z, k = SH / v.H;
    return { l: SW / 2 + (S.r0 - tr) * k, r: SW / 2 + (S.r1 - tr) * k, t: SH / 2 - (S.u1 - tu) * k, b: SH / 2 - (S.u0 - tu) * k, SW, SH };
  };
  measure();
  const lerpView = (a, b, k) => ({ t: [mix(a.t[0], b.t[0], k), mix(a.t[1], b.t[1], k), mix(a.t[2], b.t[2], k)], H: Math.exp(mix(Math.log(a.H), Math.log(b.H), k)), az: mix(a.az, b.az, k), el: mix(a.el, b.el, k) });
  const drag = { az: 0, v: 0, on: false, used: false };
  const placeCamera = (v) => {
    const az = (v.az + drag.az + wakeAz) * D2R, el = Math.min(89.9, v.el) * D2R;
    const d = 400;
    camera.position.set(v.t[0] + d * Math.cos(el) * Math.sin(az), v.t[1] + d * Math.sin(el), v.t[2] + d * Math.cos(el) * Math.cos(az));
    camera.up.set(0, 1, 0);
    camera.lookAt(v.t[0], v.t[1], v.t[2]);
    const a = SW / SH, h = v.H / 2;
    camera.left = -h * a; camera.right = h * a; camera.top = h; camera.bottom = -h;
    camera.updateProjectionMatrix();
  };

  // ---------- state, all of it driven by time, never by scroll ----------
  let simT = 0;
  const MORPH = 1200, WAKE = 1100, WAKE_AZ = 9;
  let wakeAz = 0;
  const now = () => (W.frozen ? simT : performance.now());
  const T = still ? 0 : 1; // durations scale: nothing animates in still mode
  const st = {
    view: "clinic", cam: null, camFrom: null, camT0: 0, camDur: 700,
    focus: { a: 0, b: 0, k: 1, t0: 0, fade0: 0, fade1: 0 },
    morph: { v: 0, from: 0, to: 0, t0: 0 },
    build0: 0, buildDur: 1800, light0: 0, wake0: -1,
  };
  st.cam = { ...views.clinic, t: views.clinic.t.slice() };
  // First visit: the clinic assembles itself. Later in the same session: it is already built, the light settles.
  let built = false;
  try { built = sessionStorage.getItem("w-built") === "1"; } catch (e) {}
  if (still) { U.uBuild.value = 1; U.uLight.value = 1; }
  else if (W.poster) { st.buildDur = 0; st.light0 = 1; st.wake0 = Infinity; } // the wake is due; its clock starts at the swap
  else if (built) { st.buildDur = 0; st.light0 = 0.55; }

  const life = [null, null, null, null], lifeK = [0, 0, 0, 0];
  // Lifts: a room on its tray, an object one voxel up, a state out of the map. Rooms and objects move in one crisp
  // step; a state rises more slowly.
  const mkLift = (dur) => ({ cur: -1, t0: 0, prev: -1, tp: 0, kp0: 0, k: 0, kp: 0, want: -1, dur });
  const lifts = { A: mkLift(150), O: mkLift(140), S: mkLift(400) };
  const setLift = (L, id) => { L.want = id; kick(); };
  const stepLift = (L, t) => {
    if (L.want !== L.cur) { if (L.cur >= 0 && L.k > 0.02) { L.prev = L.cur; L.kp0 = L.k; L.tp = t; } L.cur = L.want; L.t0 = t; }
    L.k = L.cur >= 0 ? (T ? easeOut((t - L.t0) / L.dur) : 1) : 0;
    L.kp = L.prev >= 0 && T ? L.kp0 * (1 - easeOut((t - L.tp) / 120)) : 0;
    if (L.kp <= 0.001) { L.kp = 0; L.prev = -1; }
    return T && ((L.cur >= 0 && t - L.t0 < L.dur) || L.kp > 0);
  };
  // Pressing a room: it dips for 60 ms, then the camera glides and the room comes back up.
  const press = { room: -1, t0: -1e9 };
  const pressRoom = (id, then) => {
    press.room = id; press.t0 = now(); kick();
    if (!T) { then(); return; }
    setTimeout(then, 60);
  };
  const home = { from: U.uHome.value.toArray(), to: U.uHome.value.toArray(), t0: -1e9, cur: U.uHome.value.toArray(), base: U.uHome.value.toArray(), hop: 0 };
  const moveHome = (s) => {
    const cell = s >= 0 && stateHome[s] ? stateHome[s] : HOME0;
    const to = homeAt(cell, s >= 0 ? 1.5 : 0);
    if (to.every((v, i) => Math.abs(v - home.to[i]) < 1e-4)) return;
    home.from = home.cur.slice(); home.to = to; home.t0 = now(); kick();
  };
  // A state chosen from outside (world:go) stays lifted: pointing at another state and away returns to it.
  let pinS = -1;

  const setView = (name, how = {}) => {
    if (!NAMES.includes(name)) name = "clinic";
    const t = now();
    if (name !== st.view) {
      const r0 = ROOM_ID[st.view] || 0, r1 = ROOM_ID[name] || 0;
      const fadeNow = mix(st.focus.fade0, st.focus.fade1, st.focus.k);
      st.focus = { a: r0, b: r1, k: 0, t0: t, fade0: fadeNow, fade1: r1 ? 1 : 0 };
      const toMap = name === "your-state" ? 1 : 0;
      if (toMap !== st.morph.to) st.morph = { v: st.morph.v, from: st.morph.v, to: toMap, t0: t };
      st.camFrom = { ...st.cam, t: st.cam.t.slice() }; st.camT0 = t; st.camIO = !!(toMap || st.view === "your-state"); st.camDur = st.camIO ? MORPH : 700;
      st.view = name;
      W.view = name;
      if (r1 && life[r1 - 1] === null) life[r1 - 1] = t + st.camDur * T;
      if (name !== "your-state") { setLift(lifts.S, -1); moveHome(-1); }
      setLift(lifts.O, -1); setLift(lifts.A, -1); pointed = null; tagged = null; panelTag = null; tapSel = -1; leadOff();
    }
    ui.select(name, how);
    kick();
  };

  // ---------- pins: real links, hung on the objects they stand for, in the room in view ----------
  // Built from the card's own links (data-pin), so the words and the addresses are the page's. At most three a room;
  // the card shows the same numbers. They sit in the page after the tabs, so the keyboard reaches them in order.
  function makePins() {
    const layer = document.createElement("div");
    layer.className = "w-pins";
    (box.querySelector(".w-tabs") || stage).after(layer);
    for (const panel of box.querySelectorAll(".w-panel[data-room]")) {
      let n = 0;
      for (const a of panel.querySelectorAll("a[data-pin]")) {
        const def = model.pins.find((p) => p.key === a.dataset.pin);
        if (!def || n >= 3) continue;
        n++;
        const small = a.querySelector("small");
        const label = (a.dataset.pinLabel || (small ? small.textContent : a.textContent.split(":")[0])).trim();
        const el = document.createElement("a");
        el.className = "w-pin";
        el.href = a.getAttribute("href");
        el.hidden = true;
        const b = document.createElement("b"); b.textContent = n; b.setAttribute("aria-hidden", "true");
        const s = document.createElement("span"); s.textContent = label;
        el.append(b, s);
        a.dataset.pinN = n;
        pins.push({ el, room: +panel.dataset.room, def, n, label });
        layer.append(el);
      }
    }
    return layer;
  }
  const pinBox = (p, x, y, phoneish) => phoneish ? { x0: x - 22, y0: y - 22, x1: x + 22, y1: y + 22 } : { x0: x - 12, y0: y - 12, x1: x - 12 + p.w, y1: y + 12 };
  const layoutPins = () => {
    const room = ROOM_ID[st.view] || 0;
    const show = !!room && !drag.on && Math.abs(drag.az + wakeAz) < 0.5 && !st.camFrom && U.uBuild.value >= 1 && st.focus.k >= 0.999;
    let any = false;
    for (const p of pins) { const on = show && p.room === room; if (p.el.hidden === on) p.el.hidden = !on; any = any || on; }
    pinLayer.classList.toggle("is-on", any);
    if (!any) return;
    const phoneish = SW < 560;
    pinLayer.classList.toggle("is-num", phoneish);
    const list = pins.filter((p) => p.room === room).map((p) => {
      v3.set(p.def.at[0], p.def.at[1] + (lifts.O.cur === p.def.obj + 1 ? lifts.O.k / 3 : 0), p.def.at[2]).project(camera);
      p.w = p.el.offsetWidth || 24;
      return { p, x: (v3.x * 0.5 + 0.5) * SW, y: (-v3.y * 0.5 + 0.5) * SH - 24 };
    }).sort((a, b) => a.y - b.y);
    const M0 = phoneish ? 24 : 14;
    // The "Drag to turn" hint, while it shows, is a no-go area at the bottom left.
    const hn = stage.querySelector(".w-hint");
    const hr = hn && !hn.classList.contains("is-gone") && hn.offsetWidth ? { x1: hn.offsetLeft + hn.offsetWidth + 4, y0: hn.offsetTop - 4 } : null;
    for (let pass = 0; pass < 3; pass++) {
      for (const q of list) {
        const b = pinBox(q.p, q.x, q.y, phoneish);
        q.x += Math.max(0, 6 - b.x0) - Math.max(0, b.x1 - (SW - 6));
        const floor = hr && b.x0 < hr.x1 ? Math.min(SH - M0, hr.y0) : SH - M0;
        q.y += Math.max(0, M0 - b.y0) - Math.max(0, b.y1 - floor);
      }
      for (let i = 1; i < list.length; i++) for (let j = 0; j < i; j++) {
        const a = pinBox(list[j].p, list[j].x, list[j].y, phoneish), b = pinBox(list[i].p, list[i].x, list[i].y, phoneish);
        if (a.x0 < b.x1 + 4 && b.x0 < a.x1 + 4 && a.y0 < b.y1 + 4 && b.y0 < a.y1 + 4) list[i].y = a.y1 + 4 + (list[i].y - b.y0);
      }
    }
    for (const q of list) { q.p.x = q.x; q.p.y = q.y; q.p.el.style.transform = `translate(${Math.round(q.x)}px, ${Math.round(q.y)}px)`; }
  };
  W.pins = () => pins.filter((p) => !p.el.hidden).map((p) => { const r = p.el.getBoundingClientRect(), s = stage.getBoundingClientRect(); return { n: p.n, label: p.label, href: p.el.getAttribute("href"), x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height, sw: s.width, sh: s.height }; });

  // ---------- the frame loop: runs only while something moves ----------
  let raf = 0, last = 0, seen = true, dead = false, slow = 0;
  const tag = stage.querySelector(".w-tag");
  let tagged = null, panelTag = null, pointed = null, tapSel = -1;
  let leadOff = () => {};
  const v3 = new V3();
  const showTag = () => {
    if (!tagged) { tag.classList.remove("is-on"); return; }
    v3.set(...tagged.at).project(camera);
    if (tag.textContent !== tagged.text) tag.textContent = tagged.text;
    tag.classList.add("is-on");
    const x = clamp((v3.x * 0.5 + 0.5) * SW, tag.offsetWidth / 2 + 6, SW - tag.offsetWidth / 2 - 6), y = Math.max(tag.offsetHeight + 12, (-v3.y * 0.5 + 0.5) * SH);
    tag.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
  };
  function kick() { if (W.frozen || dead) return; if (!raf && seen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); W.idle = false; } }
  function loop() {
    raf = 0;
    W.frames++;
    const t = now();
    const dt = clamp((t - last) / 1000, 0.001, 0.05);
    last = t;
    let moving = false;
    // Assembly, the sweep of light, then the light settling.
    if (!still && U.uBuild.value < 1) {
      U.uBuild.value = st.buildDur ? clamp((t - st.build0) / st.buildDur) : 1;
      moving = true;
      if (dt > 0.024) slow++;
    }
    const sk = clamp((U.uBuild.value - 0.84) / 0.16);
    U.uSweep.value.set(mix(-30, 34, sk), st.buildDur && sk > 0 && sk < 1 ? Math.sin(Math.PI * sk) : 0);
    // The wake: the live model takes over from the still exactly as the still shows it, then the furniture rises and
    // settles room by room, one sweep of light crosses it, and the whole turns a few degrees and back, so it reads as
    // something that can be turned. About a second, once.
    if (st.wake0 >= 0 && st.wake0 < Infinity) {
      const wk = T ? clamp((t - st.wake0) / WAKE) : 1;
      U.uWake.value = wk < 1 ? wk : -1;
      wakeAz = wk < 1 ? -WAKE_AZ * (1 - Math.cos(2 * Math.PI * clamp((wk - 0.1) / 0.9))) / 2 : 0;
      const s2 = clamp((wk - 0.22) / 0.72);
      if (s2 > 0 && s2 < 1) U.uSweep.value.set(mix(-30, 34, s2), Math.sin(Math.PI * s2));
      if (wk < 1) moving = true;
      else st.wake0 = -1;
    }
    if (!still && U.uLight.value < 1) {
      U.uLight.value = st.buildDur ? sstep(0.7, 1.0, U.uBuild.value) : mix(st.light0, 1, easeOut((t - st.build0) / 300));
      moving = true;
      if (U.uLight.value >= 1) {
        // A slow device gets a lighter canvas: fall back from 2x to 1.5x pixels if the build ran under 40 fps.
        if (slow > 8 && dpr > 1.5) { dpr = 1.5; measure(); }
      }
    }
    if (!W.built && U.uLight.value >= 1 && st.wake0 < 0) {
      try { sessionStorage.setItem("w-built", "1"); } catch (e) {}
      W.built = true;
      root.classList.add("w-built");
    }
    // Focus: the room in view, the rest of the clinic sinking to a plan.
    const f = st.focus;
    f.k = T ? easeOut((t - f.t0) / 600) : 1;
    if (f.k < 1) moving = true;
    U.uFocusA.value = f.a; U.uFocusB.value = f.b; U.uFocusK.value = f.k; U.uFade.value = mix(f.fade0, f.fade1, f.k);
    // The room in view lowers its walls on the camera side; the one being left raises them again.
    const fr = M.ROOMS.find((r) => r.id === (f.b || f.a));
    if (fr) U.uFront.value.set(fr.x0 - 0.5, fr.z0 - 0.5, fr.x1 + 0.5, fr.z1 + 0.5);
    U.uFrontK.value = fr ? (f.b ? f.k : 1 - f.k) : 0;
    // The cutaway: the room arriving is cut out of the plan as the room being left is restored.
    const cutOf = (id, v) => { const r = M.ROOMS.find((x) => x.id === id); if (r) v.set(r.x0 - 1.3, r.z0 - 1.3, r.x1 + 1.3, r.z1 + 1.3); return r ? 1 : 0; };
    U.uCutW.value.set(cutOf(f.a, U.uCutA.value) * (1 - f.k), cutOf(f.b, U.uCutB.value) * f.k);
    // Clinic to map and back.
    // One clock for the camera and the zoom, eased in and out like a crane move, so the pull-back reads as one shot.
    const m = st.morph;
    const mk = T ? clamp((t - m.t0) / MORPH) : 1;
    m.v = mix(m.from, m.to, mk < 1 ? sstep(0, 1, mk) : 1);
    if (mk < 1) moving = true;
    U.uShrink.value = m.v; U.uMap.value = m.v;
    // Camera glide.
    const target = views[st.view];
    if (st.camFrom && T) {
      const k = clamp((t - st.camT0) / st.camDur);
      st.cam = lerpView(st.camFrom, target, st.camIO ? sstep(0, 1, k) : easeOut(k));
      if (k < 1) moving = true; else st.camFrom = null;
    } else { st.cam = { ...target, t: target.t.slice() }; st.camFrom = null; }
    // Drag: a little inertia, then a critically damped return to the composed angle (no overshoot, no wobble).
    if (!drag.on && T && (Math.abs(drag.az) > 0.02 || Math.abs(drag.v) > 0.02)) {
      const kk = 30, c = 2 * Math.sqrt(kk);
      drag.v += (-kk * drag.az - c * drag.v) * dt;
      drag.az = clamp(drag.az + drag.v * dt, -35, 35);
      moving = true;
    } else if (!drag.on) { drag.az = 0; drag.v = 0; }
    // Lifts and the press.
    for (const [k, L] of Object.entries(lifts)) { if (stepLift(L, t)) moving = true; U["uLift" + k].value.set(L.cur, L.k, L.prev, L.kp); }
    const pt = t - press.t0;
    const pk = !T || pt > 220 ? 0 : pt < 60 ? easeOut(pt / 60) : 1 - easeOut((pt - 60) / 160);
    if (T && pt <= 220) moving = true;
    U.uPress.value.set(press.room, pk);
    // One small action per room, once.
    for (let i = 0; i < 4; i++) if (life[i] !== null) { const k = T ? clamp((t - life[i]) / 600) : 1; if (k < 1) moving = true; lifeK[i] = k; }
    U.uLife.value.set(...lifeK);
    // The little clinic hops to the state in focus.
    const hk = T ? clamp((t - home.t0) / 520) : 1, he = ease(hk);
    home.hop = Math.sin(Math.PI * he);
    home.cur = home.from.map((v, i) => mix(v, home.to[i], he) + (i === 1 ? home.hop * cs * 2.2 : 0));
    home.base = home.from.map((v, i) => mix(v, home.to[i], he));
    U.uHome.value.set(...home.cur);
    if (hk < 1) moving = true;
    // Ground: the grid and contact shadow under the clinic, or the little clinic's shadow on the map.
    const shk = U.uShrink.value;
    if (shk < 0.86) {
      // The clinic's own ground (drafting grid and contact shadow) zooms with it, and the grid gives way to the states.
      const f = Math.pow((U.uMU.value * 5.2) / 28, shk);
      shadow.position.set(C0[0], shk > 0 ? C0[1] + 0.01 : -0.71, C0[2]); shadow.scale.set(140 * f, 140 * f, 1);
      shU.uXf.value.set(C0[0] * (1 - f), C0[2] * (1 - f), f);
      shU.uRect.value.set(-1.5, -1.5, 26.5, 22.5); shU.uOff.value.set(0.9, 1.2); shU.uSoft.value = 2.2;
      shU.uK.value = sstep(0.1, 0.4, U.uBuild.value) * (1 - sstep(0.7, 0.86, shk));
      shU.uGrid.value = (1 - sstep(0, 0.4, shk)) * sstep(0.0, 0.2, U.uBuild.value);
    } else {
      // The landmark's short shadow on the map.
      const mu = U.uMU.value, hx = home.cur[0], hz = home.cur[2], mg = sstep(0.86, 1, shk);
      // The shadow lies on the state's own top (just above it, so the state never hides it).
      shadow.position.set(hx, home.base[1] + cs * 0.05 + 0.006, hz); shadow.scale.set(140, 140, 1); shU.uXf.value.set(0, 0, 1);
      // The block is held 3 to 5 cubes up on its stem; its shadow is laid a little down and to the right (the key light
      // is from the north-west), so it shows clear of the block's lower edge and the gap reads as height. Crisp, and
      // lighter as the block hops.
      const up = 1.8 + (home.cur[1] - home.base[1]) / mu;
      shU.uRect.value.set(hx - 2.5 * mu, hz - 2.5 * mu, hx + 2.5 * mu, hz + 2.5 * mu); shU.uOff.value.set((-SUN.x / SUN.y) * up * mu, (-SUN.z / SUN.y) * up * mu); shU.uSoft.value = mu * 0.55;
      shU.uK.value = mg * 1.9 * (1 - 0.6 * home.hop); shU.uGrid.value = 0;
    }
    placeCamera(st.cam);
    renderer.render(scene, camera);
    W.renders++;
    showTag();
    layoutPins();
    if (moving && seen && !document.hidden && !W.frozen) raf = requestAnimationFrame(loop);
    else W.idle = true;
  }
  // Test hooks: hold the clock and step it, so frame strips are evenly spaced; and go to a view.
  W.sim = (ms = 50) => { if (!W.frozen) { W.frozen = true; simT = performance.now(); cancelAnimationFrame(raf); raf = 0; } simT += ms; loop(); return st.view; };
  W.thaw = () => { W.frozen = false; kick(); };
  W.restart = () => { W.frozen = true; simT = performance.now(); st.build0 = simT; st.buildDur = 1800; U.uBuild.value = 0; U.uLight.value = 0; slow = 0; loop(); };
  W.go = (name) => setView(name);
  // Test hooks: how wide the clinic (or its landmark) is on screen now, and how many cubes a state has on the map.
  W.clinicPx = () => { const f = Math.pow((U.uMU.value * 5.2) / 28, U.uShrink.value); return (28 * f * SH) / st.cam.H; };
  W.stateCells = (nm) => (stateCells[dots.states.indexOf(nm)] || []).length;
  W.screenOf = (key) => {
    const r = M.ROOMS.find((x) => x.key === key);
    v3.set((r.x0 + r.x1) / 2, 0.2, (r.z0 + r.z1) / 2).project(camera);
    const rc = canvas.getBoundingClientRect();
    return { x: rc.left + (v3.x * 0.5 + 0.5) * rc.width, y: rc.top + (-v3.y * 0.5 + 0.5) * rc.height };
  };
  W.objAt = (pin) => {
    const d = model.pins.find((p) => p.key === pin);
    const o = model.objs[d.obj].box, c = [(o[0] + o[3]) / 2, (o[1] + o[4]) / 2, (o[2] + o[5]) / 2];
    v3.set(...c).project(camera);
    const rc = canvas.getBoundingClientRect();
    return { x: rc.left + (v3.x * 0.5 + 0.5) * rc.width, y: rc.top + (-v3.y * 0.5 + 0.5) * rc.height };
  };
  // Test hook: a person's box on the stage, in CSS pixels (for crops of each figure).
  W.figCount = model.figs.length;
  W.figRect = (i) => {
    const f = model.figs[i], b = f.box;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const c of corners([(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], [b[3] - b[0], b[4] - b[1], b[5] - b[2]])) {
      v3.set(...c).project(camera);
      const x = (v3.x * 0.5 + 0.5) * SW, y = (-v3.y * 0.5 + 0.5) * SH;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return { role: f.role, room: f.room, x0, y0, x1, y1, top: b[4] };
  };
  W.objRect = (name) => {
    const o = model.objs.find((x) => x.name === name), b = o.box;
    let y0 = Infinity, y1 = -Infinity;
    for (const c of corners([(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], [b[3] - b[0], b[4] - b[1], b[5] - b[2]])) { v3.set(...c).project(camera); const y = (-v3.y * 0.5 + 0.5) * SH; y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return { y0, y1, top: b[4] };
  };
  W.state = () => ({ wake: U.uWake.value, turn: wakeAz, view: st.view, build: U.uBuild.value, light: U.uLight.value, life: lifeK.slice(), drag: drag.az, morph: st.morph.v, dpr, hover: lifts.O.cur, press: U.uPress.value.y });

  // ---------- pointer: hover, click, drag ----------
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const ROLE_TAG = { "front-desk": "Front desk", injector: "Nurse or injector", manager: "Managing", owner: "Owning" };
  const figBoxes = model.figs.map((f) => ({ ...f, b3: new THREE.Box3(new V3(f.box[0], f.box[1], f.box[2]), new V3(f.box[3], f.box[4] + 0.3, f.box[5])) }));
  const roomBoxes = M.ROOMS.map((r) => ({ ...r, b3: new THREE.Box3(new V3(r.x0 - 0.5, -0.2, r.z0 - 0.5), new V3(r.x1 + 0.5, 4, r.z1 + 0.5)), top: [(r.x0 + r.x1) / 2, 6.2, (r.z0 + r.z1) / 2] }));
  // The things in a room that answer to a pointer: the ones with a pin, each with its page.
  const objBoxes = pins.map((p) => { const b = model.objs[p.def.obj].box; return { ...p, id: p.def.obj + 1, b3: new THREE.Box3(new V3(b[0] - 0.1, b[1], b[2] - 0.1), new V3(b[3] + 0.1, b[4] + 0.4, b[5] + 0.1)) }; });
  const pickAt = (cx, cy) => {
    const rc = canvas.getBoundingClientRect();
    ndc.set(((cx - rc.left) / rc.width) * 2 - 1, -((cy - rc.top) / rc.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (st.view === "your-state") {
      if (U.uMap.value < 0.9) return null;
      for (const hgt of [4, 2.5, 1]) {
        const y = MAP_Y + cs * hgt;
        const k = (y - ray.ray.origin.y) / ray.ray.direction.y;
        const x = ray.ray.origin.x + ray.ray.direction.x * k, z = ray.ray.origin.z + ray.ray.direction.z * k;
        const s = mapGrid.get(Math.round((x - CENTER[0]) / cs) + HOME0.gx + "," + (Math.round(-(z - CENTER[2]) / cs) + HOME0.gy));
        if (s !== undefined && stepH(s) + (lifts.S.cur === s ? 1.5 : 0) >= hgt - 0.01) return { kind: "state", id: s };
      }
      return null;
    }
    if (U.uBuild.value < 1) return null;
    const hit = new V3();
    let best = null, bd = Infinity;
    const room = ROOM_ID[st.view] || 0;
    if (room) {
      for (const o of objBoxes) if (o.room === room && ray.ray.intersectBox(o.b3, hit)) { const d = hit.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = { kind: "obj", id: o.id, o }; } }
      if (best) return best;
    } else {
      for (const f of figBoxes) if (ROLE_TAG[f.role] && ray.ray.intersectBox(f.b3, hit)) { const d = hit.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = { kind: "fig", id: f.id, f }; } }
      if (best) return best;
    }
    for (const r of roomBoxes) if (r.id !== room && ray.ray.intersectBox(r.b3, hit)) { const d = hit.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = { kind: "room", id: r.id, r }; } }
    return best;
  };
  const stateTag = (s) => { const nm = dots.states[s], c = stateHome[s]; return c ? { at: [mapX(c.gx), MAP_Y + cs * (stepH(s) + 1.5) + U.uMU.value * 6.5, mapZ(c.gy)], text: nm + (pages[nm] ? (pages[nm].r ? ", rules on record" : ", boards only so far") : "") } : null; };
  // Test hook: a point on a state's own cells, on screen (a cell a little off its middle, clear of the landmark).
  W.stateAt = (nm) => { const s = dots.states.indexOf(nm), cells = stateCells[s]; if (!cells || !cells.length) return null; const c = stateHome[s], o = cells.reduce((b, q) => (Math.abs(q.gx - c.gx) + Math.abs(q.gy - c.gy) === 3 ? q : b), c); v3.set(mapX(o.gx), MAP_Y + cs * stepH(s), mapZ(o.gy)).project(camera); const rc = canvas.getBoundingClientRect(); return { x: rc.left + (v3.x * 0.5 + 0.5) * rc.width, y: rc.top + (-v3.y * 0.5 + 0.5) * rc.height }; };
  const objTag = (o) => ({ at: [o.def.at[0], o.def.at[1] + 0.5, o.def.at[2]], text: o.label });
  // Tell the page what was chosen in the model; false when a listener took it (preventDefault).
  const pick = (detail) => document.dispatchEvent(new CustomEvent("world:pick", { cancelable: true, detail }));
  const point = (p) => {
    const was = pointed;
    pointed = p;
    if (was && was.kind === "state" && (!p || p.kind !== "state" || p.id !== was.id)) { setLift(lifts.S, pinS); moveHome(pinS); }
    setLift(lifts.A, p && p.kind === "room" ? p.id : -1);
    setLift(lifts.O, p && p.kind === "obj" ? p.id : p && p.kind === "fig" ? p.f.obj + 1 : -1);
    if (!p) tagged = panelTag;
    else if (p.kind === "state") { setLift(lifts.S, p.id); moveHome(p.id); tagged = stateTag(p.id); }
    else if (p.kind === "fig") tagged = { at: [p.f.head[0], p.f.head[1] + 0.9, p.f.head[2]], text: ROLE_TAG[p.f.role] };
    else if (p.kind === "obj") tagged = p.o.el.hidden ? objTag(p.o) : null; // its pin already names it
    else tagged = { at: p.r.top, text: p.r.label };
    for (const q of pins) q.el.classList.toggle("is-hot", !!p && p.kind === "obj" && q.def.obj + 1 === p.id);
    canvas.style.cursor = p ? "pointer" : drag.on ? "grabbing" : "";
    kick();
  };
  if (finePointer) {
    canvas.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || drag.on) return;
      const p = pickAt(e.clientX, e.clientY);
      const same = (p && pointed && p.kind === pointed.kind && p.id === pointed.id) || (!p && !pointed);
      if (!same) point(p);
    }, { passive: true });
    canvas.addEventListener("pointerleave", () => { if (!drag.on) point(null); });
  }
  // Drag to turn: horizontal only, on the stage only. Vertical movement is left to the page (touch-action: pan-y).
  const hint = stage.querySelector(".w-hint");
  try { if (sessionStorage.getItem("w-turned") === "1") hint && hint.classList.add("is-gone"); } catch (e) {}
  let down = null, moved = false, lastType = "mouse";
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    lastType = e.pointerType;
    down = { x: e.clientX, y: e.clientY, az: drag.az, id: e.pointerId, t: now(), lx: e.clientX, lt: now(), axis: e.pointerType === "mouse" ? "x" : null };
    moved = false;
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!down || e.pointerId !== down.id) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (!down.axis) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; down.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y"; }
    if (down.axis !== "x") { down = null; return; }
    if (!drag.on && Math.abs(dx) < 4) return;
    if (!drag.on) { drag.on = true; moved = true; leadOff(); try { canvas.setPointerCapture(e.pointerId); } catch (err) {} point(null); canvas.style.cursor = "grabbing"; layoutPins(); }
    const t = now(), k = 0.22;
    const raw = down.az + dx * k;
    // Past 24 degrees the model resists, so it feels held by a spring.
    drag.az = Math.sign(raw) * Math.min(35, Math.abs(raw) < 24 ? Math.abs(raw) : 24 + (Math.abs(raw) - 24) * 0.45);
    const dtm = Math.max(8, t - down.lt);
    drag.v = (((e.clientX - down.lx) * k) / dtm) * 1000;
    down.lx = e.clientX; down.lt = t;
    if (!drag.used) { drag.used = true; hint && hint.classList.add("is-gone"); try { sessionStorage.setItem("w-turned", "1"); } catch (err) {} }
    placeCamera(st.cam); renderer.render(scene, camera); W.renders++; showTag();
  });
  const endDrag = () => { if (drag.on) { drag.on = false; drag.v = clamp(drag.v, -120, 120); canvas.style.cursor = ""; kick(); } down = null; };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("click", (e) => {
    if (moved) { moved = false; return; }
    const p = pickAt(e.clientX, e.clientY);
    // A page listening for world:pick may take the choice itself (preventDefault) instead of the state page opening.
    if (st.view === "your-state") { if (p) { const nm = dots.states[p.id]; if (pages[nm] && pick({ state: nm })) location.href = `/rules/${pages[nm].slug}/`; } return; }
    if (!p) { if (st.view !== "clinic") setView("clinic"); return; }
    if (p.kind === "obj") {
      // A mouse click follows the link; on touch the first tap lifts and names the object, the second follows it.
      if (lastType === "mouse" || tapSel === p.id) { location.href = p.o.el.href; return; }
      tapSel = p.id; point(p); return;
    }
    const room = p.kind === "room" ? p.r : M.ROOMS.find((r) => r.id === p.f.room);
    pick({ view: room.key, fig: p.kind === "fig" ? p.f.role : null });
    point(null);
    pressRoom(room.id, () => setView(room.key));
  });

  // The panels drive the scene too: hover or focus a link and its room, object, person or state lifts.
  const fromPanel = (el, on) => {
    const pin = el.closest("[data-pin]"), fig = el.closest("[data-fig]"), state = el.closest("[data-state]"), room = el.closest("[data-room]");
    const pinDef = pin && model.pins.find((p) => p.key === pin.dataset.pin);
    const pinIn = pinDef && ROOM_ID[st.view] === pinDef.room;
    if (state) {
      const s = dots.states.indexOf(state.dataset.state);
      if (st.view !== "your-state") return;
      setLift(lifts.S, on ? s : -1); moveHome(on ? s : -1);
      panelTag = on && s >= 0 ? stateTag(s) : null;
    } else if (pinIn) {
      const o = objBoxes.find((b) => b.def === pinDef);
      setLift(lifts.O, on ? o.id : -1);
      for (const q of pins) q.el.classList.toggle("is-hot", on && q.def === pinDef);
      lead(on ? pinDef : null);
      panelTag = null;
    } else if (fig) {
      const f = figBoxes.find((b) => b.role === fig.dataset.fig.split(" ")[0]);
      setLift(lifts.O, on && f ? f.obj + 1 : -1);
      panelTag = on && f && ROLE_TAG[f.role] ? { at: [f.head[0], f.head[1] + 0.9, f.head[2]], text: ROLE_TAG[f.role] } : null;
    } else if (room) {
      if (ROOM_ID[st.view] === +room.dataset.room) return;
      setLift(lifts.A, on ? +room.dataset.room : -1);
      const r = roomBoxes.find((b) => b.id === +room.dataset.room);
      panelTag = on && r ? { at: r.top, text: r.label } : null;
    } else return;
    if (!pointed) tagged = panelTag;
    kick();
  };
  for (const el of box.querySelectorAll(".w-panel a")) {
    el.addEventListener("mouseenter", () => fromPanel(el, true));
    el.addEventListener("mouseleave", () => fromPanel(el, false));
    el.addEventListener("focus", () => fromPanel(el, true));
    el.addEventListener("blur", () => fromPanel(el, false));
  }
  // The lead: when a pin or its row in the card is pointed at or focused, a thin stepped line of small squares draws
  // from the object to the edge of the stage nearest the card, tying the thing in the model to the link.
  const leadEl = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  leadEl.setAttribute("class", "w-lead");
  leadEl.setAttribute("aria-hidden", "true");
  pinLayer.prepend(leadEl);
  const cardsEl = box.querySelector(".w-cards");
  let leadDef = null;
  const lead = (def) => {
    if (def === leadDef) return;
    leadDef = def;
    leadEl.replaceChildren();
    leadEl.classList.remove("is-on");
    if (!def || ROOM_ID[st.view] !== def.room || st.camFrom) return;
    const o = model.objs[def.obj].box;
    v3.set((o[0] + o[3]) / 2, (o[1] + o[4]) / 2, (o[2] + o[5]) / 2).project(camera);
    const x = Math.round((v3.x * 0.5 + 0.5) * SW), y = Math.round((-v3.y * 0.5 + 0.5) * SH);
    const sr = stage.getBoundingClientRect(), cr = cardsEl.getBoundingClientRect();
    const left = cr.right <= sr.left + 1;
    leadEl.setAttribute("width", SW); leadEl.setAttribute("height", SH); leadEl.setAttribute("viewBox", `0 0 ${SW} ${SH}`);
    const pts = [];
    if (left) for (let px = x - 8; px >= 2; px -= 7) pts.push([px, y]);
    else for (let py = y + 8; py <= SH - 5; py += 7) pts.push([x, py]);
    pts.forEach(([px, py], i) => {
      const r = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      r.setAttribute("x", px - 1.5); r.setAttribute("y", py - 1.5); r.setAttribute("width", 3); r.setAttribute("height", 3);
      r.style.setProperty("--i", i);
      leadEl.append(r);
    });
    // The object end is a slightly larger square.
    const r = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    r.setAttribute("x", x - 2.5); r.setAttribute("y", y - 2.5); r.setAttribute("width", 5); r.setAttribute("height", 5); r.setAttribute("class", "w-lead-end");
    leadEl.prepend(r);
    leadEl.style.setProperty("--n", pts.length);
    leadEl.classList.add("is-on");
  };
  leadOff = () => lead(null);
  W.lead = () => leadEl.querySelectorAll("rect").length;
  // A pin pointed at or focused lifts its object too.
  for (const q of pins) {
    const o = objBoxes.find((b) => b.def === q.def);
    const on = (v) => { setLift(lifts.O, v ? o.id : -1); q.el.classList.toggle("is-hot", v); lead(v ? q.def : null); };
    q.el.addEventListener("mouseenter", () => on(true)); q.el.addEventListener("mouseleave", () => on(false));
    q.el.addEventListener("focus", () => on(true)); q.el.addEventListener("blur", () => on(false));
  }
  const sel = box.querySelector("#w-state");
  if (sel) sel.addEventListener("change", () => { const nm = sel.selectedOptions[0] && sel.selectedOptions[0].textContent; const s = dots.states.indexOf(nm); if (s >= 0) { setLift(lifts.S, s); moveHome(s); panelTag = stateTag(s); tagged = panelTag; kick(); } });
  for (const a of box.querySelectorAll("[data-state]")) if (pages[a.dataset.state] && pages[a.dataset.state].r) a.classList.add("is-rec");

  ui.onSelect = (name, how) => setView(name, how);

  // ---------- resize, visibility, context loss, page hide ----------
  let rz = 0;
  new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => { measure(); kick(); }, 100); }).observe(stage);
  new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; kick(); }).observe(stage);
  document.addEventListener("visibilitychange", kick);
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); dead = true; fail("context lost"); });
  addEventListener("pagehide", (e) => {
    dead = true;
    cancelAnimationFrame(raf); raf = 0;
    geo.dispose(); mat.dispose(); shadow.geometry.dispose(); shadow.material.dispose(); renderer.dispose();
    if (e.persisted) addEventListener("pageshow", () => location.reload(), { once: true });
  });

  // ---------- go ----------
  try { await renderer.compileAsync(scene, camera); } catch (e) { renderer.compile(scene, camera); }
  mark("compiled");
  await yieldNow();
  W.drawCalls = 2;
  const start = ui.current();
  if (start !== "clinic") { st.view = start; W.view = start; st.cam = { ...views[start], t: views[start].t.slice() }; const r = ROOM_ID[start]; if (r) { st.focus = { a: 0, b: r, k: 1, t0: 0, fade0: 1, fade1: 1 }; life[r - 1] = now() + 900; } if (start === "your-state") st.morph = { v: 1, from: 1, to: 1, t0: 0 }; }
  // Test hook: hold the clock from the first live frame (set window.__worldHold before the page runs).
  if (window.__worldHold) { W.frozen = true; simT = performance.now(); }
  st.build0 = now();
  last = now();
  // Over the poster the live canvas is shown at once (it draws the same picture); the poster then fades off it and
  // the model wakes. Without a poster (?build) the canvas fades in and the clinic assembles.
  st.wake0 = W.poster && !still && start === "clinic" ? now() : -1;
  W.replayWake = () => { st.wake0 = now(); W.built = false; kick(); };
  // world:go from the page: go to a view and, on the map, lift the chosen state and keep it lifted; in a room, fig (a
  // person's role: front-desk, injector, manager, owner) steps that person up and names them, as pointing at them does.
  drive.run = (d) => {
    const s = typeof d.state === "string" ? dots.states.indexOf(d.state) : -1;
    pinS = -1;
    setView(d.view || "clinic");
    if (st.view === "your-state" && s >= 0) { pinS = s; setLift(lifts.S, s); moveHome(s); panelTag = tagged = stateTag(s); kick(); }
    const f = d.fig && st.view !== "your-state" ? figBoxes.find((b) => b.role === d.fig) : null;
    if (f && ROLE_TAG[f.role]) { setLift(lifts.O, f.obj + 1); panelTag = tagged = { at: [f.head[0], f.head[1] + 0.9, f.head[2]], text: ROLE_TAG[f.role] }; kick(); }
  };
  if (W.poster) canvas.style.transition = "none";
  loop();
  root.classList.add("w-on");
  if (still) { W.built = true; root.classList.add("w-built"); }
  mark("first frame");
  W.ready = true;
  kick();
  if (drive.want) drive.run(drive.want);
}

// ---------- the tabs and the card: they work as soon as the page runs, before the scene is ready ----------
function setupUI() {
  // A page without the explorer's tabs and cards (it drives the scene with world:go): the view is only remembered.
  if (!box.querySelector(".w-tabs ol")) { let cur = "clinic"; return { onSelect: null, current: () => cur, select(name) { cur = name; } }; }
  const tabs = [...box.querySelectorAll(".w-tabs a[data-view]")];
  const panels = new Map([...box.querySelectorAll(".w-panel")].map((p) => [p.id, p]));
  const list = box.querySelector(".w-tabs ol");
  const still = W.mode === "still";
  list.setAttribute("role", "tablist");
  list.setAttribute("aria-label", "Rooms");
  for (const li of list.children) li.setAttribute("role", "presentation");
  for (const a of tabs) {
    const p = panels.get(a.dataset.view);
    a.setAttribute("role", "tab");
    a.id = "tab-" + a.dataset.view;
    a.setAttribute("aria-controls", p.id);
    p.setAttribute("role", "tabpanel");
    p.setAttribute("aria-labelledby", a.id);
  }
  let cur = "clinic", swapT = 0, inT = 0;
  // The travelling selection: one fill that slides to the chosen tab.
  const ind = document.createElement("li");
  ind.className = "w-tabs-ind is-still";
  ind.setAttribute("aria-hidden", "true");
  ind.setAttribute("role", "none");
  list.prepend(ind);
  box.querySelector(".w-tabs").classList.add("has-ind");
  const placeInd = () => {
    const t = tabs.find((a) => a.dataset.view === cur);
    if (!t) return;
    ind.style.width = t.offsetWidth + "px"; ind.style.height = t.offsetHeight + "px";
    const li = t.parentElement;
    ind.style.transform = `translate(${li.offsetLeft + t.offsetLeft}px, ${li.offsetTop + t.offsetTop}px)`;
  };
  new ResizeObserver(() => { ind.classList.add("is-still"); placeInd(); requestAnimationFrame(() => requestAnimationFrame(() => !still && ind.classList.remove("is-still"))); }).observe(list);
  const fromHash = () => { const h = decodeURIComponent(location.hash.slice(1)); return panels.has(h) ? h : null; };
  const ui = {
    onSelect: null,
    current: () => cur,
    select(name, how = {}) {
      for (const a of tabs) {
        const on = a.dataset.view === name;
        a.setAttribute("aria-selected", on ? "true" : "false");
        a.tabIndex = on ? 0 : -1;
      }
      const t = tabs.find((a) => a.dataset.view === name);
      if (how.focus && t) t.focus({ preventScroll: true });
      // Keep the chosen chip in view inside the row (phones), without moving the page.
      if (t && list.scrollWidth > list.clientWidth + 1) {
        const want = t.offsetLeft - (list.clientWidth - t.offsetWidth) / 2;
        list.scrollTo({ left: Math.max(0, want), behavior: still ? "auto" : "smooth" });
      }
      if (name === cur) { placeInd(); return; }
      const out = panels.get(cur), inn = panels.get(name);
      cur = name;
      placeInd();
      clearTimeout(swapT);
      for (const p of panels.values()) if (p !== out && p !== inn) { p.classList.remove("is-on", "is-in", "is-out"); }
      // Text out first, then the new text in, in place: the page does not move. A panel that was on its way out and is
      // chosen again loses its exit state, and the entry state is dropped once it has played, so no panel can be left
      // hidden by a class from an earlier switch (A, B, A inside the swap used to leave A marked as leaving).
      inn.classList.remove("is-out");
      const show = () => {
        if (out && out !== inn) out.classList.remove("is-on", "is-out", "is-in");
        inn.classList.remove("is-out");
        inn.classList.add("is-on", "is-in");
        clearTimeout(inT);
        inT = setTimeout(() => inn.classList.remove("is-in"), 400);
      };
      if (still || !out || !out.classList.contains("is-on")) show();
      else { out.classList.add("is-out"); swapT = setTimeout(show, 120); }
    },
  };
  const choose = (name, how) => { if (ui.onSelect) ui.onSelect(name, how); else ui.select(name, how); W.view = name; };
  for (const a of tabs) a.addEventListener("click", (e) => { if (W.mode === "off") return; e.preventDefault(); choose(a.dataset.view, {}); });
  list.addEventListener("keydown", (e) => {
    if (W.mode === "off") return;
    const i = tabs.findIndex((a) => a.dataset.view === cur);
    let j = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") j = (i + 1) % tabs.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") j = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") j = 0;
    else if (e.key === "End") j = tabs.length - 1;
    if (j < 0) return;
    e.preventDefault();
    choose(tabs[j].dataset.view, { focus: true });
  });
  // On wide screens the list of states starts folded beside the map; on phones it stays open.
  const more = box.querySelector(".w-more");
  if (more) { const mq = matchMedia("(min-width: 900px) and (min-aspect-ratio: 4/5)"); const fit = () => { more.open = !mq.matches; }; fit(); if (mq.addEventListener) mq.addEventListener("change", fit); }
  const h = fromHash();
  ui.select(h || "clinic");
  if (h) W.view = h;
  return ui;
}
