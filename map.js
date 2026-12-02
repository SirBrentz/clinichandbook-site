import * as THREE from "/three.module.min.js";

const box = document.getElementById("map");
if (box) {
  const canvas = box.querySelector("canvas");
  const label = document.getElementById("map-state");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const css = (n) => new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue(n).trim()).convertLinearToSRGB();

  const data = await (await fetch("/us-dots.json")).json();
  const N = data.p.length / 3, S = data.states.length;
  const pos = new Float32Array(N * 3), st = new Float32Array(N), rnd = new Float32Array(N);
  const cen = Array.from({ length: S }, () => [0, 0, 0]);
  for (let i = 0; i < N; i++) {
    const x = (data.p[i * 3] / 1000) * 2, y = (data.p[i * 3 + 1] / 1000) * 2, s = data.p[i * 3 + 2];
    pos[i * 3] = x; pos[i * 3 + 1] = y; st[i] = s; rnd[i] = Math.random();
    cen[s][0] += x; cen[s][1] += y; cen[s][2]++;
  }
  for (const c of cen) { c[0] /= c[2] || 1; c[1] /= c[2] || 1; }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aState", new THREE.BufferAttribute(st, 1));
  geo.setAttribute("aRnd", new THREE.BufferAttribute(rnd, 1));
  const uniforms = { uPx: { value: 4 }, uSel: { value: -1 }, uK: { value: 0 }, uIn: { value: reduce ? 1 : 0 }, uTime: { value: 0 }, uInk: { value: css("--ink") }, uHot: { value: css("--jade") } };
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      attribute float aState, aRnd; uniform float uPx, uSel, uK, uIn, uTime; varying float vS; varying float vA;
      void main(){
        float sel = (1.0 - step(0.5, abs(aState - uSel))) * uK;
        float t = clamp(uIn*1.5 - aRnd*0.5, 0.0, 1.0); t = t*t*(3.0-2.0*t);
        vec3 p = position;
        p.z += sel*0.09 + sin(uTime*0.8 + position.x*2.2 + position.y*1.4)*0.012;
        p.y -= (1.0 - t)*0.25;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uPx * (1.0 + sel*0.7) * (5.4 / -mv.z);
        vS = sel; vA = t * (0.34 + aRnd*0.3 + sel);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uInk, uHot; varying float vS; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.38, d); if (a < 0.01) discard; gl_FragColor = vec4(mix(uInk, uHot, vS), a*min(1.0, vA)); }`,
  }));
  const group = new THREE.Group();
  group.add(pts);
  group.rotation.x = -0.5;
  const scene = new THREE.Scene();
  scene.add(group);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.z = 5.4;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const resize = () => {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const visH = 2 * 5.4 * Math.tan((30 * Math.PI) / 360);
    const s = Math.min((visH * camera.aspect) / 4.3, visH / 2.5);
    group.scale.setScalar(s);
    uniforms.uPx.value = Math.max(1.5, (w / 640) * 4.4) * dpr;
  };
  new ResizeObserver(resize).observe(box);
  resize();

  const ptr = { x: 0, y: 0, on: false };
  box.addEventListener("pointermove", (e) => { const r = box.getBoundingClientRect(); ptr.x = ((e.clientX - r.left) / r.width) * 2 - 1; ptr.y = -(((e.clientY - r.top) / r.height) * 2 - 1); ptr.on = true; }, { passive: true });
  box.addEventListener("pointerleave", () => { ptr.on = false; });
  const v = new THREE.Vector3();
  const pick = () => { let best = -1, bd = 0.03; for (let s = 0; s < S; s++) { v.set(cen[s][0], cen[s][1], 0).applyMatrix4(group.matrixWorld).project(camera); const d = (v.x - ptr.x) ** 2 + (v.y - ptr.y) ** 2; if (d < bd) { bd = d; best = s; } } return best; };
  const TOUR = ["Texas", "Florida", "California", "New York", "Arizona", "Illinois", "Colorado", "Georgia", "Washington", "Ohio"].map((n) => data.states.indexOf(n)).filter((i) => i >= 0);

  let seen = false, tIn = 0, sel = -1, k = 0, shown = -2, last = performance.now(), t0 = last;
  new IntersectionObserver((es) => { seen = es[0].isIntersecting; }, { threshold: 0.2 }).observe(box);
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (seen) {
      const time = (now - t0) / 1000;
      if (!reduce) { tIn = Math.min(1, tIn + dt / 1.6); uniforms.uIn.value = tIn; uniforms.uTime.value = time; }
      group.rotation.y = (ptr.on ? ptr.x * 0.14 : Math.sin(time * 0.3) * 0.06);
      group.rotation.x = -0.5 + (ptr.on ? ptr.y * -0.06 : 0);
      group.updateMatrixWorld();
      const want = ptr.on ? pick() : reduce ? TOUR[0] : TOUR[Math.floor(time / 2.4) % TOUR.length];
      if (want !== sel && (k < 0.06 || ptr.on || want === -1)) { sel = want; if (want >= 0) uniforms.uSel.value = want; }
      k += ((want >= 0 && want === sel ? 1 : 0) - k) * Math.min(1, dt * (ptr.on ? 14 : 5));
      uniforms.uK.value = k;
      const name = k > 0.5 && sel >= 0 ? sel : -1;
      if (name !== shown) { shown = name; label.textContent = name >= 0 ? data.states[name] : "Point at a state"; }
      renderer.render(scene, camera);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
