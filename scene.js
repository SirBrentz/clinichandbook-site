import * as THREE from "/three.module.min.js";

const box = document.getElementById("fig");
const canvas = document.getElementById("scene");
const el = (id) => document.getElementById(id);
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

const token = (name) => {
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const g = c.getContext("2d");
  g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  g.fillRect(0, 0, 1, 1);
  const [r, gg, b] = g.getImageData(0, 0, 1, 1).data;
  return new THREE.Color().setRGB(r / 255, gg / 255, b / 255, THREE.SRGBColorSpace);
};

const data = await (await fetch("/us-dots.json")).json();
const N = data.p.length / 3;
const S = data.states.length;

const posA = new Float32Array(N * 3);
const posB = new Float32Array(N * 3);
const posC = new Float32Array(N * 3);
const rnd = new Float32Array(N);
const st = new Float32Array(N);

let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

const cen = Array.from({ length: S }, () => [0, 0, 0]);

const BAR_H = [0.55, 1.05, 1.6, 2.2];
const BAR_X = [-1.08, -0.36, 0.36, 1.08];
const barEnd = [];
{ let acc = 0; const sum = BAR_H.reduce((a, b) => a + b, 0); for (const h of BAR_H) { acc += h / sum; barEnd.push(Math.round(acc * N)); } }

const COLS = 6, ROWS = 4, TW = 0.36, TH = 0.48, GAP = 0.09;
const per = Math.ceil(N / (COLS * ROWS));

for (let i = 0; i < N; i++) {
  rnd[i] = rand();
  const s = data.p[i * 3 + 2];
  st[i] = s;

  const ax = (data.p[i * 3] / 1000) * 1.92;
  const ay = (data.p[i * 3 + 1] / 1000) * 1.92;
  posA[i * 3] = ax; posA[i * 3 + 1] = ay; posA[i * 3 + 2] = 0;
  cen[s][0] += ax; cen[s][1] += ay; cen[s][2] += 1;

  const b = barEnd.findIndex((e) => i < e);
  const start = b ? barEnd[b - 1] : 0;
  const j = i - start, count = barEnd[b] - start;
  const layers = Math.ceil(count / 36);
  const layer = Math.floor(j / 36), cell = j % 36;
  posB[i * 3] = BAR_X[b] + ((cell % 6) / 5 - 0.5) * 0.46;
  posB[i * 3 + 1] = -1.1 + (layer / Math.max(1, layers - 1)) * BAR_H[b];
  posB[i * 3 + 2] = (Math.floor(cell / 6) / 5 - 0.5) * 0.46;

  const tile = Math.min(COLS * ROWS - 1, Math.floor(i / per));
  const col = Math.floor(tile / ROWS), row = tile % ROWS;
  const k = i % per;
  const cx = (k % 10) / 9 - 0.5, cy = (Math.floor(k / 10) % 14) / 13 - 0.5;
  const x = (col - (COLS - 1) / 2) * (TW + GAP) + cx * TW;
  posC[i * 3] = x;
  posC[i * 3 + 1] = ((ROWS - 1) / 2 - row) * (TH + GAP) + cy * TH;
  posC[i * 3 + 2] = -x * x * 0.16;
}
for (const c of cen) { c[0] /= c[2] || 1; c[1] /= c[2] || 1; }

const geo = new THREE.BufferGeometry();
geo.setAttribute("position", new THREE.BufferAttribute(posA, 3));
geo.setAttribute("posB", new THREE.BufferAttribute(posB, 3));
geo.setAttribute("posC", new THREE.BufferAttribute(posC, 3));
geo.setAttribute("aRnd", new THREE.BufferAttribute(rnd, 1));
geo.setAttribute("aState", new THREE.BufferAttribute(st, 1));
geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);

const uniforms = {
  uP: { value: 0 }, uPx: { value: 6 }, uIn: { value: reduce ? 1 : 0 }, uSel: { value: -1 }, uSelK: { value: 0 },
  uInk: { value: token("--color-ink") }, uAccent: { value: token("--color-accent") },
};

const mat = new THREE.ShaderMaterial({
  uniforms, transparent: true, depthWrite: false,
  vertexShader: /* glsl */ `
    attribute vec3 posB;
    attribute vec3 posC;
    attribute float aRnd;
    attribute float aState;
    uniform float uP, uPx, uIn, uSel, uSelK;
    varying float vA;
    varying float vAccent;
    float ease(float t){ return t*t*(3.0-2.0*t); }
    void main(){
      float p1 = ease(clamp(uP*1.5 - aRnd*0.5, 0.0, 1.0));
      float p2 = ease(clamp((uP-1.0)*1.5 - aRnd*0.5, 0.0, 1.0));
      vec3 p = mix(position, posB, p1);
      p = mix(p, posC, p2);
      vec3 drift = vec3(aRnd-0.5, fract(aRnd*7.31)-0.5, fract(aRnd*3.73)-0.5);
      p += drift * (sin(p1*3.14159) + sin(p2*3.14159)) * 0.55;
      float intro = 1.0 - ease(clamp(uIn*1.6 - aRnd*0.6, 0.0, 1.0));
      p += drift * intro * 1.8;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      float sel = (1.0 - step(0.5, abs(aState - uSel))) * uSelK * (1.0 - p1);
      gl_PointSize = uPx * (1.0 + sel*0.55) * (6.0 / -mv.z);
      vA = (0.62 + 0.38*aRnd + sel) * (1.0 - intro*0.9);
      vAccent = sel;
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 uInk, uAccent;
    varying float vA;
    varying float vAccent;
    void main(){
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.4, d);
      if (a < 0.01) discard;
      gl_FragColor = vec4(mix(uInk, uAccent, vAccent), a * min(1.0, vA));
      #include <colorspace_fragment>
    }`,
});

