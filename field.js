import * as THREE from "/three.module.min.js?v=2992ecd7";

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const css = (n) => new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue(n).trim()).convertLinearToSRGB();

// The pointer: cells near a mouse lift one or two steps toward the light blue, and the pixel edge reaches a little toward
// it; once the mouse rests the lift eases back over about 600 ms. A tap (not a scroll) sends one soft ring out from it.
// Both are worked out per cell (stepped, never a smooth glow) and cost nothing once settled.
const FRAG = /* glsl */ `
precision highp float;
uniform vec2 uRes, uMouse, uPtr;
uniform float uTime, uCell, uHover, uBase, uBand, uAmp, uPtrK, uRad;
uniform vec3 uA, uB, uC, uRip;
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), f.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), f.x), f.y); }
void main(){
  vec2 frag = gl_FragCoord.xy;
  vec2 cell = floor(frag/uCell);
  vec2 cc = (cell + 0.5)*uCell;
  vec2 cuv = cc/uRes;
  float asp = uRes.x/uRes.y;
  float x = cuv.x*asp, y = cuv.y;
  float h = uBase + uAmp*(0.43*sin(x*1.5 + uTime*0.33) + 0.24*sin(x*3.7 - uTime*0.21) + 0.67*(noise(vec2(x*1.2, uTime*0.11)) - 0.5));
  float mx = uMouse.x*asp;
  // A square by multiplication: pow() of a negative base is undefined in GLSL, and WebKit drew it as yellow-green specks.
  float dx = x - mx;
  h -= uHover*0.5*uAmp*exp(-dx*dx/0.07);
  float lift = 0.0;
  if (uPtrK > 0.001) { float d = length(cc - uPtr)/uRad; lift = uPtrK*clamp(1.0 - d*d, 0.0, 1.0); }
  if (uRip.z >= 0.0) { float r = uRip.z*uRad*2.4; float dr = abs(length(cc - uRip.xy) - r)/(uCell*3.0); lift = max(lift, (1.0 - uRip.z)*clamp(1.0 - dr, 0.0, 1.0)); }
  lift = floor(lift*3.0 + 0.35)/3.0;
  float cover = clamp((y - h)/uBand, 0.0, 1.0);
  float th = hash(cell*0.731);
  th = clamp(th + 0.09*sin(uTime*1.25 + hash(cell + 3.1)*6.2831), 0.02, 0.98);
  float solid = smoothstep(0.55, 1.0, cover);
  float on = step(th, cover*1.03 + lift*0.2*(1.0 - solid));
  vec2 f = fract(frag/uCell);
  float gap = 1.25/uCell;
  float sq = step(gap, f.x)*step(gap, f.y);
  vec3 col = mix(uC, uB, smoothstep(0.0, 0.42, y - h));
  col = mix(col, uA, smoothstep(0.3, 1.0, y));
  col += 0.035*(noise(vec2(x*2.0 + uTime*0.05, y*2.0)) - 0.5);
  col = mix(col, uC, lift*mix(0.36, 0.12, solid));
  float a = on*mix(sq, mix(sq, 1.0, 0.9), solid);
  // Premultiplied output must keep each colour at or under alpha; the noise can lift a colour past 1.
  gl_FragColor = vec4(clamp(col, 0.0, 1.0)*a, a);
}`;

