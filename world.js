// /lab/clinic/: the clinic, built from pixels. A scroll-driven scene of cubes (one instanced draw call) that tells the
// site's story in beats and doubles as its map. The page is complete without it: the canvas is aria-hidden, every
// thing in it has a real link in the panels, and the inline script in the page picks the mode before first paint:
//   live  the tall scrolling tour      still  reduced motion or save-data: one finished picture per beat
//   off   no WebGL or no modules: the panels as a normal page
const root = document.documentElement;
const run = document.querySelector(".w-run");
const stage = run && run.querySelector(".w-stage");
const canvas = stage && stage.querySelector("canvas");
const W = (window.__world = { mode: root.dataset.world || "off", beat: 0, t: 0, frames: 0, renders: 0, instances: 0, drawCalls: 0, idle: true, ready: false, longTasks: [], setup: {} });

try {
  new PerformanceObserver((l) => { for (const e of l.getEntries()) W.longTasks.push(Math.round(e.duration)); }).observe({ type: "longtask", buffered: true });
} catch (e) {}

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const ease = (x) => 1 - Math.pow(1 - clamp(x), 3);
const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
const yieldNow = () => new Promise((r) => setTimeout(r, 0));
const fail = (why) => { W.error = String(why && why.message ? why.message : why); root.dataset.world = W.mode = "off"; stage && (stage.hidden = true); };

if (run && (W.mode === "live" || W.mode === "still")) {
  const go = () => main().catch(fail);
  if (document.readyState === "complete") requestAnimationFrame(() => setTimeout(go, 0));
  else addEventListener("load", () => requestAnimationFrame(() => setTimeout(go, 0)), { once: true });
}

