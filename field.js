import * as THREE from "/three.module.min.js?v=2992ecd7";

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const css = (n) => new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue(n).trim()).convertLinearToSRGB();

const FRAG = /* glsl */ `
precision highp float;
uniform vec2 uRes, uMouse;
uniform float uTime, uCell, uHover, uBase, uBand;
uniform vec3 uA, uB, uC;
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), f.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), f.x), f.y); }
void main(){
  vec2 frag = gl_FragCoord.xy;
  vec2 cell = floor(frag/uCell);
  vec2 cuv = (cell + 0.5)*uCell/uRes;
  float asp = uRes.x/uRes.y;
  float x = cuv.x*asp, y = cuv.y;
  float h = uBase + 0.045*sin(x*1.5 + uTime*0.33) + 0.025*sin(x*3.7 - uTime*0.21) + 0.07*(noise(vec2(x*1.2, uTime*0.11)) - 0.5);
  float mx = uMouse.x*asp;
  // A square by multiplication: pow() of a negative base is undefined in GLSL, and WebKit drew it as yellow-green specks.
  float dx = x - mx;
  h -= uHover*0.085*exp(-dx*dx/0.07);
  float cover = clamp((y - h)/uBand, 0.0, 1.0);
  float th = hash(cell*0.731);
  th = clamp(th + 0.09*sin(uTime*1.25 + hash(cell + 3.1)*6.2831), 0.02, 0.98);
  float on = step(th, cover*1.03);
  vec2 f = fract(frag/uCell);
  float gap = 1.25/uCell;
  float sq = step(gap, f.x)*step(gap, f.y);
  float solid = smoothstep(0.55, 1.0, cover);
  vec3 col = mix(uC, uB, smoothstep(0.0, 0.42, y - h));
  col = mix(col, uA, smoothstep(0.3, 1.0, y));
  col += 0.035*(noise(vec2(x*2.0 + uTime*0.05, y*2.0)) - 0.5);
  float a = on*mix(sq, mix(sq, 1.0, 0.9), solid);
  // Premultiplied output must keep each colour at or under alpha; the noise can lift a colour past 1.
  gl_FragColor = vec4(clamp(col, 0.0, 1.0)*a, a);
}`;

const fields = [...document.querySelectorAll("canvas.field")].map((canvas, idx) => {
  const host = canvas.parentElement;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const uniforms = {
    uRes: { value: new THREE.Vector2(1, 1) }, uMouse: { value: new THREE.Vector2(0.5, 0.5) }, uTime: { value: idx * 37 }, uCell: { value: 7 },
    uHover: { value: 0 }, uBase: { value: 0.09 }, uBand: { value: 0.2 }, uA: { value: css("--deep") }, uB: { value: css("--brand") }, uC: { value: css("--light") },
  };
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, fragmentShader: FRAG, vertexShader: "void main(){ gl_Position = vec4(position, 1.0); }", blending: THREE.NoBlending, depthTest: false })));
  const camera = new THREE.Camera();
  const st = { seen: true, hover: 0, tx: 0.5 };
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    uniforms.uRes.value.set(w * dpr, h * dpr);
    uniforms.uCell.value = Math.round((w < 700 ? 5 : 7) * dpr);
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
    const WAVE = 0.105;
    const b = Math.max(0.015, Math.min(base, clear - WAVE - 0.06));
    uniforms.uBase.value = b;
    uniforms.uBand.value = Math.max(0.05, Math.min(0.2, clear - WAVE - b));
  };
  new ResizeObserver(resize).observe(host);
  resize();
  host.addEventListener("pointermove", (e) => { const r = host.getBoundingClientRect(); st.tx = (e.clientX - r.left) / r.width; st.hover = 1; }, { passive: true });
  host.addEventListener("pointerleave", () => { st.hover = 0; });
  new IntersectionObserver((es) => { st.seen = es[0].isIntersecting; }).observe(host);
  return { renderer, scene, camera, uniforms, st };
});

let last = performance.now();
const frame = (now) => {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const f of fields) {
    if (!f.st.seen) continue;
    if (!reduce) f.uniforms.uTime.value += dt;
    f.uniforms.uMouse.value.x += (f.st.tx - f.uniforms.uMouse.value.x) * Math.min(1, dt * 3);
    f.uniforms.uHover.value += (f.st.hover - f.uniforms.uHover.value) * Math.min(1, dt * 2.5);
    f.renderer.render(f.scene, f.camera);
  }
  requestAnimationFrame(frame);
};
if (fields.length) { for (const f of fields) f.renderer.render(f.scene, f.camera); requestAnimationFrame(frame); document.documentElement.classList.add("field-on"); }