// Wait for a frame: the browser then does its first style and layout pass in its own task, and the WebGL setup below runs
// in a separate one, so the two never stack into one long block of main-thread time. The CSS panel shows meanwhile.
await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
let raf = 0, last = performance.now();
const fields =[...document.querySelectorAll("canvas.field")].map((canvas, idx) => {
  const host = canvas.parentElement;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const uniforms = {
    uRes: { value: new THREE.Vector2(1, 1) }, uMouse: { value: new THREE.Vector2(0.5, 0.5) }, uTime: { value: idx * 37 }, uCell: { value: 7 },
    uHover: { value: 0 }, uBase: { value: 0.09 }, uBand: { value: 0.2 }, uAmp: { value: 0.105 }, uA: { value: css("--deep") }, uB: { value: css("--brand") }, uC: { value: css("--light") },
    uPtr: { value: new THREE.Vector2(-1e4, -1e4) }, uPtrK: { value: 0 }, uRad: { value: 90 }, uRip: { value: new THREE.Vector3(0, 0, -1) },
  };
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, fragmentShader: FRAG, vertexShader: "void main(){ gl_Position = vec4(position, 1.0); }", blending: THREE.NoBlending, depthTest: false })));
  const camera = new THREE.Camera();
  const st = { seen: true, hover: 0, tx: 0.5, moved: -1e9, rip: -1, dpr: 1 };
  const draw = () => renderer.render(scene, camera);
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    st.dpr = dpr;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    uniforms.uRes.value.set(w * dpr, h * dpr);
    uniforms.uCell.value = Math.round((w < 700 ? 5 : 7) * dpr);
    uniforms.uRad.value = (w < 700 ? 70 : 96) * dpr;
    // Keep the dissolve below the text: the field must be solid from the lowest line of text upward.
    const base = host.classList.contains("end") ? 0.16 : 0.09;
    const inner = host.querySelector(".hero-in, .end-in");
    let clear = 1;
    if (inner && h) {
      const top = host.getBoundingClientRect().top;
      let low = 0;
      for (const el of inner.querySelectorAll("h1, h2, p, li, a")) low = Math.max(low, el.getBoundingClientRect().bottom - top);
      clear = 1 - (low + 36) / h;
    }
    // The whole dissolve (wave, the reach toward the mouse, the dither band) must fit in the room under the text and
    // never dip under the panel's foot, where it would be cut off in a flat line. So the wave shrinks with the room.
    const amp = Math.max(0.012, Math.min(0.105, clear * 0.24));
    const floor = 1.5 * amp + 0.012;
    const b = Math.min(Math.max(base, floor), Math.max(floor, clear - amp - 0.03));
    uniforms.uAmp.value = amp;
    uniforms.uBase.value = b;
    uniforms.uBand.value = Math.max(0.03, Math.min(0.2, clear - amp - b));
    if (reduce) draw();
  };
  new ResizeObserver(resize).observe(host);
  resize();
  // Pointer handlers only store where the pointer is (passive); the frame that is already running reads it.
  const at = (e) => { const r = host.getBoundingClientRect(); return [(e.clientX - r.left) * st.dpr, (r.bottom - e.clientY) * st.dpr, (e.clientX - r.left) / r.width]; };
  if (!reduce) {
    host.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      const [px, py, tx] = at(e);
      uniforms.uPtr.value.set(px, py); st.tx = tx; st.hover = 1; st.moved = performance.now();
      kick();
    }, { passive: true });
    host.addEventListener("pointerleave", () => { st.hover = 0; });
    host.addEventListener("pointerup", (e) => {
      if (e.pointerType !== "touch") return;
      const [px, py] = at(e);
      uniforms.uRip.value.set(px, py, 0); st.rip = performance.now();
      kick();
    }, { passive: true });
  }
  new IntersectionObserver((es) => { st.seen = es[es.length - 1].isIntersecting; kick(); }).observe(host);
  return { renderer, scene, camera, uniforms, st, draw };
});

// One frame loop for the fields, running only while a field is on screen, the tab is visible and motion is allowed.
// Off screen or hidden it stops outright (no idle frames); it starts again when a field comes back.
const live = () => !reduce && !document.hidden && fields.some((f) => f.st.seen);
function kick() { if (!raf && live()) { last = performance.now(); raf = requestAnimationFrame(frame); } }
function frame(now) {
  raf = 0;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const f of fields) {
    if (!f.st.seen) continue;
    const u = f.uniforms, st = f.st;
    u.uTime.value += dt;
    u.uMouse.value.x += (st.tx - u.uMouse.value.x) * Math.min(1, dt * 3);
    u.uHover.value += (st.hover - u.uHover.value) * Math.min(1, dt * 2.5);
    // Up fast while the mouse moves, then back to nothing over about 600 ms once it rests.
    const moving = now - st.moved < 90;
    u.uPtrK.value = moving ? Math.min(1, u.uPtrK.value + dt * 9) : Math.max(0, u.uPtrK.value - dt / 0.6);
    if (st.rip >= 0) { const t = (now - st.rip) / 600; if (t >= 1) { st.rip = -1; u.uRip.value.z = -1; } else u.uRip.value.z = t; }
    f.draw();
  }
  if (live()) raf = requestAnimationFrame(frame);
}
document.addEventListener("visibilitychange", kick);
if (fields.length) { for (const f of fields) f.draw(); kick(); document.documentElement.classList.add("field-on"); }
