import * as THREE from "/three.module.min.js?v=2992ecd7";

const box = document.getElementById("map");
if (box) {
  const canvas = box.querySelector("canvas");
  const label = document.getElementById("map-state");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const css = (n) => new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue(n).trim()).convertLinearToSRGB();

  const data = await (await fetch("/us-dots.json?v=02543ed1")).json();
  let pages = {};
  try { const r = await fetch("/states.json"); if (r.ok) pages = await r.json(); } catch (e) {}
  const N = data.p.length / 3, S = data.states.length;
  const pos = new Float32Array(N * 3), st = new Float32Array(N), rnd = new Float32Array(N), rec = new Float32Array(N);
  const cen = Array.from({ length: S }, () => [0, 0, 0]);
  for (let i = 0; i < N; i++) {
    const x = (data.p[i * 3] / 1000) * 2, y = (data.p[i * 3 + 1] / 1000) * 2, s = data.p[i * 3 + 2];
    pos[i * 3] = x; pos[i * 3 + 1] = y; st[i] = s; rnd[i] = Math.random(); rec[i] = pages[data.states[s]]?.r ? 1 : 0;
    cen[s][0] += x; cen[s][1] += y; cen[s][2]++;
  }
  for (const c of cen) { c[0] /= c[2] || 1; c[1] /= c[2] || 1; }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aState", new THREE.BufferAttribute(st, 1));
  geo.setAttribute("aRnd", new THREE.BufferAttribute(rnd, 1));
  geo.setAttribute("aRec", new THREE.BufferAttribute(rec, 1));
  // The drawn-ahead map (map-still.svg) is already on screen, so the live dots start in place, in ink, and the states on
  // record resolve to blue once the canvas has faded in over it.
  const uniforms = { uPx: { value: 4 }, uSel: { value: -1 }, uPrev: { value: -1 }, uK: { value: 0 }, uIn: { value: 1 }, uRes: { value: reduce ? 1 : 0 }, uTime: { value: 0 }, uInk: { value: css("--ink") }, uHot: { value: css("--brand") }, uDeep: { value: css("--deep") }, uPtr: { value: new THREE.Vector2(9, 9) }, uPtrK: { value: 0 }, uAsp: { value: 1 } };
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      attribute float aState, aRnd, aRec; uniform float uPx, uSel, uPrev, uK, uIn, uRes, uTime, uPtrK, uAsp; uniform vec2 uPtr; varying float vS; varying float vA; varying float vR;
      void main(){
        float a = (1.0 - step(0.5, abs(aState - uSel))) * clamp(uK*1.4 - aRnd*0.4, 0.0, 1.0);
        float b = (1.0 - step(0.5, abs(aState - uPrev))) * clamp((1.0 - uK)*1.4 - aRnd*0.4, 0.0, 1.0);
        float sel = max(a, b) * uRes;
        float t = clamp(uIn*1.5 - aRnd*0.5, 0.0, 1.0); t = t*t*(3.0-2.0*t);
        vec3 p = position;
        p.z += sel*0.1 + sin(uTime*0.8 + position.x*2.2 + position.y*1.4)*0.012;
        p.y -= (1.0 - t)*0.25;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uPx * (1.0 + sel*0.75) * (5.4 / -mv.z);
        float r = aRec * clamp(uRes * 1.6 - aRnd * 0.6, 0.0, 1.0);
        vec2 nd = gl_Position.xy / gl_Position.w; float pd = length((nd - uPtr) * vec2(uAsp, 1.0));
        float lift = uPtrK * (0.5*step(pd, 0.1) + 0.5*step(pd, 0.2));
        vS = sel; vR = r; vA = t * (0.34 + aRnd*0.3 + r*0.3 + sel + lift*0.24);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uInk, uHot, uDeep; varying float vS; varying float vA; varying float vR;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.38, d); if (a < 0.01) discard; vec3 base = mix(uInk, uHot, vR); vec3 hot = mix(uInk, uDeep, vR); gl_FragColor = vec4(mix(base, hot, vS), a*min(1.0, vA)); }`,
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
    uniforms.uAsp.value = camera.aspect;
    camera.updateProjectionMatrix();
    const visH = 2 * 5.4 * Math.tan((30 * Math.PI) / 360);
    // 4.45 x 2.62 units: the map with a margin, so Alaska, Hawaii and the Florida keys never touch the box edge
    const sc = Math.min((visH * camera.aspect) / 4.45, visH / 2.62);
    group.scale.setScalar(sc);
    uniforms.uPx.value = Math.max(1.5, sc * (h / 330) * 3.0) * dpr;
  };
  new ResizeObserver(resize).observe(box);
  resize();

  const ptr = { x: 0, y: 0, on: false };
  const at = (e) => { const r = box.getBoundingClientRect(); ptr.x = ((e.clientX - r.left) / r.width) * 2 - 1; ptr.y = -(((e.clientY - r.top) / r.height) * 2 - 1); };
  const v = new THREE.Vector3();
  const pick = () => { let best = -1, bd = 0.03; for (let s = 0; s < S; s++) { v.set(cen[s][0], cen[s][1], 0).applyMatrix4(group.matrixWorld).project(camera); const d = (v.x - ptr.x) ** 2 + (v.y - ptr.y) ** 2; if (d < bd) { bd = d; best = s; } } return best; };
  box.addEventListener("pointermove", (e) => { at(e); ptr.on = true; }, { passive: true });
  box.addEventListener("pointerleave", () => { ptr.on = false; });
  box.addEventListener("click", (e) => { at(e); group.updateMatrixWorld(); const s = pick(); const page = s >= 0 && pages[data.states[s]]; if (page) location.href = `/rules/${page.slug}/`; });
  const onRec = data.states.map((n, i) => (pages[n]?.r ? i : -1)).filter((i) => i >= 0);
  const TOUR = onRec.length ? onRec : ["Texas", "Florida", "California", "New York", "Arizona", "Illinois", "Colorado", "Georgia", "Washington", "Ohio"].map((n) => data.states.indexOf(n)).filter((i) => i >= 0);

  const show = (s) => {
    if (s < 0) { label.innerHTML = "Point at a state"; return; }
    const name = data.states[s];
    label.innerHTML = `${name}${pages[name] ? ` <small>${pages[name].r ? "Rules on record" : "Boards only so far"}</small>` : ""}`;
  };

  let raf = 0, seen = false, live = 0, sel = -1, k = 0, shown = -2, ry = 0, rx = -0.5, last = performance.now(), t0 = last;
  const kick = () => { if (!raf && seen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; kick(); }, { threshold: 0.2 }).observe(box);
  document.addEventListener("visibilitychange", kick);
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (seen) {
      const time = (now - t0) / 1000;
      // First frame drawn: the canvas fades in over the still map (0.45 s, CSS); then 0.7 s of states resolving to blue.
      if (!live) { live = now; requestAnimationFrame(() => box.classList.add("is-live")); }
      if (!reduce) { uniforms.uTime.value = time; uniforms.uRes.value = Math.min(1, Math.max(0, (now - live - 380) / 700)); }
      ry += ((ptr.on ? ptr.x * 0.14 : Math.sin(time * 0.3) * 0.06) - ry) * Math.min(1, dt * 2.2);
      rx += ((-0.5 + (ptr.on ? ptr.y * -0.06 : 0)) - rx) * Math.min(1, dt * 2.2);
      group.rotation.y = ry; group.rotation.x = rx;
      group.updateMatrixWorld();
      const want = ptr.on ? pick() : reduce ? TOUR[0] : TOUR[Math.floor(time / 2.8) % TOUR.length];
      if (want !== sel) { uniforms.uPrev.value = k > 0.5 ? sel : uniforms.uPrev.value; sel = want; uniforms.uSel.value = want; k = 1 - k > 0.5 ? 0 : 1 - k; }
      k += (1 - k) * Math.min(1, dt * (ptr.on ? 6 : 3));
      uniforms.uK.value = k;
      // The pointer lift: on while the pointer is over the map, easing back over about 600 ms after it leaves.
      if (!reduce) { uniforms.uPtr.value.set(ptr.x, ptr.y); uniforms.uPtrK.value = ptr.on ? Math.min(1, uniforms.uPtrK.value + dt * 8) : Math.max(0, uniforms.uPtrK.value - dt / 0.6); }
      box.style.cursor = ptr.on && sel >= 0 && pages[data.states[sel]] ? "pointer" : "default";
      if (sel !== shown) { shown = sel; show(sel); }
      renderer.render(scene, camera);
    }
    if (seen && !document.hidden) raf = requestAnimationFrame(frame);
  }
  kick();
}
