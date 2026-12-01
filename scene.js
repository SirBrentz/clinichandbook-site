import * as THREE from "/three.module.min.js";

const canvas = document.getElementById("scene");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

const data = await (await fetch("/us-dots.json")).json();
const N = data.p.length / 3;

const posA = new Float32Array(N * 3);
const posB = new Float32Array(N * 3);
const posC = new Float32Array(N * 3);
const rnd = new Float32Array(N);

let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

const TURNS = Math.PI * 5;
const strand = (t, phase) => {
  const a = t * TURNS + phase;
  return [Math.cos(a) * 0.52, (t - 0.5) * 3.1, Math.sin(a) * 0.52];
};

for (let i = 0; i < N; i++) {
  const r = rand();
  rnd[i] = r;

  posA[i * 3] = (data.p[i * 3] / 1000) * 1.75;
  posA[i * 3 + 1] = (data.p[i * 3 + 1] / 1000) * 1.75;
  posA[i * 3 + 2] = (rand() - 0.5) * 0.02;

  const t = i / N;
  const kind = i % 10;
  let b;
  if (kind < 4) b = strand(t, 0);
  else if (kind < 8) b = strand(t, Math.PI);
  else {
    const tq = Math.round(t * 30) / 30;
    const s1 = strand(tq, 0), s2 = strand(tq, Math.PI), k = rand();
    b = [s1[0] + (s2[0] - s1[0]) * k, s1[1], s1[2] + (s2[2] - s1[2]) * k];
  }
  const j = kind < 8 ? 0.035 : 0.012;
  posB[i * 3] = b[0] + (rand() - 0.5) * j;
  posB[i * 3 + 1] = b[1] + (rand() - 0.5) * j;
  posB[i * 3 + 2] = b[2] + (rand() - 0.5) * j;

  const inner = rand() < 0.16;
  const rad = inner ? 0.35 + rand() * 0.75 : 1.28 + (rand() - 0.5) * 0.05;
  const y = 1 - (2 * (i + 0.5)) / N;
  const ring = Math.sqrt(1 - y * y);
  const th = i * 2.399963;
  posC[i * 3] = Math.cos(th) * ring * rad;
  posC[i * 3 + 1] = y * rad;
  posC[i * 3 + 2] = Math.sin(th) * ring * rad;
}

const geo = new THREE.BufferGeometry();
geo.setAttribute("position", new THREE.BufferAttribute(posA, 3));
geo.setAttribute("posB", new THREE.BufferAttribute(posB, 3));
geo.setAttribute("posC", new THREE.BufferAttribute(posC, 3));
geo.setAttribute("aRnd", new THREE.BufferAttribute(rnd, 1));
geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);

const uniforms = {
  uP: { value: 0 },
  uTime: { value: 0 },
  uPx: { value: 6 },
  uWave: { value: -3 },
  uIn: { value: 0 },
  uInk: { value: new THREE.Color("#16332B") },
  uAccent: { value: new THREE.Color("#B8894A") },
};