const group = new THREE.Group();
group.add(new THREE.Points(geo, mat));
const scene = new THREE.Scene();
scene.add(group);
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
camera.position.z = 6.4;
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setClearColor(0x000000, 0);

const resize = () => {
  const w = box.clientWidth, h = box.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  const visH = 2 * 6.4 * Math.tan((32 * Math.PI) / 360);
  const s = Math.min(1, (visH * camera.aspect) / 4.15, visH / 2.9);
  group.scale.setScalar(s);
  uniforms.uPx.value = Math.max(1.6, (h / 560) * 3.5 * s) * dpr;
};
new ResizeObserver(resize).observe(box);
resize();

const marks = [...document.querySelectorAll("[data-phase]")];
const hold = (t) => { const k = Math.min(1, Math.max(0, (t - 0.3) / 0.4)); return k * k * (3 - 2 * k); };
const target = () => {
  const mid = scrollY + innerHeight / 2;
  const c = marks.map((m) => { const r = m.getBoundingClientRect(); return r.top + scrollY + r.height / 2; });
  if (mid <= c[0]) return 0;
  for (let i = 0; i < c.length - 1; i++) if (mid <= c[i + 1]) return i + hold((mid - c[i]) / (c[i + 1] - c[i]));
  return c.length - 1;
};

const FIG = [
  { title: "The fifty states and D.C.", now: "One dot grid, 51 jurisdictions", hint: "Point at a state" },
  { title: "The four steps", now: "First job, licensed role, manager, owner", hint: "" },
  { title: "The index", now: "Twenty-four pages, filed in order", hint: "" },
];
let shown = -1, shownState = -2;
const caption = (phase, state) => {
  if (phase !== shown) {
    shown = phase; shownState = -2;
    el("fig-title").textContent = FIG[phase].title;
    el("fig-n").textContent = String(phase + 1);
    el("fig-hint").textContent = FIG[phase].hint;
  }
  if (state !== shownState) {
    shownState = state;
    el("fig-now").textContent = phase === 0 && state >= 0 ? data.states[state] : FIG[phase].now;
  }
};

const ptr = { x: 0, y: 0, in: false };
box.addEventListener("pointermove", (e) => {
  const r = box.getBoundingClientRect();
  ptr.x = ((e.clientX - r.left) / r.width) * 2 - 1;
  ptr.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
  ptr.in = true;
}, { passive: true });
box.addEventListener("pointerleave", () => { ptr.in = false; });

const TOUR = ["Texas", "Florida", "California", "New York", "Arizona", "Illinois", "Colorado", "Georgia"].map((n) => data.states.indexOf(n)).filter((i) => i >= 0);
const v = new THREE.Vector3();
const pick = () => {
  let best = -1, bd = 0.02;
  for (let s = 0; s < S; s++) {
    v.set(cen[s][0], cen[s][1], 0).applyMatrix4(group.matrixWorld).project(camera);
    const d = (v.x - ptr.x) ** 2 + (v.y - ptr.y) ** 2;
    if (d < bd) { bd = d; best = s; }
  }
  return best;
};

const ROT = [[-0.46, 0.1, -0.03], [0.3, -0.62, 0], [0.05, -0.22, 0]];
const lerp = (a, b, t) => a + (b - a) * t;
let p = target(), last = performance.now(), t0 = last, selK = 0, sel = -1;

const frame = (now) => {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = (now - t0) / 1000;

  p += (target() - p) * (reduce ? 1 : Math.min(1, dt * 4.5));
  const i0 = Math.min(1, Math.floor(p)), f = Math.min(1, p - i0);
  const sway = reduce ? 0 : Math.sin(time * 0.35) * 0.09;
  group.rotation.x = lerp(ROT[i0][0], ROT[i0 + 1][0], f) + (ptr.in ? ptr.y * -0.05 : 0);
  group.rotation.y = lerp(ROT[i0][1], ROT[i0 + 1][1], f) + sway * Math.min(1, p + 0.35) + (ptr.in ? ptr.x * 0.08 : 0);
  group.rotation.z = lerp(ROT[i0][2], ROT[i0 + 1][2], f);
  group.updateMatrixWorld();

  let want = -1;
  if (p < 0.4) want = ptr.in ? pick() : reduce ? TOUR[0] : TOUR[Math.floor(time / 2.6) % TOUR.length];
  if (want !== sel) { if (selK < 0.05 || want === -1 || ptr.in) { sel = want; if (want >= 0) uniforms.uSel.value = want; } }
  const goal = want >= 0 && want === sel ? 1 : 0;
  selK += (goal - selK) * Math.min(1, dt * (ptr.in ? 14 : 5));
  uniforms.uSelK.value = selK;

  uniforms.uP.value = p;
  if (!reduce) uniforms.uIn.value = Math.min(1, time / 1.8);
  caption(Math.round(Math.min(2, p)), p < 0.4 && selK > 0.5 ? sel : -1);

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
document.documentElement.classList.add("scene-on");