async function main() {
  const T0 = performance.now();
  const mark = (k) => { W.setup[k] = Math.round(performance.now() - T0); };
  const [THREE, M, dots, pages] = await Promise.all([
    import("/three.module.min.js?v=2992ecd7"),
    import("/world-clinic.js?v=3ddff1ce"),
    fetch("/us-dots.json?v=02543ed1").then((r) => r.json()),
    fetch("/states.json").then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
  ]);
  mark("loaded");
  await frame();

  const still = W.mode === "still";
  const phone = matchMedia("(max-width: 699px)").matches;
  const stacked = matchMedia("(max-width: 699px), (max-aspect-ratio: 4/5)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  // Small or low-power devices: fewer cubes and no parallax. A short CPU check stands in for a benchmark.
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
  const cubes = model.cubes;
  const CENTER = [12.5, 0, 10.5];

  // ---------- build order: slab, floor, walls row by row, furniture object by object, then people ----------
  const SEED = [7, 21];
  const dist2 = (c) => Math.hypot(c.x - SEED[0], c.z - SEED[1]);
  const maxD = Math.max(...cubes.map(dist2));
  const furn = model.objs.filter((o) => o.phase === 3);
  const furnSlot = new Map(furn.map((o, i) => [o.i, i]));
  for (const c of cubes) {
    const d = dist2(c) / maxD;
    let delay;
    if (c.phase === 0) delay = 0.0 + 0.13 * d;
    else if (c.phase === 1) delay = 0.09 + 0.15 * d;
    else if (c.phase === 2) delay = 0.22 + 0.26 * ((c.y - 1) / 8) + 0.07 * d;
    else if (c.phase === 3) { const s = furnSlot.get(c.obj) / furn.length; delay = 0.5 + 0.3 * s + 0.035 * clamp((c.y - 1) / 6) + 0.01 * d; }
    else delay = 0.8 + 0.06 * ((c.fig % 7) / 7) + 0.012 * (c.y - 1);
    c.delay = Math.min(0.9, delay);
    // A soft, per-cube occlusion on top faces: cubes with neighbours standing one row up get a step darker.
    let n = 0;
    const yi = Math.round(c.y), xi = Math.round(c.x), zi = Math.round(c.z);
    if (Number.isInteger(c.x) && Number.isInteger(c.z)) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (model.has(xi + dx, yi + 1, zi + dz)) n++;
    c.ao = Math.min(0.14, n * 0.045);
  }
  cubes.sort((a, b) => a.delay - b.delay);

  // ---------- the map: the site's own dots, resampled to a square grid of cubes ----------
  const S = dots.states.length;
  const pitch = low ? 28 : phone ? 26 : 19;
  const MAPW = 42;
  const sc = MAPW / 1950;
  const cs = pitch * sc;
  const bucket = new Map();
  const N0 = dots.p.length / 3;
  for (let i = 0; i < N0; i++) {
    const x = dots.p[i * 3], y = dots.p[i * 3 + 1];
    const k = Math.floor(x / 25) + "," + Math.floor(y / 25);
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
  const rec = dots.states.map((n) => (pages[n] && pages[n].r ? 1 : 0));
  const mapCells = [];
  const mapGrid = new Map();
  const rad = Math.max(13, pitch * 0.62);
  for (let gx = Math.floor(-1000 / pitch) - 1; gx <= Math.ceil(950 / pitch) + 1; gx++) {
    for (let gy = Math.floor(-610 / pitch) - 1; gy <= Math.ceil(590 / pitch) + 1; gy++) {
      const d = near(gx * pitch, gy * pitch, rad);
      if (d < 0) continue;
      const s = dots.p[d * 3 + 2];
      mapGrid.set(gx + "," + gy, s);
      mapCells.push({ gx, gy, s });
    }
  }
  await yieldNow();
  const mapX = (gx) => CENTER[0] + gx * pitch * sc + 1.2;
  const mapZ = (gy) => CENTER[2] - gy * pitch * sc + 1.6;
  const MAP_Y = -1.5;
  const stateCells = Array.from({ length: S }, () => []);
  for (const c of mapCells) stateCells[c.s].push(c);
  const stateHome = stateCells.map((cells) => {
    if (!cells.length) return null;
    const mx = cells.reduce((a, c) => a + c.gx, 0) / cells.length, my = cells.reduce((a, c) => a + c.gy, 0) / cells.length;
    let best = cells[0], bd = Infinity;
    for (const c of cells) { const q = (c.gx - mx) ** 2 + (c.gy - my) ** 2; if (q < bd) { bd = q; best = c; } }
    return best;
  });
  const mapBounds = mapCells.reduce((b, c) => [Math.min(b[0], mapX(c.gx)), Math.max(b[1], mapX(c.gx)), Math.min(b[2], mapZ(c.gy)), Math.max(b[3], mapZ(c.gy))], [1e9, -1e9, 1e9, -1e9]);
  const HOME0 = (() => { const k = [...mapCells].sort((a, b) => Math.hypot(mapX(a.gx) - CENTER[0], mapZ(a.gy) - CENTER[2]) - Math.hypot(mapX(b.gx) - CENTER[0], mapZ(b.gy) - CENTER[2]))[0]; return k; })();
  const stepH = (s) => (rec[s] ? 1.7 : 1);
  const homeAt = (cell, lift = 0) => [mapX(cell.gx), MAP_Y + cs * stepH(cell.s) + lift * cs + cs * 1.15, mapZ(cell.gy)];

  // ---------- the field: the flat blue pixel field the tour starts from ----------
  const dpr = Math.min(devicePixelRatio || 1, phone || low ? 1.5 : 2);
  let SW = stage.clientWidth || innerWidth, SH = stage.clientHeight || innerHeight;
  // About 5,500 field pixels at most, so a large screen gets larger pixels, not more cubes.
  const cellPx = Math.max(low ? 20 : phone ? 11 : 14, Math.sqrt((SW * SH) / (low ? 3000 : 5500)));
  const H0 = Math.max(34, SH / cellPx);
  const hash = (x, y) => { let h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };

  const buildField = (aspect) => {
    const Wf = H0 * aspect;
    const x0 = Math.floor(CENTER[0] - Wf / 2) - 1, x1 = Math.ceil(CENTER[0] + Wf / 2) + 1;
    const zTop = CENTER[2] - H0 / 2, zBot = CENTER[2] + H0 / 2;
    const deep = col(P.deep), brand = col(P.brand), light = col(P.light);
    const cells = [];
    const need = cubes.length;
    let zStart = Math.floor(zTop) - 1;
    const rows = () => { const out = []; for (let z = zStart; z <= Math.ceil(zBot); z++) for (let x = x0; x <= x1; x++) out.push([x, z]); return out; };
    let list = rows();
    for (const [x, z] of list) {
      const v = (z - zTop) / H0;
      const wave = 0.03 * Math.sin(x * 0.21 + 1.3) + 0.018 * Math.sin(x * 0.63 + 0.4);
      const edge = 0.83 + wave;
      const cover = clamp((edge + 0.13 - v) / 0.13);
      if (v > edge && hash(x, z) > cover * cover * 1.05) continue;
      const g = clamp(v / 0.62);
      const c0 = [mix(deep[0], brand[0], g), mix(deep[1], brand[1], g), mix(deep[2], brand[2], g)];
      const l = sstep(edge - 0.08, edge + 0.13, v) * 0.85;
      const n = (hash(x * 3.1, z * 1.7) - 0.5) * 0.035;
      cells.push({ x, z, f: [clamp(mix(c0[0], light[0], l) + n), clamp(mix(c0[1], light[1], l) + n), clamp(mix(c0[2], light[2], l) + n)], v, sc: v > edge - 0.03 ? 0.84 : 0.985 });
    }
    // Not enough pixels on screen for the whole clinic (a phone): more rows wait above the top edge, off screen.
    while (cells.length < need * 1.08) {
      zStart -= 1;
      for (let x = x0; x <= x1; x++) cells.push({ x, z: zStart, f: deep.slice(), v: (zStart - zTop) / H0, sc: 0.985 });
    }
    return { cells, x0, x1, zTop, zBot, aspect };
  };

  // Each cube of the clinic takes the nearest free pixel of the field, in build order: the slab rises straight up out
  // of the field, and the later the cube, the further out its pixel. Pixels left over sink away.
  const assign = async (field) => {
    const free = new Map();
    for (const [i, c] of field.cells.entries()) free.set(c.x + "," + c.z, i);
    const taken = new Int32Array(cubes.length);
    let t0 = performance.now();
    for (let k = 0; k < cubes.length; k++) {
      const c = cubes[k];
      // The pixel each cube rises from: its place on the plan, spread out over the field and turned a little for each
      // row up, so a wall comes from a band of pixels around the building rather than a pile in one spot.
      const a = c.phase < 2 ? 0 : 0.42 * c.y + (c.phase - 2) * 0.9;
      const dx0 = c.x - CENTER[0], dz0 = c.z - CENTER[2];
      const k2 = c.phase < 2 ? 1 : 1.12 + 0.05 * c.y;
      const cx = Math.round(CENTER[0] + (dx0 * Math.cos(a) - dz0 * Math.sin(a)) * k2), cz = Math.round(CENTER[2] + (dx0 * Math.sin(a) + dz0 * Math.cos(a)) * k2);
      let found = -1;
      for (let r = 0; r < 200 && found < 0; r++) {
        let bd = Infinity;
        for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const i = free.get(cx + dx + "," + (cz + dz));
          if (i === undefined) continue;
          const q = dx * dx + dz * dz;
          if (q < bd) { bd = q; found = i; }
        }
      }
      free.delete(field.cells[found].x + "," + field.cells[found].z);
      taken[k] = found;
      if (performance.now() - t0 > 8) { await yieldNow(); t0 = performance.now(); }
    }
    return { taken, rest: [...free.values()] };
  };

  // ---------- instance data ----------
  const PALE = [0.94, 0.955, 0.985];
  let geo, mesh, mat, shadow, fieldInfo;
  const homeCols = { top: col(P.deep), side: col(P.white) };
  const HOME_SIZE = 2.3;
  const figBoxes = [], roomBoxes = [];

  const buildInstances = async () => {
    const aspect = SW / SH;
    const field = buildField(aspect * 1.04);
    fieldInfo = field;
    const { taken, rest } = await assign(field);
    const N = cubes.length + rest.length + mapCells.length;
    const A = { aP0: new Float32Array(N * 3), aP1: new Float32Array(N * 3), aF: new Float32Array(N * 3), aTop: new Float32Array(N * 3), aSide: new Float32Array(N * 3), aM: new Float32Array(N * 4), aN: new Float32Array(N * 4) };
    let i = 0;
    const set = (p0, p1, f, top, side, m, n) => {
      A.aP0.set(p0, i * 3); A.aP1.set(p1, i * 3); A.aF.set(f, i * 3); A.aTop.set(top, i * 3); A.aSide.set(side, i * 3); A.aM.set(m, i * 4); A.aN.set(n, i * 4); i++;
    };
    const maxR = Math.max(...rest.map((r) => Math.hypot(field.cells[r].x - CENTER[0], field.cells[r].z - CENTER[2])), 1);
    for (let k = 0; k < cubes.length; k++) {
      const c = cubes[k], f = field.cells[taken[k]];
      set([f.x, -1, f.z], [c.x, c.y, c.z], f.f, col(c.top), col(c.side), [c.room, c.delay, 1, c.ao], [c.phase, c.fig, f.sc, c.mask]);
    }
    for (const r of rest) {
      const f = field.cells[r];
      const d = Math.hypot(f.x - CENTER[0], f.z - CENTER[2]) / maxR;
      set([f.x, -1, f.z], [f.x, -1, f.z], f.f, f.f, f.f, [0, 0.02 + 0.2 * hash(f.x * 1.3, f.z * 0.7) + 0.08 * (1 - d), 0, 0], [0, 0, f.sc, 0]);
    }
    const mx = Math.max(...mapCells.map((c) => Math.hypot(mapX(c.gx) - CENTER[0], mapZ(c.gy) - CENTER[2])));
    const on = { top: col(P.brand), side: col(P.brand) }, off = { top: [0.83, 0.855, 0.9], side: [0.83, 0.855, 0.9] };
    for (const c of mapCells) {
      const x = mapX(c.gx), z = mapZ(c.gy), h = stepH(c.s);
      const d = Math.hypot(x - CENTER[0], z - CENTER[2]) / mx;
      const k = rec[c.s] ? on : off;
      set([x, MAP_Y - 2, z], [x, MAP_Y + (cs * h) / 2, z], k.top, k.top, k.side, [0, 0.04 + 0.6 * d + 0.06 * hash(c.gx, c.gy), 2, 0], [c.s, 0, h, 0]);
    }
    if (!geo) {
      const box = new THREE.BoxGeometry(1, 1, 1);
      geo = new THREE.InstancedBufferGeometry();
      geo.index = box.index;
      geo.setAttribute("position", box.getAttribute("position"));
      geo.setAttribute("normal", box.getAttribute("normal"));
    }
    for (const [k, v] of Object.entries(A)) geo.setAttribute(k, new THREE.InstancedBufferAttribute(v, k === "aM" || k === "aN" ? 4 : 3));
    geo.instanceCount = N;
    W.instances = N;
    W.counts = { clinic: cubes.length, field: rest.length, map: mapCells.length };
  };

  // Hit boxes for the pointer: each person, and each room's floor area.
  for (const f of model.figs) {
    const cs2 = cubes.filter((c) => c.fig === f.id);
    const b = cs2.reduce((b, c) => [Math.min(b[0], c.x - 0.5), Math.min(b[1], c.y - 0.5), Math.min(b[2], c.z - 0.5), Math.max(b[3], c.x + 0.5), Math.max(b[4], c.y + 0.5), Math.max(b[5], c.z + 0.5)], [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]);
    figBoxes.push({ id: f.id, role: f.role, room: f.room, box: new THREE.Box3(new THREE.Vector3(b[0] - 0.2, b[1], b[2] - 0.2), new THREE.Vector3(b[3] + 0.2, b[4] + 1, b[5] + 0.2)), head: f.head });
  }
  for (const r of M.ROOMS) roomBoxes.push({ id: r.id, key: r.key, label: r.label, box: new THREE.Box3(new THREE.Vector3(r.x0 - 0.5, -0.5, r.z0 - 0.5), new THREE.Vector3(r.x1 + 0.5, 4.5, r.z1 + 0.5)), top: [(r.x0 + r.x1) / 2, 5.5, (r.z0 + r.z1) / 2] });

  await buildInstances();
  mark("built");
  await yieldNow();

  // ---------- material: flat faces, a cool shade on the sides, a hairline at each cube edge ----------
  const U = {
    uBuild: { value: 0 }, uFocusA: { value: 0 }, uFocusB: { value: 0 }, uFocusK: { value: 0 }, uFade: { value: 0 },
    uLiftA: { value: new THREE.Vector4(-1, 0, -1, 0) }, uLiftF: { value: new THREE.Vector4(-1, 0, -1, 0) }, uLiftS: { value: new THREE.Vector4(-1, 0, -1, 0) },
    uShrink: { value: 0 }, uMap: { value: 0 }, uCS: { value: cs }, uCenter: { value: new THREE.Vector3(CENTER[0], 0, CENTER[2]) },
    uHome: { value: new THREE.Vector3(...homeAt(HOME0)) }, uHomeSize: { value: cs * HOME_SIZE }, uPale: { value: new THREE.Vector3(...PALE) },
    uHomeTop: { value: new THREE.Vector3(...homeCols.top) }, uHomeSide: { value: new THREE.Vector3(...homeCols.side) }, uDeep: { value: new THREE.Vector3(...col(P.deep)) },
  };
  mat = new THREE.ShaderMaterial({
    uniforms: U,
    extensions: { derivatives: true },
    vertexShader: /* glsl */ `
      attribute vec3 aP0, aP1, aF, aTop, aSide; attribute vec4 aM, aN;
      uniform float uBuild, uFocusA, uFocusB, uFocusK, uFade, uShrink, uMap, uCS, uHomeSize;
      uniform vec4 uLiftA, uLiftF, uLiftS; uniform vec3 uCenter, uHome, uPale, uHomeTop, uHomeSide, uDeep;
      varying vec3 vTop, vSide, vN, vL; varying float vAO, vY, vK, vFade;
      float ease(float x){ x = clamp(x, 0.0, 1.0); return 1.0 - (1.0 - x)*(1.0 - x)*(1.0 - x); }
      float focusOf(float r){ return r < 0.5 ? 0.0 : (abs(r - uFocusA) < 0.5 ? 1.0 - uFocusK : 0.0) + (abs(r - uFocusB) < 0.5 ? uFocusK : 0.0); }
      float lift(vec4 l, float id){ return (abs(id - l.x) < 0.5 ? l.y : 0.0) + (abs(id - l.z) < 0.5 ? l.w : 0.0); }
      void main(){
        float kind = aM.z; vec3 p; vec3 s = vec3(0.92); vec3 top = aTop, side = aSide; vAO = aM.w; vK = kind; vFade = 0.0;
        if (kind < 0.5) {
          float e = ease((uBuild - aM.y)/0.08);
          p = aP0 - vec3(0.0, e*0.4, 0.0); s = vec3(aN.z*(1.0 - e)); top = aF; side = aF;
        } else if (kind < 1.5) {
          float e = ease((uBuild - aM.y)/0.1);
          float wait = mix(aN.z, 0.56, smoothstep(0.04, 0.2, uBuild)*(1.0 - step(aN.x, 0.5)));
          s = vec3(mix(wait, 0.92, smoothstep(0.0, 0.3, e)));
          float d = length(aP1.xz - aP0.xz);
          p = mix(aP0, aP1, e);
          p.y += sin(3.14159*e)*(0.5 + min(0.16*d, 5.0));
          float cm = smoothstep(0.1, 0.8, e);
          top = mix(aF, aTop, cm); side = mix(aF, aSide, cm); vAO *= cm;
          float r = aM.x;
          float rf = focusOf(r);
          if (aN.x > 1.5 && aN.x < 2.5) for (int b = 0; b < 4; b++) if (mod(floor(aN.w/pow(2.0, float(b))), 2.0) > 0.5) rf = max(rf, focusOf(float(b + 1)));
          float fade = uFade*(1.0 - rf);
          if (aN.x < 0.5) fade *= 0.3;
          // Rooms out of focus put their furniture and people away, cube by cube in build order; the plan stays.
          float hide = aN.x > 2.5 && r > 0.5 ? clamp(fade*1.5 - (aM.y - 0.5)/0.42*0.5, 0.0, 1.0) : 0.0;
          hide = hide*hide*(3.0 - 2.0*hide);
          s *= 1.0 - hide; p.y -= hide*0.46;
          top = mix(top, mix(top, uPale, 0.88), fade); side = mix(side, mix(side, uPale, 0.88), fade); vFade = fade;
          float up = aN.y > 0.5 ? lift(uLiftF, aN.y) : (aN.x > 2.5 ? lift(uLiftA, r) : 0.0);
          p.y += up;
          float sh = ease(uShrink);
          float f = mix(1.0, 0.045, sh);
          vec3 c = mix(uCenter, uHome, smoothstep(0.35, 1.0, uShrink));
          p = c + (p - uCenter)*f; s *= f;
          float mg = smoothstep(0.82, 1.0, uShrink);
          p = mix(p, uHome, mg); s = mix(s, vec3(uHomeSize), mg);
          top = mix(top, uHomeTop, mg); side = mix(side, uHomeSide, mg); vAO *= 1.0 - mg;
        } else {
          float e = ease((uMap - aM.y)/0.3);
          float up = lift(uLiftS, aN.x);
          p = mix(aP0, aP1, e); p.y += up*uCS;
          s = vec3(uCS*0.9, uCS*aN.z - uCS*0.1, uCS*0.9)*e;
          top = mix(top, uDeep, min(up, 1.0)); side = mix(side, uDeep, min(up, 1.0)*0.85);
        }
        vTop = top; vSide = side; vN = normal; vL = position;
        vec4 w = vec4(p + position*s, 1.0);
        vY = w.y;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vTop, vSide, vN, vL; varying float vAO, vY, vK, vFade;
      void main(){
        vec3 c;
        if (vN.y > 0.5) c = vTop*(1.0 - vAO);
        else if (vN.y < -0.5) c = vSide*0.7;
        else {
          vec3 lit = vN.x > 0.5 ? vec3(0.925, 0.94, 0.985) : vN.z > 0.5 ? vec3(0.82, 0.85, 0.94) : vec3(0.78, 0.81, 0.91);
          c = vSide*mix(lit, vec3(0.955, 0.962, 0.985), vFade*0.7);
          if (vK > 0.5 && vK < 1.5) c *= mix(0.9, 1.0, clamp((vY + 0.2)/2.6, 0.0, 1.0));
        }
        vec2 uv = abs(vN.y) > 0.5 ? vL.xz : abs(vN.x) > 0.5 ? vL.zy : vL.xy;
        vec2 d = 0.5 - abs(uv);
        vec2 fw = max(fwidth(uv), vec2(1e-4));
        float line = 1.0 - clamp(min(d.x/fw.x, d.y/fw.y) - 0.5, 0.0, 1.0);
        float k = 0.075*clamp(1.0 - max(fw.x, fw.y)*7.0, 0.0, 1.0)*(1.0 - vFade*0.75);
        c *= 1.0 - line*k;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;

  // A soft contact shadow under the building: one plane, its alpha a blurred rectangle. No shadow maps.
  const shU = { uRect: { value: new THREE.Vector4(-1.5, -1.5, 26.5, 22.5) }, uK: { value: 0 } };
  shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: shU, transparent: true, depthWrite: false,
    vertexShader: "varying vec2 vW; void main(){ vec4 w = modelMatrix*vec4(position, 1.0); vW = w.xz; gl_Position = projectionMatrix*viewMatrix*w; }",
    fragmentShader: /* glsl */ `uniform vec4 uRect; uniform float uK; varying vec2 vW;
      void main(){ vec2 c = (uRect.xy + uRect.zw)*0.5 + vec2(0.9, 1.2); vec2 h = (uRect.zw - uRect.xy)*0.5; vec2 q = abs(vW - c) - h; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
        float sz = max(h.x, h.y)*0.16; float a = 1.0 - smoothstep(-sz*0.4, sz, d); gl_FragColor = vec4(0.06, 0.13, 0.45, a*a*0.2*uK); }`,
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = -1;

  const scene = new THREE.Scene();
  scene.add(shadow, mesh);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2000);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: still ? document.createElement("canvas") : canvas, antialias: !low, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
  } catch (e) { fail(e); return; }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0xffffff, 1);
  mark("context");
  await yieldNow();

  // ---------- views ----------
  const navH = () => parseFloat(getComputedStyle(root).getPropertyValue("--nav-h")) || 64;
  let panelPx = 0, padBottom = 0;
  const measure = () => {
    SW = stage.clientWidth || SW; SH = stage.clientHeight || SH;
    const card = run.querySelector(".w-beat .w-card");
    panelPx = !stacked && card ? card.getBoundingClientRect().right + 24 : 0;
    padBottom = 0;
  };
  measure();
  const D2R = Math.PI / 180;
  const fitH = (r, el) => {
    const regionW = Math.max(200, SW - panelPx), regionH = SH - padBottom;
    return Math.max((2 * r) / (regionW / SH), (2 * r * 0.84 * SH) / regionH) * 1.06;
  };
  const viewOf = (b, still = false) => {
    if (b === 0) return { t: [CENTER[0], -1, CENTER[2]], H: H0, az: 0, el: 90, sx: 0, sy: 0 };
    let v;
    if (b === 6) {
      const w = mapBounds[1] - mapBounds[0] + cs * 2, dz = mapBounds[3] - mapBounds[2] + cs * 2;
      const el = 56;
      const regionW = still ? SW : Math.max(200, SW - panelPx), regionH = SH - padBottom;
      const H = Math.max((w * SH) / regionW, (dz * Math.sin(el * D2R) * SH) / regionH) * 1.08;
      v = { t: [(mapBounds[0] + mapBounds[1]) / 2, MAP_Y, (mapBounds[2] + mapBounds[3]) / 2], H, az: 0, el };
    } else {
      const V = M.VIEWS[b];
      v = { t: V.t, H: fitH(V.r * (stacked && b > 1 ? 0.8 : 1), V.el), az: V.az, el: V.el };
    }
    const px = still ? 0 : panelPx / 2;
    v.sx = (px * v.H) / SH;
    v.sy = ((padBottom / 2) * v.H) / SH;
    return v;
  };
  let views = [0, 1, 2, 3, 4, 5, 6].map((b) => viewOf(b));
  const lerpView = (a, b, k) => ({ t: [mix(a.t[0], b.t[0], k), mix(a.t[1], b.t[1], k), mix(a.t[2], b.t[2], k)], H: Math.exp(mix(Math.log(a.H), Math.log(b.H), k)), az: mix(a.az, b.az, k), el: mix(a.el, b.el, k), sx: mix(a.sx, b.sx, k), sy: mix(a.sy, b.sy, k) });
  const viewAt = (t) => {
    if (t <= 0) return views[0];
    if (t >= 6) return views[6];
    const i = Math.floor(t), f = t - i;
    if (i === 0) {
      const v = lerpView(views[0], views[1], sstep(0.05, 0.95, f));
      v.el = mix(90, views[1].el, ease(clamp((f - 0.04) / 0.7)));
      return v;
    }
    return lerpView(views[i], views[i + 1], sstep(0.1, 0.9, f));
  };

  const ROOM_AT = [0, 0, 1, 2, 3, 4, 0], FADE_AT = [0, 0, 1, 1, 1, 1, 0];
  const sceneAt = (t) => {
    const o = { build: clamp((t - 0.1) / 0.84), shrink: sstep(5.12, 5.72, t), map: clamp((t - 5.38) / 0.55) };
    if (t <= 1) { o.fa = 0; o.fb = 0; o.fk = 0; o.fade = 0; }
    else if (t >= 6) { o.fa = 0; o.fb = 0; o.fk = 0; o.fade = 0; }
    else {
      const i = Math.floor(t), f = t - i;
      const k = i === 5 ? sstep(0, 0.3, f) : sstep(0.1, 0.9, f);
      o.fa = ROOM_AT[i]; o.fb = ROOM_AT[i + 1]; o.fk = k; o.fade = mix(FADE_AT[i], FADE_AT[i + 1], k);
    }
    return o;
  };
  const applyScene = (o) => {
    U.uBuild.value = o.build; U.uShrink.value = o.shrink; U.uMap.value = o.map;
    U.uFocusA.value = o.fa; U.uFocusB.value = o.fb; U.uFocusK.value = o.fk; U.uFade.value = o.fade;
    const k = 1 - ease(o.shrink * 1.4);
    shU.uK.value = sstep(0.1, 0.5, o.build) * k;
  };
  const cam = { t: [0, 0, 0], H: 1, az: 0, el: 90, sx: 0, sy: 0 };
  const par = { x: 0, y: 0, tx: 0, ty: 0 };
  const placeCamera = (v) => {
    const az = (v.az + par.x) * D2R, el = Math.min(89.999, v.el + par.y) * D2R;
    const d = 400;
    camera.position.set(v.t[0] + d * Math.cos(el) * Math.sin(az), v.t[1] + d * Math.sin(el), v.t[2] + d * Math.cos(el) * Math.cos(az));
    camera.up.set(-Math.sin(az), 0, -Math.cos(az));
    camera.lookAt(v.t[0], v.t[1], v.t[2]);
    const a = SW / SH, h = v.H / 2;
    camera.left = -h * a - v.sx; camera.right = h * a - v.sx; camera.top = h - v.sy; camera.bottom = -h - v.sy;
    camera.updateProjectionMatrix();
  };
  const sizeRenderer = () => { renderer.setPixelRatio(dpr); renderer.setSize(SW, SH, false); };

  // Compile before the first frame, off the main thread where the browser can.
  sizeRenderer();
  applyScene(sceneAt(0));
  placeCamera(views[0]);
  try { await renderer.compileAsync(scene, camera); } catch (e) { renderer.compile(scene, camera); }
  mark("compiled");
  await yieldNow();
  W.drawCalls = 2;

  if (still) return stills();

  // ---------- live: scroll is the timeline ----------
  const beats = [...run.querySelectorAll("[data-beat]")];
  let anchors = [];
  const readAnchors = () => {
    const y0 = scrollY, nh = navH();
    const bar = document.querySelector(".w-rooms");
    const readTop = nh + (stacked ? SH : 0), readH = innerHeight - readTop - (stacked && bar ? bar.offsetHeight + 10 : 0);
    anchors = beats.map((sec, i) => {
      if (i === 0) return 0;
      const card = sec.querySelector(".w-card") || sec;
      const r = card.getBoundingClientRect();
      const h = Math.min(r.height, readH * 0.86);
      return r.top + y0 + h / 2 - (readTop + readH / 2);
    });
    const maxS = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    anchors[anchors.length - 1] = Math.min(anchors[anchors.length - 1], maxS);
    for (let i = 1; i < anchors.length; i++) anchors[i] = Math.max(anchors[i], anchors[i - 1] + 40);
    W.anchors = anchors.map(Math.round);
  };
  const tFromScroll = () => {
    const y = scrollY;
    if (y <= 0) return 0;
    for (let i = 1; i < anchors.length; i++) if (y <= anchors[i]) return i - 1 + (y - anchors[i - 1]) / (anchors[i] - anchors[i - 1]);
    return anchors.length - 1;
  };

  const links = [...document.querySelectorAll(".w-rooms a[data-to]")];
  let tT = 0, tS = 0, lastBeat = -1;
  const setBeat = () => {
    const b = clamp(Math.round(tT), 0, 6);
    W.beat = b; W.t = Math.round(tT * 1000) / 1000;
    if (b === lastBeat) return;
    lastBeat = b;
    for (const a of links) if (+a.dataset.to === b) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    root.dataset.beat = b;
  };

  // Lifts: rooms, people and states rise one cube when pointed at, or when their link in the panel is hovered or focused.
  const mkLift = () => ({ cur: -1, k: 0, prev: -1, kp: 0, want: -1 });
  const lifts = { A: mkLift(), F: mkLift(), S: mkLift() };
  const setLift = (L, id) => { L.want = id; kick(); };
  const stepLift = (L, dt) => {
    let moving = false;
    if (L.want !== L.cur) { if (L.cur >= 0 && L.k > 0.02) { L.prev = L.cur; L.kp = L.k; } L.cur = L.want; L.k = 0; }
    const tk = L.cur >= 0 ? 1 : 0, r = 1 - Math.exp(-dt * 12);
    L.k += (tk - L.k) * r; L.kp += (0 - L.kp) * r;
    if (Math.abs(tk - L.k) > 0.002 || L.kp > 0.002) moving = true; else { L.k = tk; L.kp = 0; }
    return moving;
  };
  const home = { from: U.uHome.value.toArray(), to: U.uHome.value.toArray(), t0: 0, cur: U.uHome.value.toArray() };
  const moveHome = (s) => {
    const cell = s >= 0 && stateHome[s] ? stateHome[s] : HOME0;
    const to = homeAt(cell, s >= 0 ? 1 : 0);
    if (to.every((v, i) => Math.abs(v - home.to[i]) < 1e-4)) return;
    home.from = home.cur.slice(); home.to = to; home.t0 = performance.now(); kick();
  };

  // ---------- frame loop: runs only while something moves; idle otherwise ----------
  let raf = 0, last = 0, seen = true, dead = false;
  const tag = stage.querySelector(".w-tag");
  let tagged = null;
  const v3 = new THREE.Vector3();
  const showTag = () => {
    if (!tagged) { tag.hidden = true; return; }
    v3.set(...tagged.at).project(camera);
    tag.textContent = tagged.text;
    tag.hidden = false;
    tag.style.transform = `translate(${Math.round((v3.x * 0.5 + 0.5) * SW)}px, ${Math.round((-v3.y * 0.5 + 0.5) * SH)}px) translate(-50%, -100%)`;
  };
  function kick() { if (W.frozen) return; if (!raf && !dead && seen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); W.idle = false; } }
  const RATE = { az: 40, el: 40, lnH: Math.log(1.5) };
  function loop(now) {
    raf = 0;
    W.frames++;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    let moving = false;
    const dtT = tT - tS;
    if (Math.abs(dtT) > 1e-4) { tS += clamp(dtT * (1 - Math.exp(-dt * 7)), -1.6 * dt, 1.6 * dt); moving = true; } else tS = tT;
    applyScene(sceneAt(tS));
    W.tS = Math.round(tS * 1000) / 1000;
    const want = viewAt(tS);
    const r = 1 - Math.exp(-dt * 9);
    const step = (k, cap) => { const d = want[k] - cam[k]; const s = clamp(d * r, -cap * dt, cap * dt); cam[k] += s; if (Math.abs(d) > 1e-3) moving = true; else cam[k] = want[k]; };
    step("az", RATE.az); step("el", RATE.el); step("sx", 1e9); step("sy", 1e9);
    for (let i = 0; i < 3; i++) { const d = want.t[i] - cam.t[i]; cam.t[i] += clamp(d * r, -40 * dt, 40 * dt); if (Math.abs(d) > 1e-3) moving = true; else cam.t[i] = want.t[i]; }
    const lh = Math.log(cam.H), dl = Math.log(want.H) - lh;
    if (Math.abs(dl) > 1e-4) { cam.H = Math.exp(lh + clamp(dl * r, -RATE.lnH * dt, RATE.lnH * dt)); moving = true; } else cam.H = want.H;
    if (Math.abs(par.tx - par.x) > 0.01 || Math.abs(par.ty - par.y) > 0.01) { par.x += (par.tx - par.x) * r; par.y += (par.ty - par.y) * r; moving = true; } else { par.x = par.tx; par.y = par.ty; }
    for (const [k, L] of Object.entries(lifts)) { if (stepLift(L, dt)) moving = true; U["uLift" + k].value.set(L.cur, L.k, L.prev, L.kp); }
    const hk = clamp((now - home.t0) / 520), he = ease(hk);
    home.cur = home.from.map((v, i) => mix(v, home.to[i], he) + (i === 1 ? Math.sin(Math.PI * he) * cs * 2.2 : 0));
    U.uHome.value.set(...home.cur);
    if (hk < 1) moving = true;
    placeCamera(cam);
    renderer.render(scene, camera);
    W.renders++;
    showTag();
    if (moving && seen && !document.hidden && !W.frozen) raf = requestAnimationFrame(loop);
    else W.idle = true;
  }
  // Test hook: step the scene by a fixed time, with the frame loop held, so frame strips are evenly spaced.
  W.sim = (t, ms = 50) => { W.frozen = true; cancelAnimationFrame(raf); raf = 0; if (t != null) { tT = t; setBeat(); } loop(last + ms); return W.tS; };

  // The headline steps back as the field starts to lift, so text never sits over a broken field.
  const heroParts = [...run.querySelectorAll(stacked ? ".w-hero-top" : ".w-hero-top, .w-hero-low")];
  const fadeHero = () => { const o = 1 - clamp(scrollY / (innerHeight * 0.3)); for (const el of heroParts) { el.style.opacity = o < 0.01 ? "0" : o.toFixed(3); el.style.visibility = o < 0.01 ? "hidden" : ""; } };
  const onScroll = () => { tT = tFromScroll(); setBeat(); fadeHero(); kick(); };
  addEventListener("scroll", onScroll, { passive: true });
  const onResize = async () => {
    const w0 = SW;
    measure(); sizeRenderer(); readAnchors();
    if (SW / SH > fieldInfo.aspect * 1.02 || SW < w0 * 0.6) await buildInstances();
    views = [0, 1, 2, 3, 4, 5, 6].map((b) => viewOf(b));
    onScroll();
  };
  let rz = 0;
  new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(onResize, 120); }).observe(run);
  new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; root.classList.toggle("w-away", !seen); kick(); }).observe(run);
  document.addEventListener("visibilitychange", kick);

  // ---------- pointer: parallax on desktop, and hover on rooms, people and states ----------
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const figLink = (role) => document.querySelector(`[data-fig~="${role}"]`);
  const ROLE_TAG = { "front-desk": "Front desk", injector: "Nurse or injector", nurse: "Medication room", manager: "Managing", owner: "Owning", patient: null };
  const pickAt = (cx, cy) => {
    const rc = canvas.getBoundingClientRect();
    ndc.set(((cx - rc.left) / rc.width) * 2 - 1, -((cy - rc.top) / rc.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (tS > 5.85) {
      const y = MAP_Y + cs * 1.2;
      const k = (y - ray.ray.origin.y) / ray.ray.direction.y;
      const x = ray.ray.origin.x + ray.ray.direction.x * k, z = ray.ray.origin.z + ray.ray.direction.z * k;
      const gx = Math.round((x - CENTER[0] - 1.2) / (pitch * sc)), gy = Math.round(-(z - CENTER[2] - 1.6) / (pitch * sc));
      const s = mapGrid.get(gx + "," + gy);
      return s === undefined ? null : { kind: "state", id: s };
    }
    if (tS < 0.9 || tS > 5.2) return null;
    const hit = new THREE.Vector3();
    let best = null, bd = Infinity;
    for (const f of figBoxes) if (ROLE_TAG[f.role] && ray.ray.intersectBox(f.box, hit)) { const d = hit.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = { kind: "fig", id: f.id, f }; } }
    if (best) return best;
    for (const r of roomBoxes) if (ray.ray.intersectBox(r.box, hit)) { const d = hit.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = { kind: "room", id: r.id, r }; } }
    return best;
  };
  let pointed = null;
  const point = (p) => {
    pointed = p;
    setLift(lifts.A, p && p.kind === "room" ? p.id : p && p.kind === "fig" ? -1 : -1);
    setLift(lifts.F, p && p.kind === "fig" ? p.id : -1);
    if (!p) { tagged = panelTag; }
    else if (p.kind === "state") { const n = dots.states[p.id]; tagged = null; setLift(lifts.S, p.id); moveHome(p.id); const st = stateHome[p.id]; tagged = st ? { at: [mapX(st.gx), MAP_Y + cs * 4, mapZ(st.gy)], text: n + (pages[n] ? (pages[n].r ? ", rules on record" : ", boards only so far") : "") } : null; }
    else if (p.kind === "fig") tagged = { at: [p.f.head[0], p.f.head[1] + 2, p.f.head[2]], text: ROLE_TAG[p.f.role] };
    else tagged = { at: p.r.top, text: p.r.label };
    canvas.style.cursor = p ? "pointer" : "";
    kick();
  };
  let panelTag = null;
  if (finePointer) {
    canvas.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      if (!low) { const rc = canvas.getBoundingClientRect(); par.tx = (((e.clientX - rc.left) / rc.width) * 2 - 1) * 2.5; par.ty = (((e.clientY - rc.top) / rc.height) * 2 - 1) * 1.5; }
      const p = pickAt(e.clientX, e.clientY);
      const same = (p && pointed && p.kind === pointed.kind && p.id === pointed.id) || (!p && !pointed);
      if (!same) { if (pointed && pointed.kind === "state" && (!p || p.kind !== "state")) { setLift(lifts.S, -1); moveHome(-1); } point(p); }
      else kick();
    }, { passive: true });
    canvas.addEventListener("pointerleave", () => { par.tx = 0; par.ty = 0; if (pointed && pointed.kind === "state") { setLift(lifts.S, -1); moveHome(-1); } point(null); });
  }
  canvas.addEventListener("click", (e) => {
    const p = pickAt(e.clientX, e.clientY);
    if (!p) return;
    if (p.kind === "state") { const n = dots.states[p.id]; if (pages[n]) location.href = `/rules/${pages[n].slug}/`; }
    else if (p.kind === "fig") { const a = figLink(p.f.role); if (a) location.href = a.href; }
    else { const sec = document.getElementById(p.r.key); if (sec) sec.scrollIntoView({ block: "center" }); }
  });

  // The panels drive the scene too: hover or focus a link and its room, person or state rises.
  const fromPanel = (el, on) => {
    const fig = el.closest("[data-fig]"), state = el.closest("[data-state]"), room = el.closest("[data-room]");
    if (state) {
      const s = dots.states.indexOf(state.dataset.state);
      setLift(lifts.S, on ? s : -1); moveHome(on ? s : -1);
      return;
    }
    if (fig) {
      const f = figBoxes.find((b) => b.role === fig.dataset.fig.split(" ")[0]);
      setLift(lifts.F, on && f ? f.id : -1);
      panelTag = on && f ? { at: [f.head[0], f.head[1] + 2, f.head[2]], text: ROLE_TAG[f.role] } : null;
    } else if (room) {
      setLift(lifts.A, on ? +room.dataset.room : -1);
      const r = roomBoxes.find((b) => b.id === +room.dataset.room);
      panelTag = on && r ? { at: r.top, text: r.label } : null;
    }
    if (!pointed) tagged = panelTag;
    kick();
  };
  for (const el of run.querySelectorAll(".w-card a, .w-rooms a")) {
    el.addEventListener("mouseenter", () => fromPanel(el, true));
    el.addEventListener("mouseleave", () => fromPanel(el, false));
    el.addEventListener("focus", () => fromPanel(el, true));
    el.addEventListener("blur", () => fromPanel(el, false));
  }
  // States on record get the brand square in the list, as on the map key.
  for (const a of run.querySelectorAll("[data-state]")) if (pages[a.dataset.state] && pages[a.dataset.state].r) a.classList.add("is-rec");

  // ---------- context loss and page hide ----------
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); dead = true; fail("context lost"); });
  addEventListener("pagehide", (e) => {
    dead = true;
    cancelAnimationFrame(raf); raf = 0;
    geo.dispose(); mat.dispose(); shadow.geometry.dispose(); shadow.material.dispose(); renderer.dispose();
    if (!e.persisted) return;
    addEventListener("pageshow", () => location.reload(), { once: true });
  });

  // ---------- go ----------
  readAnchors();
  tT = tFromScroll(); tS = tT;
  Object.assign(cam, JSON.parse(JSON.stringify(viewAt(tS))));
  setBeat();
  applyScene(sceneAt(tS));
  placeCamera(cam);
  renderer.render(scene, camera);
  W.renders++;
  root.classList.add("w-on");
  mark("first frame");
  W.ready = true;
  addEventListener("load", readAnchors);
  document.fonts && document.fonts.ready.then(() => { readAnchors(); onScroll(); });

  // ---------- still pictures, for reduced motion and save-data ----------
  async function stills() {
    const holders = [...run.querySelectorAll(".w-still[data-at]")];
    SW = 1200; SH = 750; panelPx = 0; padBottom = 0;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    renderer.setSize(SW, SH, false);
    views = [0, 1, 2, 3, 4, 5, 6].map((b) => viewOf(b, true));
    for (const h of holders) {
      const b = +h.dataset.at;
      const o = sceneAt(b); o.build = 1; applyScene(o);
      if (b === 6) { U.uMap.value = 1; U.uShrink.value = 1; }
      placeCamera(views[b]);
      renderer.render(scene, camera);
      W.renders++;
      const blob = await new Promise((r) => renderer.domElement.toBlob(r));
      if (blob) { const img = new Image(); img.alt = ""; img.decoding = "async"; img.src = URL.createObjectURL(blob); h.append(img); h.classList.add("is-on"); }
      await frame();
    }
    geo.dispose(); mat.dispose(); renderer.dispose(); renderer.forceContextLoss();
    W.ready = true; W.idle = true;
    mark("stills");
  }
}