const mat = new THREE.ShaderMaterial({
  uniforms,
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    attribute vec3 posB;
    attribute vec3 posC;
    attribute float aRnd;
    uniform float uP, uTime, uPx, uWave, uIn;
    varying float vA;
    varying float vAccent;
    float ease(float t){ return t*t*(3.0-2.0*t); }
    void main(){
      float p1 = ease(clamp(uP*1.5 - aRnd*0.5, 0.0, 1.0));
      float p2 = ease(clamp((uP-1.0)*1.5 - aRnd*0.5, 0.0, 1.0));
      vec3 p = mix(position, posB, p1);
      p = mix(p, posC, p2);
      vec3 drift = vec3(aRnd-0.5, fract(aRnd*7.31)-0.5, fract(aRnd*3.73)-0.5);
      float fly = sin(p1*3.14159) + sin(p2*3.14159);
      p += drift * fly * 0.75;
      float intro = 1.0 - ease(clamp(uIn*1.6 - aRnd*0.6, 0.0, 1.0));
      p += drift * intro * 2.4;
      p.z += sin(uTime*0.7 + aRnd*6.2831) * 0.014;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      float wave = smoothstep(0.16, 0.0, abs(position.x - uWave)) * (1.0 - p1);
      float size = 1.0 + aRnd*0.55 + wave*0.9;
      gl_PointSize = uPx * size * (3.2 / -mv.z);
      vA = (0.5 + 0.5*aRnd + wave*0.4) * (1.0 - intro*0.85);
      vAccent = max(step(0.94, aRnd), wave);
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 uInk, uAccent;
    varying float vA;
    varying float vAccent;
    void main(){
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.36, d);
      if (a < 0.01) discard;
      gl_FragColor = vec4(mix(uInk, uAccent, vAccent), a * vA);
    }`,
});

const points = new THREE.Points(geo, mat);
const group = new THREE.Group();
group.add(points);

const scene = new THREE.Scene();
scene.add(group);
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
camera.position.z = 6;

const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setClearColor(0x000000, 0);

let wide = true;
const resize = () => {
  const w = innerWidth, h = innerHeight;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  wide = w >= 900;
  const visW = 2 * 6 * Math.tan((35 * Math.PI) / 360) * camera.aspect;
  const s = wide ? Math.min(1, (visW * 0.5) / 3.5) : Math.min(0.78, (visW * 0.92) / 3.5);
  group.scale.setScalar(s);
  group.userData.x = wide ? visW * 0.22 : 0;
  group.userData.y = wide ? 0 : 0.95;
  uniforms.uPx.value = (wide ? 6.6 : 5.2) * dpr * Math.max(s, 0.6);
};
addEventListener("resize", resize);
resize();

const marks = [...document.querySelectorAll("[data-phase]")];
const hold = (t) => { const k = Math.min(1, Math.max(0, (t - 0.28) / 0.44)); return k * k * (3 - 2 * k); };
const target = () => {
  const mid = scrollY + innerHeight / 2;
  const c = marks.map((m) => { const r = m.getBoundingClientRect(); return r.top + scrollY + r.height / 2; });
  if (mid <= c[0]) return 0;
  for (let i = 0; i < c.length - 1; i++) {
    if (mid <= c[i + 1]) return i + hold((mid - c[i]) / (c[i + 1] - c[i]));
  }
  return c.length - 1;
};

const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
addEventListener("pointermove", (e) => {
  mouse.tx = e.clientX / innerWidth - 0.5;
  mouse.ty = e.clientY / innerHeight - 0.5;
}, { passive: true });

const end = document.querySelector("[data-scene-end]");
let p = target(), spin = 0, last = performance.now(), t0 = last;

const frame = (now) => {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = (now - t0) / 1000;

  p += (target() - p) * (reduce ? 1 : Math.min(1, dt * 4.5));
  mouse.x += (mouse.tx - mouse.x) * Math.min(1, dt * 3);
  mouse.y += (mouse.ty - mouse.y) * Math.min(1, dt * 3);

  const toHelix = Math.min(1, Math.max(0, p));
  if (!reduce) spin += dt * 0.32 * toHelix;

  uniforms.uP.value = p;
  uniforms.uTime.value = reduce ? 0 : time;
  uniforms.uIn.value = reduce ? 1 : Math.min(1, time / 2.2);
  uniforms.uWave.value = reduce ? -3 : ((time * 0.42) % 3.4) * 1.5 - 2.4;

  group.rotation.x = -0.5 * (1 - toHelix) + mouse.y * 0.12;
  group.rotation.y = spin + mouse.x * 0.28 + 0.12 * (1 - toHelix);
  group.rotation.z = -0.04 * (1 - toHelix) + 0.22 * toHelix * (1 - Math.max(0, p - 1));
  group.position.x = group.userData.x;
  group.position.y = group.userData.y;

  if (end) {
    const r = end.getBoundingClientRect();
    canvas.style.opacity = String(Math.min(1, Math.max(0, r.top / (innerHeight * 0.6))));
  }

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
document.documentElement.classList.add("scene-on");
